"""Qt user interface for Pgent: the desktop pet, chat dialog and loading dialog."""

import html
import math
from pathlib import Path

from PyQt5.QtCore import QDateTime, QEvent, QPointF, QSize, QTextCursor, QTimer, Qt
from PyQt5.QtGui import QCursor, QIcon, QMovie, QTextBlockFormat, QTextCharFormat
from PyQt5.QtWidgets import (
    QAction, QActionGroup, QApplication, QDialog, QGraphicsDropShadowEffect,
    QHBoxLayout, QLabel, QMenu, QMessageBox, QPushButton, QSystemTrayIcon,
    QTextEdit, QVBoxLayout, QWidget,
)

from agent_worker import RemoteAgentWorker
from config import CONFIG, PET_DIR


CHAT_STYLE = """
QTextEdit {
    background-color: #f7f7f7;
    border: 1px solid #e1e1e1;
    border-radius: 8px;
    padding: 5px;
    font-family: "Segoe UI", "Microsoft YaHei", "PingFang SC", "Helvetica Neue", sans-serif;
    font-size: 14px;
    line-height: 1.6;
}
QScrollBar:vertical {
    background-color: #f0f0f0;
    width: 12px;
    margin: 0px;
}
QScrollBar::handle:vertical {
    background-color: #c8c8c8;
    border-radius: 6px;
    min-height: 30px;
}
"""

INPUT_STYLE = """
QTextEdit {
    border: 1px solid #4CAF50;
    border-radius: 6px;
    padding: 10px;
    font-size: 14px;
    font-family: "Segoe UI", "Microsoft YaHei", "PingFang SC", "Helvetica Neue", sans-serif;
    background-color: white;
    selection-background-color: #c8e6c9;
}
QTextEdit:focus {
    border: 2px solid #45a049;
}
"""

DIALOG_STYLE = """
QDialog { background-color: #f9f9f9; }
QLabel {
    color: #333333;
    font-family: "Segoe UI", "Microsoft YaHei", sans-serif;
}
QPushButton {
    color: white;
    border: none;
    border-radius: 5px;
    padding: 8px 15px;
    font-size: 12px;
}
QPushButton#clearBtn { background-color: #607D8B; }
QPushButton#clearBtn:hover { background-color: #455A64; }
QPushButton#closeBtn { background-color: #f44336; padding: 8px 20px; font-weight: bold; }
QPushButton#closeBtn:hover { background-color: #d32f2f; }
QPushButton#sendBtn { background-color: #4CAF50; padding: 8px 20px; font-weight: bold; }
QPushButton#sendBtn:hover { background-color: #45a049; }
QPushButton#sendBtn:disabled { background-color: #cccccc; color: #666666; }
"""


class LoadingDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("加载中")
        self.setFixedSize(200, 100)
        self.setModal(False)
        self.setWindowFlags(Qt.WindowStaysOnTopHint | Qt.FramelessWindowHint)

        layout = QVBoxLayout(self)
        label = QLabel("正在请求金融顾问Agent，请稍候...")
        label.setAlignment(Qt.AlignCenter)
        layout.addWidget(label)


class ChatDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.pet = parent
        self.is_busy = False
        self.loading_dialog = None
        self.worker = None

        self.setWindowTitle("💬 金融投资顾问")
        self.setMinimumSize(600, 450)
        self.setMaximumSize(1800, 1600)
        self._setup_ui()
        self.load_chat_history()

    def _setup_ui(self):
        self.chat_display = QTextEdit()
        self.chat_display.setReadOnly(True)
        self.chat_display.setMinimumHeight(200)
        self.chat_display.setAcceptRichText(True)
        self.chat_display.setStyleSheet(CHAT_STYLE)

        chat_layout = QVBoxLayout()
        chat_layout.addWidget(QLabel("💭 对话历史"))
        chat_layout.addWidget(self.chat_display)

        input_label = QLabel("📝 输入问题：")
        input_label.setStyleSheet("font-weight: bold; margin-top: 5px;")

        self.input_box = QTextEdit()
        self.input_box.setPlaceholderText("请输入您的问题，例如：什么是分散投资？如何开始基金投资？")
        self.input_box.setMinimumHeight(80)
        self.input_box.setMaximumHeight(120)
        self.input_box.setStyleSheet(INPUT_STYLE)

        self.clear_btn = QPushButton("🗑️ 清除历史")
        self.clear_btn.setObjectName("clearBtn")
        self.cancel_btn = QPushButton("❌ 关闭")
        self.cancel_btn.setObjectName("closeBtn")
        self.send_btn = QPushButton("🚀 发送")
        self.send_btn.setObjectName("sendBtn")

        buttons = QHBoxLayout()
        buttons.addWidget(self.clear_btn)
        buttons.addStretch()
        buttons.addWidget(self.cancel_btn)
        buttons.addWidget(self.send_btn)

        layout = QVBoxLayout(self)
        layout.addLayout(chat_layout)
        layout.addWidget(input_label)
        layout.addWidget(self.input_box)
        layout.addLayout(buttons)
        self.setStyleSheet(DIALOG_STYLE)

        self.setWindowFlags(
            self.windowFlags()
            | Qt.WindowMinimizeButtonHint
            | Qt.WindowMaximizeButtonHint
            | Qt.WindowCloseButtonHint
        )
        shadow = QGraphicsDropShadowEffect(self)
        shadow.setBlurRadius(10)
        shadow.setOffset(0, 0)
        self.setGraphicsEffect(shadow)

        self.send_btn.clicked.connect(self.on_send)
        self.cancel_btn.clicked.connect(self.reject)
        self.clear_btn.clicked.connect(self.clear_history)
        self.input_box.installEventFilter(self)

    def eventFilter(self, obj, event):
        """Enter sends; Ctrl+Enter inserts a newline."""
        if obj is self.input_box and event.type() == QEvent.KeyPress:
            if event.key() in (Qt.Key_Return, Qt.Key_Enter):
                if not event.modifiers() & Qt.ControlModifier:
                    if not self.is_busy and self.send_btn.isEnabled():
                        self.on_send()
                    return True
        return super().eventFilter(obj, event)

    def load_chat_history(self):
        if not self.pet:
            return
        for message in self.pet.chat_history:
            if isinstance(message, dict) and "content" in message:
                self.append_message(message["content"], is_user=message.get("role") == "user")

    def append_message(self, message, is_user=True):
        timestamp = QDateTime.currentDateTime().toString("hh:mm")
        message = html.escape(message).replace("\n", "<br>")

        cursor = self.chat_display.textCursor()
        cursor.movePosition(QTextCursor.End)
        block_format = QTextBlockFormat()
        block_format.setAlignment(Qt.AlignRight if is_user else Qt.AlignLeft)
        cursor.insertBlock(block_format)

        timestamp_format = QTextCharFormat()
        timestamp_format.setFontPointSize(10)
        timestamp_format.setForeground(Qt.gray)
        cursor.insertText(f"{timestamp}\n", timestamp_format)

        if is_user:
            cursor.insertHtml(f"""
                <span style="
                    background: #95ec69;
                    border-radius: 25px;
                    padding: 16px 22px;
                    display: inline-block;
                    text-align: left;
                    font-size: 16px;
                    margin-right: 10px;
                    max-width: 80%;
                    word-wrap: break-word;
                    line-height: 1.5;
                    border: 1.5px solid #7bc957;
                    box-shadow: 0 3px 8px rgba(0,0,0,0.15);
                ">{message}</span>
            """)
        else:
            cursor.insertHtml(f"""
                <div style="
                    font-size: 16px;
                    line-height: 1.6;
                    text-align: left;
                    margin-left: 10px;
                    margin-right: 20px;
                    word-wrap: break-word;
                    white-space: normal;
                ">{message}</div>
            """)

        cursor.insertBlock()
        self.chat_display.setTextCursor(cursor)
        self.chat_display.ensureCursorVisible()

    def on_send(self):
        if self.is_busy:
            return
        text = self.get_input_text()
        if not text:
            QMessageBox.warning(self, "提示", "请输入您的问题！")
            return

        self.append_message(text, is_user=True)
        self.set_busy(True)
        if self.pet:
            self.pet.chat_history.append({"role": "user", "content": text})

        try:
            history = self.pet.chat_history if self.pet else []
            worker = RemoteAgentWorker(text, history)
            worker.response_signal.connect(self.on_agent_response)
            worker.error_signal.connect(self.on_agent_error)
            self.worker = worker
            worker.start()
        except Exception as e:
            self.on_agent_error(f"启动失败：{e}")

    def clear_history(self):
        reply = QMessageBox.question(
            self, "确认", "确定要清除所有对话历史吗？", QMessageBox.Yes | QMessageBox.No
        )
        if reply == QMessageBox.Yes:
            self.chat_display.clear()
            if self.pet:
                self.pet.chat_history = []

    def get_input_text(self):
        return self.input_box.toPlainText().strip()

    def clear_input(self):
        self.input_box.clear()
        self.input_box.setFocus()

    def set_busy(self, busy):
        self.is_busy = busy
        self.send_btn.setEnabled(not busy)
        self.clear_btn.setEnabled(not busy)
        self.input_box.setReadOnly(busy)

        if busy:
            self.send_btn.setText("⏳ 处理中...")
            self.loading_dialog = LoadingDialog(self)
            self.loading_dialog.move(
                self.x() + (self.width() - 200) // 2,
                self.y() + (self.height() - 100) // 2,
            )
            self.loading_dialog.show()
        else:
            self.send_btn.setText("🚀 发送")
            if self.loading_dialog and self.loading_dialog.isVisible():
                self.loading_dialog.close()
                self.loading_dialog = None

    def on_agent_response(self, content, new_history):
        self.set_busy(False)
        if self.pet:
            self.pet.chat_history = new_history
        self.append_message(content, is_user=False)
        self.clear_input()

    def on_agent_error(self, error_msg):
        self.set_busy(False)
        self.append_message(f"❌ {error_msg}", is_user=False)


