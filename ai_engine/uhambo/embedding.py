"""
Retrieval-Augmented Generation (RAG) Module

Implements document embedding, similarity-based retrieval, and answer generation.
"""

import numpy as np
from typing import List, Tuple, Optional, Callable, Union
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


class EmbeddingModel:
    """
    Embedding model for converting documents into vector representations.
    
    Uses TF-IDF by default, but can be extended to use sentence transformers.
    """
    
    def __init__(self, method: str = "tfidf", max_features: int = 5000):
        """
        Initialize the embedding model.
        
        Args:
            method: Embedding method ("tfidf" or "sentence-transformer")
            max_features: Maximum number of features for TF-IDF
        """
        self.method = method
        self.max_features = max_features
        self.vectorizer = None
        self.sentence_model = None
        
        if method == "tfidf":
            self.vectorizer = TfidfVectorizer(
                max_features=max_features,
                stop_words='english',
                ngram_range=(1, 2)
            )
        elif method == "sentence-transformer":
            try:
                from sentence_transformers import SentenceTransformer
                self.sentence_model = SentenceTransformer('all-MiniLM-L6-v2')
            except ImportError:
                print("sentence-transformers not installed. Falling back to TF-IDF.")
                self.method = "tfidf"
                self.vectorizer = TfidfVectorizer(
                    max_features=max_features,
                    stop_words='english',
                    ngram_range=(1, 2)
                )
    
    def fit(self, documents: List[str]) -> 'EmbeddingModel':
        """
        Fit the embedding model on a corpus of documents.
        
        Args:
            documents: List of document strings
            
        Returns:
            Self for method chaining
        """
        if self.method == "tfidf":
            self.vectorizer.fit(documents)
        # Sentence transformers don't need fitting
        return self
    
    def embed(self, texts: List[str]) -> np.ndarray:
        """
        Convert texts to embedding vectors.
        
        Args:
            texts: List of text strings to embed
            
        Returns:
            Matrix of shape (n_texts, embedding_dim) where each row is v_d = f_θ(d) ∈ R^k
        """
        if self.method == "tfidf":
            if self.vectorizer is None:
                raise ValueError("Model not fitted. Call fit() first.")
            return self.vectorizer.transform(texts).toarray()
        elif self.method == "sentence-transformer":
            return self.sentence_model.encode(texts, convert_to_numpy=True)
        else:
            raise ValueError(f"Unknown embedding method: {self.method}")
    
    def embed_single(self, text: str) -> np.ndarray:
        """
        Embed a single text string.
        
        Args:
            text: Text string to embed
            
        Returns:
            Embedding vector of shape (embedding_dim,)
        """
        return self.embed([text])[0]


