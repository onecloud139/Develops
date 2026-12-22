# Pgent · Pet_Friend

[简体中文](README_cn.md) | English

Created by xhy and One King. Pgent is a desktop pet that can follow the mouse or stay in a fixed spot, open a chat window, and connect to a financial assistant backend.

## Run the desktop pet

1. Install Python 3.10+ and the desktop dependencies: `python -m pip install PyQt5 requests`.
2. Add your own images to `data/` (create the folder if it is missing). Media files are local-only and ignored by Git:

   | File | Used for | Suggested format |
   |---|---|---|
   | `pet.gif` | The moving pet in chase mode | Animated GIF, ideally with a transparent background |
   | `close_pet.gif` | The pet shown in fixed mode | GIF (a single frame is fine) |
   | `icon.png` | The system tray icon | PNG, 32×32 or 64×64 works well |

3. Start a compatible agent backend at the URL in `pet/config.json` (default `http://127.0.0.1:8005/chat`). No backend launcher is included.
4. From this folder, run `python pet/main.py`. Configuration and relative image paths are resolved from `pet/`, so the current working directory does not matter.

Right-click the pet or the tray icon for the options menu. Use the tray menu to switch between chase and fixed modes, open chat, hide the pet, or quit. Chat is disabled for the current input while a request is in flight; press Enter to send or Ctrl+Enter for a newline.

`pet/config.json` also controls the window size, initial position, movement speed, timer interval and backend request/response keys. To use different sprite names or formats, edit `pet.original_gif`, `pet.close_gif` and `pet.tray_icon`. Extra files such as the bundled example `Toutou.gif` may stay in `data/`; they are ignored as well.

### Pet files

- `pet/main.py`: application entry point.
- `pet/ui.py`: all Qt widgets, grouped by responsibility — `DesktopPet`, `ChatDialog` and `LoadingDialog`.
- `pet/agent_worker.py`: background `QThread` that sends chat requests and emits response/error signals.
- `pet/config.py` and `pet/config.json`: configuration loading and default settings.

## Financial agent

The optional agent tool library lives in `Agent/`. It provides financial analysis and document-retrieval tools for a compatible model backend. API keys are read from environment variables and are never stored in this repository. The modules are building blocks rather than a standalone app; no runnable orchestrator is included.

### Agent files

- `Agent/utils.py`: common logic — stock-data retrieval, date/column normalisation, and the shared RAG tool factory with lazy loading and FAISS index/persistence support.
- `Agent/fin_tools.py`: financial-analysis tools — `recommend_default_stocks`, `predict_stock_trend`, `evaluate_stock_risk`, `analyze_stock_valuation`, and `comprehensive_stock_analysis`.
- `Agent/rag_tools.py`: the two configured knowledge-base tools — `fin_document_rag` for `fin_knowledge/` and `research_document_rag` for `paper_knowledge/`.

### Agent environment variables

Set the API key in your environment before importing or calling the RAG tools. For example, in PowerShell:

```powershell
$env:DEEPSEEK_API_KEY = "your-key"
```

In bash, use `export DEEPSEEK_API_KEY="your-key"`.

Optional variables:

| Variable | Default | Purpose |
|---|---|---|
| `DEEPSEEK_CHAT_MODEL` | `deepseek-chat` | Model used by DeepSeek in the RAG tools |
| `FIN_EMBEDDING_MODEL` | `/mnt/data/models/qwen3-embedding-4b` | Local path or Hugging Face model name for the financial knowledge base |
| `RESEARCH_EMBEDDING_MODEL` | `/mnt/data/models/all-roberta-large-v1` | Local path or Hugging Face model name for the research knowledge base |

The default embedding-model paths come from the original author's Linux environment; override them on other machines.

### Private knowledge base

Create these folders under `Agent/` and add your own documents:

- `fin_knowledge/`: financial rules, investment principles and other internal documents used by `fin_document_rag`.
- `paper_knowledge/`: papers or research material used by `research_document_rag`, split with `<sep>` separators.

The first query reads the documents and builds an index; later queries load `rag_index_storage/` and `faiss_index` from the same folder. Both knowledge folders and every generated index file are excluded by the root `.gitignore`.

The desktop pet only needs `PyQt5` and `requests`. The Agent tool modules additionally use LangChain, LlamaIndex, Hugging Face, FAISS and market-analysis libraries. The repository does not currently pin versions for those libraries; install compatible versions for your environment.

The project was developed and tested by its authors on their own machines. Contributions that make setup or error handling more robust are welcome.

## Version history

### Version 1.6 Update (Advanced Screen Control)

1. Fixed several known bugs.
2. Replaced LangChain with LangGraph to prepare for future complex Agent systems.
3. The chat interface is more modern.

### Version 1.5 Update (Langent Edition)

1. This update fixes some known bugs.
2. The team is dedicated to enhancing the Agent's capabilities. We have revamped the Agent system from the previous version based on LangChain and are open-sourcing the related code, allowing users to build personalized Agents based on their own local knowledge base.
3. Future version preview:
  - 3.1 Based on user feedback, we are considering expanding interactive features.
  - 3.2 The fun and aesthetic appeal of pet themes will also be taken into consideration.
  - 3.3 The possibility of multi-Agent collaboration: Considering that a single Agent may experience functional confusion, the team is working on a LangGraph development workflow.

### Version 1.4 Update (Agent Edition)

1. Added Agent invocation methods, so our pet is no longer just a decorative item but a desktop companion with professional knowledge.
2. Parameter paths are now configurable.
3. Starting from this version, we are renaming it to Pgent, meaning Pet Agent.

### Version 1.3 Update (Flying Pig Edition)

1. Replaced the original static images with gifs, supporting extensions.
2. The icon file is now packaged separately, supporting custom system tray icons.
3. The example gif in this version is a flying pig.
4. This program is completely free.
5. In this version, the moonshot API belongs to the author. Please use the "Let's Chat Together (Beta)" feature responsibly, all beta testers.
6. On Mac, there is an issue where the pet body may not switch positions as windows are switched. We aim to address this in future versions.

### Version 1.2 Update (Fortune Edition)

1. Added differentiation between chase mode and fixed mode.
2. Added large model API calls, so this program is no longer just a useless decorative item.
3. Added options like Feed and Bathe (though they are currently non-functional) for potential future development.
4. The main character in this version is Fortune.