class DesktopPet(QWidget):
    def __init__(self):
        super().__init__()
        self.pet_cfg = CONFIG["pet"]
        self.chat_history = []

        self.setWindowFlags(Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool)
        self.setAttribute(Qt.WA_TranslucentBackground)
        self.setFixedSize(*self.pet_cfg["size"])
        self.move(*self.pet_cfg["initial_pos"])

        self._init_animation()
        self._init_movement()
        self._init_tray()

        self.setContextMenuPolicy(Qt.CustomContextMenu)
        self.customContextMenuRequested.connect(self.show_right_menu)

    def _asset_path(self, key):
        path = Path(self.pet_cfg[key])
        return str(path if path.is_absolute() else PET_DIR / path)

    def _init_animation(self):
        """初始化动画"""
        self.pet_label = QLabel(self)
        self.pet_label.setGeometry(0, 0, *self.pet_cfg["size"])

        self.normal_movie = QMovie(self._asset_path("original_gif"))
        self.close_movie = QMovie(self._asset_path("close_gif"))
        for movie in (self.normal_movie, self.close_movie):
            movie.setScaledSize(QSize(*self.pet_cfg["size"]))
            movie.setCacheMode(QMovie.CacheAll)
            movie.start()

        self.close_movie.setPaused(True)
        self.pet_label.setMovie(self.normal_movie)

    def _init_movement(self):
        """初始化移动逻辑"""
        self.chase_mode = True
        self.dragging = False
        self.last_pos = QPointF(*self.pet_cfg["initial_pos"])
        self.target_pos = QPointF(*self.pet_cfg["initial_pos"])

        self.timer = QTimer(self)
        self.timer.setInterval(self.pet_cfg["timer_interval"])
        self.timer.timeout.connect(self.update_pos)
        self.timer.start()

    def _init_tray(self):
        """初始化系统托盘"""
        self.tray_icon = QSystemTrayIcon(QIcon(self._asset_path("tray_icon")), self)
        self.tray_icon.setToolTip("金融投资顾问宠物")

        tray_menu = QMenu()

        self.toggle_act = QAction("隐藏宠物", self)
        self.toggle_act.triggered.connect(self.toggle_visible)
        tray_menu.addAction(self.toggle_act)

        mode_menu = QMenu("运行模式", self)
        self.chase_act = QAction("追逐模式", self, checkable=True, checked=True)
        self.fixed_act = QAction("固定模式", self, checkable=True)

        mode_group = QActionGroup(self)
        mode_group.addAction(self.chase_act)
        mode_group.addAction(self.fixed_act)

        self.chase_act.triggered.connect(lambda _checked: self.switch_mode(True))
        self.fixed_act.triggered.connect(lambda _checked: self.switch_mode(False))

        mode_menu.addActions([self.chase_act, self.fixed_act])
        tray_menu.addMenu(mode_menu)

        chat_act = QAction("一起来聊天", self)
        chat_act.triggered.connect(self.open_chat)
        tray_menu.addAction(chat_act)

        exit_act = QAction("退出", self)
        exit_act.triggered.connect(self.quit_app)
        tray_menu.addAction(exit_act)

        self.tray_icon.setContextMenu(tray_menu)
        self.tray_icon.show()

    def toggle_visible(self):
        """切换可见性"""
        if self.isVisible():
            self.hide()
            self.toggle_act.setText("显示宠物")
        else:
            self.show()
            self.toggle_act.setText("隐藏宠物")

    def switch_mode(self, is_chase):
        """切换运行模式"""
        self.chase_mode = is_chase
        if is_chase:
            self.timer.start()
            self.normal_movie.setPaused(False)
            self.close_movie.setPaused(True)
            self.pet_label.setMovie(self.normal_movie)
        else:
            self.timer.stop()
            self.normal_movie.setPaused(True)
            self.close_movie.setPaused(False)
            self.pet_label.setMovie(self.close_movie)
            self.last_pos = QPointF(self.pos().x(), self.pos().y())

    def update_pos(self):
        """追逐模式更新位置"""
        if not self.chase_mode:
            return

        mouse_pos = QCursor.pos()
        target_x = mouse_pos.x() - self.pet_cfg["size"][0] / 2
        target_y = mouse_pos.y() - self.pet_cfg["size"][1] / 2
        self.target_pos = QPointF(target_x, target_y)

        dx = self.target_pos.x() - self.last_pos.x()
        dy = self.target_pos.y() - self.last_pos.y()
        distance = math.hypot(dx, dy)

        if distance < self.pet_cfg["distance_threshold"]:
            if self.pet_label.movie() != self.close_movie:
                self.normal_movie.setPaused(True)
                self.close_movie.setPaused(False)
                self.pet_label.setMovie(self.close_movie)
        else:
            if self.pet_label.movie() != self.normal_movie:
                self.close_movie.setPaused(True)
                self.normal_movie.setPaused(False)
                self.pet_label.setMovie(self.normal_movie)

        if distance > 5:
            step = self.pet_cfg["move_speed"] * 0.02
            self.last_pos += QPointF(dx * step / distance, dy * step / distance)
            self.move(int(self.last_pos.x()), int(self.last_pos.y()))

    def show_right_menu(self, pos):
        """显示右键菜单"""
        self.tray_icon.contextMenu().exec_(self.mapToGlobal(pos))

    def mousePressEvent(self, e):
        """鼠标按下事件"""
        if e.button() == Qt.LeftButton and not self.chase_mode:
            self.dragging = True
            self.drag_pos = e.globalPos() - self.pos()
            e.accept()

    def mouseMoveEvent(self, e):
        """鼠标移动事件"""
        if self.dragging and not self.chase_mode:
            self.move(e.globalPos() - self.drag_pos)
            e.accept()

    def mouseReleaseEvent(self, e):
        """鼠标释放事件"""
        if e.button() == Qt.LeftButton:
            self.dragging = False
            self.last_pos = QPointF(self.pos().x(), self.pos().y())
            e.accept()

    def open_chat(self):
        """打开聊天对话框"""
        chat_dialog = ChatDialog(self)
        chat_dialog.exec_()

    def quit_app(self):
        """退出应用"""
        self.timer.stop()
        self.tray_icon.hide()
        QApplication.quit()
