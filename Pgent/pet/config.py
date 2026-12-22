import json
from pathlib import Path


PET_DIR = Path(__file__).resolve().parent


def load_config(path=PET_DIR / "config.json"):
    try:
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        raise SystemExit(f"配置加载失败：{e}") from e


CONFIG = load_config()
