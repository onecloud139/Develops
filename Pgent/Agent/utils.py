"""Shared data-fetching and RAG helpers for the Pgent agent tools."""

from __future__ import annotations

import os
from datetime import datetime
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import pandas as pd


def convert_date_to_8digit(date_str: str | None) -> str:
    """Convert YYYY-MM-DD to YYYYMMDD (or today when no date is given)."""
    if not date_str:
        return datetime.now().strftime("%Y%m%d")
    return date_str.replace("-", "")


def _akshare_history(
    ts_code: str, symbol: str, start_date: str | None, end_date: str | None
) -> pd.DataFrame:
    """Fetch AKShare daily prices and normalise the column names."""
    import akshare as ak
    import pandas as pd

    params = {
        "symbol": symbol,
        "start_date": convert_date_to_8digit(start_date),
        "end_date": convert_date_to_8digit(end_date),
    }
    if ts_code.endswith((".SH", ".SZ")):
        df = ak.stock_zh_a_hist(period="daily", adjust="qfq", **params)
    elif ts_code.endswith(".HK"):
        df = ak.stock_hk_hist(**params)
    else:
        df = ak.stock_us_hist(**params)

    df["date"] = pd.to_datetime(df.pop("日期"))
    return df.rename(columns={
        "开盘价": "开盘", "最高价": "最高", "最低价": "最低",
        "收盘价": "收盘", "成交量": "成交量",
    })


def get_stock_data(
    ts_code: str,
    start_date: str = "2022-01-01",
    end_date: str | None = None,
    source: str = "akshare",
) -> pd.DataFrame:
    """Return daily OHLCV data from AKShare or Yahoo Finance.

    The result contains date/开盘/最高/最低/收盘/成交量, sorted by date.
    """
    try:
        import pandas as pd

        symbol = ts_code.split(".")[0] if "." in ts_code else ts_code
        if source == "akshare":
            df = _akshare_history(ts_code, symbol, start_date, end_date)
            df = df.sort_values("date").reset_index(drop=True)
        elif source == "yfinance":
            import yfinance as yf

            ticker = yf.Ticker(ts_code)
            df = ticker.history(start=start_date, end=end_date)
            df = df.reset_index()
            df = df.rename(columns={
                "Date": "date", "Open": "开盘", "High": "最高",
                "Low": "最低", "Close": "收盘", "Volume": "成交量",
            })
        else:
            raise ValueError("仅支持 akshare 或 yfinance 数据源")

        df = df[["date", "开盘", "最高", "最低", "收盘", "成交量"]].dropna()
        if len(df) == 0:
            raise ValueError("返回空数据，请检查股票代码/日期范围")
        return df
    except Exception as e:
        raise ValueError(f"数据获取失败：{e}") from e


def create_document_rag_tool(
    *,
    name: str,
    description: str,
    documents_dir: Path,
    embedding_model: str,
    chunk_separator: str | None = None,
    top_k: int = 5,
):
    """Return a LangChain tool that lazily loads or builds its own FAISS index."""
    from langchain_core.tools import tool

    documents_dir = Path(documents_dir)
    index_dir = documents_dir / "rag_index_storage"
    faiss_index_path = documents_dir / "faiss_index"
    query_engine = None

    def build_engine():
        # Keep the optional LlamaIndex / FAISS stack lazy so stock tools do not
        # need those packages merely to import the shared helpers.
        import faiss
        from llama_index.core import (
            Settings,
            SimpleDirectoryReader,
            StorageContext,
            VectorStoreIndex,
            load_index_from_storage,
        )
        from llama_index.core.node_parser import SentenceSplitter
        from llama_index.embeddings.huggingface import HuggingFaceEmbedding
        from llama_index.llms.deepseek import DeepSeek
        from llama_index.vector_stores.faiss import FaissVectorStore

        api_key = os.getenv("DEEPSEEK_API_KEY")
        if not api_key:
            raise RuntimeError("缺少环境变量 DEEPSEEK_API_KEY")

        Settings.embed_model = HuggingFaceEmbedding(model_name=embedding_model)
        Settings.llm = DeepSeek(
            model=os.getenv("DEEPSEEK_CHAT_MODEL", "deepseek-chat"),
            api_key=api_key,
        )

        if index_dir.exists() and faiss_index_path.exists():
            faiss_index = faiss.read_index(str(faiss_index_path))
            vector_store = FaissVectorStore(faiss_index=faiss_index)
            storage_context = StorageContext.from_defaults(
                vector_store=vector_store, persist_dir=str(index_dir)
            )
            index = load_index_from_storage(storage_context)
        else:
            documents = SimpleDirectoryReader(str(documents_dir)).load_data()
            splitter_options = {"chunk_size": 512, "chunk_overlap": 16}
            if chunk_separator is not None:
                splitter_options["separator"] = chunk_separator
            text_splitter = SentenceSplitter(**splitter_options)

            dimension = len(Settings.embed_model.get_text_embedding("test"))
            faiss_index = faiss.IndexHNSWFlat(dimension, 16)
            faiss_index.hnsw.ef_construction = 40
            faiss_index.hnsw.ef_search = 20
            vector_store = FaissVectorStore(faiss_index=faiss_index)
            storage_context = StorageContext.from_defaults(vector_store=vector_store)
            index = VectorStoreIndex.from_documents(
                documents, node_parser=text_splitter, storage_context=storage_context
            )

            index_dir.mkdir(parents=True, exist_ok=True)
            index.storage_context.persist(persist_dir=str(index_dir))
            faiss.write_index(faiss_index, str(faiss_index_path))

        return index.as_query_engine(similarity_top_k=top_k, response_mode="compact")

    @tool(name, description=description)
    def query_documents(query: str) -> str:
        nonlocal query_engine
        if query_engine is None:
            try:
                query_engine = build_engine()
            except Exception as e:
                raise RuntimeError(f"RAG引擎初始化失败：{e}") from e
        try:
            return str(query_engine.query(query))
        except Exception as e:
            return f"RAG工具调用失败：{e}"

    return query_documents
