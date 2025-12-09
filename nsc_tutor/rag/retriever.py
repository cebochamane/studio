""
Retrieval component for the RAG system.
Handles document embedding and similarity search.
"""
from typing import List, Dict, Optional, Union, Tuple
import numpy as np
import faiss
import json
from pathlib import Path
import logging
from tqdm import tqdm
import torch
from sentence_transformers import SentenceTransformer

from ..data_models import Chunk
from ..config.settings import DATA_DIR

logger = logging.getLogger(__name__)

class VectorStore:
    """Manages vector storage and similarity search using FAISS."""
    
    def __init__(self, model_name: str = 'BAAI/bge-small-en-v1.5', device: str = None):
        self.model_name = model_name
        self.device = device or ('cuda' if torch.cuda.is_available() else 'cpu')
        self.embedding_model = None
        self.dimension = 384  # Default for bge-small
        self.index = None
        self.chunks = []
        self.metadata = []
        
    def initialize_model(self):
        """Initialize the embedding model."""
        if self.embedding_model is None:
            logger.info(f"Loading embedding model: {self.model_name}")
            self.embedding_model = SentenceTransformer(
                self.model_name,
                device=self.device
            )
            # Get actual dimension from the model
            test_embedding = self.embedding_model.encode(['test'])
            self.dimension = test_embedding.shape[1]
            logger.info(f"Model loaded with dimension: {self.dimension}")
    
    def create_index(self):
        """Initialize a new FAISS index."""
        self.initialize_model()
        self.index = faiss.IndexFlatIP(self.dimension)
        logger.info(f"Created new FAISS index with dimension {self.dimension}")
    
    def add_documents(self, chunks: List[Chunk], batch_size: int = 32):
        """Add documents to the vector store.
        
        Args:
            chunks: List of Chunk objects to add
            batch_size: Number of chunks to process in each batch
        """
        if not chunks:
            logger.warning("No chunks provided to add to vector store")
            return
            
        self.initialize_model()
        
        if self.index is None:
            self.create_index()
        
        logger.info(f"Adding {len(chunks)} chunks to vector store")
        
        # Process in batches to manage memory
        for i in tqdm(range(0, len(chunks), batch_size), desc="Processing chunks"):
            batch = chunks[i:i + batch_size]
            texts = [chunk.text for chunk in batch]
            
            # Generate embeddings
            embeddings = self.embedding_model.encode(
                texts,
                convert_to_numpy=True,
                show_progress_bar=False,
                batch_size=len(batch),
                device=self.device
            )
            
            # Normalize embeddings for cosine similarity
            faiss.normalize_L2(embeddings)
            
            # Add to FAISS index
            if self.index.ntotal == 0:
                self.index = faiss.IndexFlatIP(embeddings.shape[1])
                if torch.cuda.is_available():
                    self.index = faiss.index_cpu_to_gpu(
                        faiss.StandardGpuResources(), 0, self.index
                    )
            
            self.index.add(embeddings)
            
            # Store metadata
            for chunk in batch:
                self.chunks.append(chunk)
                self.metadata.append(chunk.metadata)
        
        logger.info(f"Added {len(chunks)} chunks to vector store. Total: {len(self.chunks)}")
    
    def similarity_search(self, 
                         query: str, 
                         k: int = 5,
                         filter_criteria: Optional[Dict] = None) -> List[Dict]:
        """Search for similar documents to the query.
        
        Args:
            query: The search query
            k: Number of results to return
            filter_criteria: Optional filters to apply (e.g., {'subject': 'mathematics'})
            
        Returns:
            List of dictionaries with 'chunk' and 'score' keys
        """
        if self.index is None or not self.chunks:
            logger.warning("No documents in vector store")
            return []
        
        self.initialize_model()
        
        # Encode query
        query_embedding = self.embedding_model.encode(
            [query],
            convert_to_numpy=True,
            show_progress_bar=False
        )
        
        # Normalize query embedding
        faiss.normalize_L2(query_embedding)
        
        # Search in FAISS index
        scores, indices = self.index.search(query_embedding, k=min(k * 2, len(self.chunks)))
        
        # Process results
        results = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(self.chunks):  # Skip invalid indices
                continue
                
            chunk = self.chunks[idx]
            metadata = self.metadata[idx]
            
            # Apply filters if provided
            if filter_criteria:
                match = True
                for key, value in filter_criteria.items():
                    if key in metadata and metadata[key] != value:
                        match = False
                        break
                if not match:
                    continue
            
            results.append({
                'chunk': chunk,
                'score': float(score),
                'metadata': metadata
            })
            
            if len(results) >= k:
                break
        
        return results
    
    def save(self, path: Union[str, Path]):
        """Save the vector store to disk."""
        path = Path(path)
        path.mkdir(parents=True, exist_ok=True)
        
        # Save FAISS index
        if self.index is not None:
            faiss.write_index(
                faiss.index_gpu_to_cpu(self.index) if str(self.index).startswith('Gpu') else self.index,
                str(path / 'index.faiss')
            )
        
        # Save metadata
        metadata = {
            'model_name': self.model_name,
            'dimension': self.dimension,
            'num_chunks': len(self.chunks),
            'chunk_paths': [str(Path(chunk.source).relative_to(DATA_DIR)) if chunk.source else '' 
                           for chunk in self.chunks],
            'metadatas': self.metadata
        }
        
        with open(path / 'metadata.json', 'w', encoding='utf-8') as f:
            json.dump(metadata, f, ensure_ascii=False, indent=2)
        
        logger.info(f"Saved vector store to {path}")
    
    @classmethod
    def load(cls, path: Union[str, Path], device: str = None):
        """Load a vector store from disk."""
        path = Path(path)
        
        # Load metadata
        with open(path / 'metadata.json', 'r', encoding='utf-8') as f:
            metadata = json.load(f)
        
        # Initialize vector store
        store = cls(model_name=metadata['model_name'], device=device)
        store.dimension = metadata['dimension']
        store.metadata = metadata['metadatas']
        
        # Load FAISS index
        if (path / 'index.faiss').exists():
            store.index = faiss.read_index(str(path / 'index.faiss'))
            if torch.cuda.is_available():
                store.index = faiss.index_cpu_to_gpu(
                    faiss.StandardGpuResources(), 0, store.index
                )
        
        # Reconstruct chunks (without full text)
        store.chunks = [
            Chunk(
                id=f"chunk_{i}",
                text="",  # Text is not stored in the metadata
                metadata=meta,
                source=meta.get('source_path', ''),
                page_number=meta.get('page_number')
            )
            for i, meta in enumerate(store.metadata)
        ]
        
        logger.info(f"Loaded vector store from {path} with {len(store.chunks)} chunks")
        return store

class Retriever:
    """Handles retrieval of relevant documents for a given query."""
    
    def __init__(self, vector_store: VectorStore):
        self.vector_store = vector_store
    
    def retrieve(self, 
                query: str, 
                top_k: int = 5,
                subject: Optional[str] = None,
                grade: Optional[int] = None,
                min_score: float = 0.5) -> List[Dict]:
        """Retrieve relevant documents for a query.
        
        Args:
            query: The search query
            top_k: Maximum number of results to return
            subject: Filter by subject (e.g., 'mathematics')
            grade: Filter by grade (e.g., 12)
            min_score: Minimum similarity score (0-1)
            
        Returns:
            List of relevant chunks with scores and metadata
        """
        # Prepare filter criteria
        filter_criteria = {}
        if subject:
            filter_criteria['subject'] = subject.lower()
        if grade is not None:
            filter_criteria['grade'] = str(grade)
        
        # Perform similarity search
        results = self.vector_store.similar_search(
            query=query,
            k=top_k * 2,  # Get more results to filter by score
            filter_criteria=filter_criteria
        )
        
        # Filter by minimum score
        results = [r for r in results if r['score'] >= min_score]
        
        # Sort by score (descending)
        results.sort(key=lambda x: x['score'], reverse=True)
        
        # Limit to top_k results
        return results[:top_k]

# Example usage
if __name__ == "__main__":
    import logging
    logging.basicConfig(level=logging.INFO)
    
    # Example usage
    # 1. Create and populate a vector store
    # vector_store = VectorStore()
    # chunks = [...]  # List of Chunk objects
    # vector_store.add_documents(chunks)
    # vector_store.save("data/vector_store")
    
    # 2. Load an existing vector store
    # vector_store = VectorStore.load("data/vector_store")
    # retriever = Retriever(vector_store)
    
    # 3. Search for relevant documents
    # results = retriever.retrieve(
    #     "quadratic formula",
    #     subject="mathematics",
    #     grade=12,
    #     top_k=3
    # )
    # 
    # for i, result in enumerate(results, 1):
    #     print(f"\nResult {i} (Score: {result['score']:.3f}):")
    #     print(f"Subject: {result['metadata'].get('subject', 'N/A')}")
    #     print(f"Source: {result['metadata'].get('source_path', 'N/A')}")
    #     print("-" * 50)
    #     print(result['chunk'].text[:300] + "...")
    #     print("=" * 80)
