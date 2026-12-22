import requests
from http import HTTPStatus
from PyQt5.QtCore import QThread, pyqtSignal
from config import CONFIG


class RemoteAgentWorker(QThread):
    response_signal = pyqtSignal(str, list)
    error_signal = pyqtSignal(str)

    def __init__(self, prompt, history=None):
        super().__init__()
        self.prompt = prompt
        self.history = history if history is not None else []
        self.api_config = CONFIG["remote_agent"]

    def run(self):
        try:
            cfg = self.api_config
            request_data = {
                cfg["request_key"]: self.prompt,
                cfg["history_key"]: self.history,
            }
            response = requests.post(
                cfg["api_url"],
                headers=cfg["headers"],
                json=request_data,
                timeout=cfg["timeout"],
            )

            if response.status_code != HTTPStatus.OK:
                raise RuntimeError(f"接口错误 [{response.status_code}]：{response.text}")

            result = response.json()
            content = result
            for key in cfg["response_key"].split("."):
                content = content.get(key) if isinstance(content, dict) else None
                if content is None:
                    raise RuntimeError(f"响应字段缺失：{key}")
            data = result.get("data", {})
            new_history = data.get("history", []) if isinstance(data, dict) else []
            self.response_signal.emit(str(content), new_history)
        except requests.exceptions.ConnectionError:
            self.error_signal.emit(
                "无法连接到金融顾问服务\n"
                "请确认后端服务已启动，且 pet/config.json 的 api_url 可访问：\n"
                f"{self.api_config['api_url']}"
            )
        except requests.exceptions.Timeout:
            self.error_signal.emit("请求超时，服务响应过慢")
        except Exception as e:
            self.error_signal.emit(f"请求失败：{str(e)}")
