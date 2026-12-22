# Developing

A collection of personal projects. Each project keeps its source code and top-level English (`README.md`) and Chinese (`README_cn.md`) documentation; this file is the repository overview.

## Projects

| Project | About | Start | Docs |
|---|---|---|---|
| **LittleCity** | An offline city-building game inspired by CityVille. Single-file HTML/CSS/JS with Canvas 2D; no dependencies or external assets. | Open `LittleCity/index.html` in Chrome or Edge. | [English](LittleCity/README.md) · [中文](LittleCity/README_cn.md) |
| **Pgent** | A desktop pet and AI assistant: chase/fixed modes, a chat window, and a Python tool library for financial analysis and document retrieval. Python + PyQt5. | Add your own pet images, then run `python main.py` from `Pgent/pet/`. | [English](Pgent/README.md) · [中文](Pgent/README_cn.md) |

## Local-only files

This is a source repository: **images, animations, recordings, save files and private knowledge documents are not tracked**. Add them locally as needed; the ignore rules keep them out of `git status`.

### Pgent images

Put three files in `Pgent/data/`:

| File | Used for |
|---|---|
| `pet.gif` | The moving pet in chase mode. |
| `close_pet.gif` | The pet shown in fixed mode. |
| `icon.png` | The system tray icon. |

The filenames are read from `Pgent/pet/config.json`; edit that file if you prefer different names. Animated GIFs work best for the two pet sprites. The desktop pet also needs Python, PyQt5 and `requests`, plus a compatible backend at the configured URL (default `http://127.0.0.1:8005/chat`). The repository does not include a backend launcher or a tested dependency lockfile.

### LittleCity

The game is self-contained and needs no image files. `LittleCity/preview.png` is only an optional local screenshot; if you create one, Git will ignore it.

### Pgent knowledge base

The financial agent reads private documents from `Pgent/Agent/fin_knowledge/` and `Pgent/Agent/paper_knowledge/`, and writes generated indexes into those same folders. Both folders are ignored. See the [Pgent README](Pgent/README.md) for the Agent environment variables and dependency notes.

## Checks

- `LittleCity`: run `node tools/smoke.mjs` from that folder.
- `Pgent`: Python sources can be checked without starting the GUI via `python -m compileall -q pet Agent`.

## License

MIT — see [LICENSE](LICENSE).