class RAGPipeline:
    """
    Complete Retrieval-Augmented Generation pipeline.
    
    Combines embedding, retrieval, and generation for context-aware answers.
    """
    
    def __init__(
        self,
        embedding_model: Optional[EmbeddingModel] = None,
        generator: Optional[Callable] = None
    ):
        """
        Initialize the RAG pipeline.
        
        Args:
            embedding_model: Pre-initialized embedding model
            generator: Function that generates answers from query and context
        """
        self.embedding_model = embedding_model or EmbeddingModel()
        self.generator = generator or self._default_generator
        self.documents = []
        self.document_embeddings = None
    
    def index_documents(self, documents: List[str]) -> None:
        """
        Index a corpus of documents for retrieval.
        
        Args:
            documents: List of document strings to index
        """
        self.documents = documents
        self.embedding_model.fit(documents)
        self.document_embeddings = self.embedding_model.embed(documents)
    
    def retrieve(
        self,
        query: str,
        top_k: int = 5
    ) -> List[Tuple[int, float, str]]:
        """
        Retrieve top-k most relevant documents for a query.
        
        Uses cosine similarity: sim(q,d) = (v_q · v_d) / (||v_q|| ||v_d||)
        
        Args:
            query: Query string
            top_k: Number of documents to retrieve
            
        Returns:
            List of (doc_index, similarity_score, document_text) tuples
        """
        if self.document_embeddings is None:
            raise ValueError("No documents indexed. Call index_documents() first.")
        
        # Embed query: v_q = f_θ(q)
        query_embedding = self.embedding_model.embed([query])
        
        # Compute cosine similarities
        similarities = cosine_similarity(
            query_embedding,
            self.document_embeddings
        )[0]
        
        # Get top-k indices
        top_indices = np.argsort(similarities)[::-1][:top_k]
        
        # Return (index, score, document) tuples
        results = [
            (int(idx), float(similarities[idx]), self.documents[idx])
            for idx in top_indices
        ]
        
        return results
    
    def generate(
        self,
        query: str,
        context: List[str],
        **kwargs
    ) -> str:
        """
        Generate an answer conditioned on query and retrieved context.
        
        Model: y = g(q, C) where C is the retrieved context
        
        Args:
            query: User query
            context: List of retrieved context documents
            **kwargs: Additional arguments for the generator
            
        Returns:
            Generated answer string
        """
        return self.generator(query, context, **kwargs)
    
    def query(
        self,
        query: str,
        top_k: int = 5,
        return_context: bool = False,
        **generator_kwargs
    ) -> Union[str, Tuple[str, List[Tuple[int, float, str]]]]:
        """
        Complete RAG query: retrieve context and generate answer.
        
        Args:
            query: User query
            top_k: Number of documents to retrieve
            return_context: Whether to return retrieved context along with answer
            **generator_kwargs: Additional arguments for the generator
            
        Returns:
            Generated answer, or (answer, context) if return_context=True
        """
        # Retrieve relevant documents
        retrieved = self.retrieve(query, top_k=top_k)
        
        # Extract context texts
        context = [doc for _, _, doc in retrieved]
        
        # Generate answer
        answer = self.generate(query, context, **generator_kwargs)
        
        if return_context:
            return answer, retrieved
        return answer
    
    @staticmethod
    def _default_generator(
        query: str,
        context: List[str],
        **kwargs
    ) -> str:
        """
        Default generator that creates a simple extractive answer.
        
        In production, this should call an LLM API (e.g., OpenAI, Anthropic).
        
        Args:
            query: User query
            context: Retrieved context documents
            
        Returns:
            Generated answer
        """
        if not context:
            return "No relevant information found."
        
        # Simple extractive approach: return most relevant context snippet
        answer = f"Based on the available information:\n\n{context[0][:500]}"
        
        if len(context[0]) > 500:
            answer += "..."
        
        return answer
    
    def set_generator(self, generator: Callable) -> None:
        """
        Set a custom generator function.
        
        The generator should have signature: (query: str, context: List[str], **kwargs) -> str
        
        Args:
            generator: Custom generator function
        """
        self.generator = generator


def compute_similarity(v1: np.ndarray, v2: np.ndarray) -> float:
    """
    Compute cosine similarity between two vectors.
    
    sim(v1, v2) = (v1 · v2) / (||v1|| ||v2||)
    
    Args:
        v1: First vector
        v2: Second vector
        
    Returns:
        Cosine similarity score in [-1, 1]
    """
    dot_product = np.dot(v1, v2)
    norm_product = np.linalg.norm(v1) * np.linalg.norm(v2)
    
    if norm_product == 0:
        return 0.0
    
    return float(dot_product / norm_product)


# Example usage
if __name__ == "__main__":
    # Sample documents
    documents = [
        "Python is a high-level programming language known for its simplicity.",
        "Machine learning is a subset of artificial intelligence.",
        "Neural networks are inspired by biological neural networks.",
        "Deep learning uses multiple layers to extract features from data.",
        "Natural language processing helps computers understand human language.",
    ]
    
    # Initialize RAG pipeline
    rag = RAGPipeline()
    rag.index_documents(documents)
    
    # Query the system
    query = "What is machine learning?"
    answer, context = rag.query(query, top_k=3, return_context=True)
    
    print(f"Query: {query}")
    print(f"\nAnswer: {answer}")
    print(f"\nRetrieved Context:")
    for idx, score, doc in context:
        print(f"  [{idx}] (score: {score:.3f}) {doc[:80]}...")
