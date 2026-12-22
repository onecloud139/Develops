import sys

from PyQt5.QtWidgets import QApplication

from ui import DesktopPet


def main():
    app = QApplication(sys.argv)
    app.setQuitOnLastWindowClosed(False)

    pet = DesktopPet()
    pet.show()

    sys.exit(app.exec_())


if __name__ == "__main__":
    main()
