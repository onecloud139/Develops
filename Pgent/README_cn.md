# Pgent · Pet_Friend

简体中文 | [English](README.md)

作者：xhy、One King。Pgent 是一只桌面宠物：可以追逐鼠标或固定在屏幕某处，可以打开聊天窗口，也可以连接金融助手后端。

## 运行桌宠

1. 安装 Python 3.10+ 及桌宠依赖：`python -m pip install PyQt5 requests`。
2. 把自己准备的图片放进 `data/`（目录不存在时自行创建）。媒体文件只保留在本地，已被 Git 忽略：

   | 文件名 | 用途 | 建议格式 |
   |---|---|---|
   | `pet.gif` | 追逐模式下跟随鼠标的活动主体 | 动画 GIF，透明背景效果更好 |
   | `close_pet.gif` | 固定模式下的默认展示图片 | GIF（单帧也可以） |
   | `icon.png` | 系统托盘图标 | PNG，32×32 或 64×64 即可 |

3. 在 `pet/config.json` 配置的地址（默认 `http://127.0.0.1:8005/chat`）启动兼容的 Agent 后端。仓库不包含后端启动程序。
4. 在本目录执行 `python pet/main.py`。配置文件和相对图片路径都以 `pet/` 为基准解析，不依赖当前工作目录。

右键点击宠物或托盘图标可以打开选项菜单。托盘菜单可切换追逐 / 固定模式、打开聊天、隐藏宠物或退出。请求处理中不能再次发送；Enter 发送，Ctrl+Enter 换行。

`pet/config.json` 还控制窗口尺寸、初始位置、移动速度、定时器间隔，以及后端请求和响应的字段名。想换图片文件名或格式，修改 `pet.original_gif`、`pet.close_gif`、`pet.tray_icon` 即可。`Toutou.gif` 等额外示例素材可以继续放在 `data/`，同样不会被 Git 跟踪。

### 桌宠代码结构

- `pet/main.py`：程序入口。
- `pet/ui.py`：全部 Qt 界面代码，按职责归在一起：`DesktopPet`、`ChatDialog`、`LoadingDialog`。
- `pet/agent_worker.py`：后台 `QThread`，发送聊天请求并通过信号返回响应或错误。
- `pet/config.py`、`pet/config.json`：配置读取与默认设置。

## 金融 Agent

可选的 Agent 工具库在 `Agent/`，为兼容的模型后端提供金融分析与文档检索工具。API 密钥只从环境变量读取，不会写进仓库。这些模块是供调用的工具，不是独立运行的程序，仓库不包含编排入口。

### Agent 文件

- `Agent/utils.py`：通用逻辑——行情获取、日期与列名整理，以及带懒加载和 FAISS 索引/持久化支持的 RAG 工具工厂。
- `Agent/fin_tools.py`：金融分析工具——`recommend_default_stocks`、`predict_stock_trend`、`evaluate_stock_risk`、`analyze_stock_valuation`、`comprehensive_stock_analysis`。
- `Agent/rag_tools.py`：两个配置好的知识库工具——面向 `fin_knowledge/` 的 `fin_document_rag`，以及面向 `paper_knowledge/` 的 `research_document_rag`。

### Agent 环境变量

导入或调用 RAG 工具前在环境中设置 API 密钥。PowerShell 示例：

```powershell
$env:DEEPSEEK_API_KEY = "你的密钥"
```

bash 中使用 `export DEEPSEEK_API_KEY="你的密钥"`。

可选变量：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `DEEPSEEK_CHAT_MODEL` | `deepseek-chat` | RAG 使用的 DeepSeek 模型 |
| `FIN_EMBEDDING_MODEL` | `/mnt/data/models/qwen3-embedding-4b` | 金融知识库的嵌入模型路径或 Hugging Face 模型名 |
| `RESEARCH_EMBEDDING_MODEL` | `/mnt/data/models/all-roberta-large-v1` | 学术知识库的嵌入模型路径或 Hugging Face 模型名 |

默认嵌入模型路径来自原作者的 Linux 环境，其他机器请自行覆盖。

### 私有知识库

在 `Agent/` 下创建以下目录并放入自己的文档：

- `fin_knowledge/`：金融规则、投资原则等内部文档，检索工具为 `fin_document_rag`。
- `paper_knowledge/`：论文或研究资料，检索工具为 `research_document_rag`，分块分隔符为 `<sep>`。

首次查询时读取文档、构建索引；之后从同目录下的 `rag_index_storage/` 与 `faiss_index` 加载。以上目录和生成的文件均被根目录 `.gitignore` 排除，不会提交。

桌宠界面只需要 `PyQt5` 和 `requests`。Agent 工具模块另外用到 LangChain、LlamaIndex、Hugging Face、FAISS 和行情分析库。仓库当前没有锁定这些依赖的版本，请按自己的环境安装兼容版本。

项目由作者在各自的环境中开发和测试。欢迎提交让安装和错误处理更稳健的改进。

## 版本记录

### 1.6 版本更新（Advanced Screen Control）
1. 修复了一些已知 bug。
2. 采用 LangGraph 替代 LangChain，为日后复杂 Agent 系统做准备。
3. 聊天界面更现代。

### 1.5 版本更新（Langent 版本）

1. 本次更新修复了一些已知 bug。
2. 团队成员致力于增强 Agent 的能力。我们基于 LangChain 对上一版本的 Agent 系统进行了改造，并开源相关代码，使用户可以基于自己的本地知识库构建个性化 Agent。
3. 后续版本前瞻：
  - 3.1 根据用户反馈，我们会考虑扩展互动功能。
  - 3.2 pet 主题的趣味性、美观性也会纳入考虑范围。
  - 3.3 多 Agent 协同的可能性：考虑到单一 Agent 可能出现功能混乱，团队正致力于 LangGraph 的开发流程。

### 1.4 版本更新（Agent 版本）

1. 增加了 Agent 调用方法，从而我们的宠物不再是花瓶，而是一个拥有专业知识的桌面随宠。
2. 将参数路径配置化。
3. 从本版本起，我们将其重命名为 Pgent，寓意 Pet Agent。

### 1.3 版本更新（飞猪版本）

1. 将原有静态图片替换为 GIF，支持扩展。
2. icon 文件单独分装，支持自定义系统托盘图标。
3. 本版本实例 GIF 为会飞的猪。
4. 本程序完全免费。
5. 该版本中，moonshot 的 API 为作者本人的，请各位内测用户合理使用“一起来聊天（测试版）”。
6. Mac 上存在宠物主体无法随窗口切换而转换位置的情况，争取在后续版本处理。

### 1.2 版本更新（财运版本）

1. 增加了追逐模式和固定模式下的区分。
2. 增加了大模型的 API 调用，从而本程序不再是没实际用处的花瓶。
3. 增加了喂食、洗澡等选项（虽然没有实际用处），供未来开发。
4. 本版本的主体为财运。
