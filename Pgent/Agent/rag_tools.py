"""Configured document-RAG tools for Pgent's two local knowledge bases."""

import os
from pathlib import Path

from utils import create_document_rag_tool


fin_document_rag = create_document_rag_tool(
    name="fin_document_rag",
    description=(
        "当用户询问**基础投资原则、风险等级、市场分类**等知识时，使用此工具。"
        "它提供来自内部金融文档的背景信息和规则。"
    ),
    documents_dir=Path(__file__).resolve().parent / "fin_knowledge",
    embedding_model=os.getenv(
        "FIN_EMBEDDING_MODEL", "/mnt/data/models/qwen3-embedding-4b"
    ),
)

research_document_rag = create_document_rag_tool(
    name="research_document_rag",
    description=(
        "用于回答与学术研究内容相关的所有问题，支持总结文档、提取信息、"
        "解答文档中的具体问题，返回JSON格式结果"
    ),
    documents_dir=Path(__file__).resolve().parent / "paper_knowledge",
    embedding_model=os.getenv(
        "RESEARCH_EMBEDDING_MODEL", "/mnt/data/models/all-roberta-large-v1"
    ),
    chunk_separator="<sep>",
)
