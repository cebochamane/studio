"""
RAG (Retrieval-Augmented Generation) pipeline for NSC Tutor.
Combines document retrieval with language model generation.
"""
from typing import Dict, List, Optional, Union, Any
from pathlib import Path
import logging
from dataclasses import dataclass
import json

from .retriever import VectorStore, Retriever
from ..data_models import Chunk, SubjectType

logger = logging.getLogger(__name__)

@dataclass
class RAGResult:
    """Container for RAG pipeline results."""
    answer: str
    source_documents: List[Dict[str, Any]]
    context: str
    metadata: Dict[str, Any]

class RAGPipeline:
    """End-to-end RAG pipeline for question answering."""
    
    def __init__(self, 
                 vector_store: Union[VectorStore, str, Path],
                 model_name: str = "mistralai/Mistral-7B-Instruct-v0.3",
                 device: str = None):
        """Initialize the RAG pipeline.
        
        Args:
            vector_store: Either a VectorStore instance or path to a saved vector store
            model_name: Name of the language model to use
            device: Device to run the model on ('cuda' or 'cpu')
        """
        self.device = device or ('cuda' if torch.cuda.is_available() else 'cpu')
        self.model_name = model_name
        
        # Initialize vector store
        if isinstance(vector_store, (str, Path)):
            logger.info(f"Loading vector store from {vector_store}")
            self.vector_store = VectorStore.load(vector_store, device=self.device)
        else:
            self.vector_store = vector_store
        
        self.retriever = Retriever(self.vector_store)
        self.model = None
        self.tokenizer = None
    
    def initialize_model(self):
        """Initialize the language model and tokenizer."""
        if self.model is None or self.tokenizer is None:
            logger.info(f"Loading language model: {self.model_name}")
            from transformers import AutoModelForCausalLM, AutoTokenizer
            
            self.tokenizer = AutoTokenizer.from_pretrained(
                self.model_name,
                trust_remote_code=True
            )
            
            self.model = AutoModelForCausalLM.from_pretrained(
                self.model_name,
                device_map="auto",
                torch_dtype=torch.float16 if 'cuda' in self.device else torch.float32,
                trust_remote_code=True
            )
            
            # Set padding token if not set
            if self.tokenizer.pad_token is None:
                self.tokenizer.pad_token = self.tokenizer.eos_token
    
    def format_prompt(self, 
                     question: str, 
                     context: str,
                     subject: str = None,
                     grade: int = None) -> str:
        """Format the prompt for the language model.
        
        Args:
            question: The user's question
            context: Retrieved context to include
            subject: Subject area (e.g., 'mathematics')
            grade: Grade level (e.g., 12)
            
        Returns:
            Formatted prompt string
        """
        prompt = [
            "You are a helpful tutor for the South African CAPS/NSC curriculum.",
            "Answer the question using only the provided context.",
            "If the context doesn't contain the answer, say you don't know.",
            "Always cite your sources using [source: document_name, page X].",
            "Be concise but thorough in your explanations.",
            "",
            f"Context for {subject.upper() if subject else 'the question'}:",
            "---",
            context,
            "---",
            "",
            f"Question: {question}",
            "Answer:"
        ]
        
        return "\n".join(prompt)
    
    def generate_answer(self, 
                       question: str,
                       subject: Optional[str] = None,
                       grade: Optional[int] = None,
                       top_k: int = 3,
                       max_length: int = 1000,
                       temperature: float = 0.7) -> RAGResult:
        """Generate an answer to a question using RAG.
        
        Args:
            question: The question to answer
            subject: Filter by subject (e.g., 'mathematics')
            grade: Filter by grade level (e.g., 12)
            top_k: Number of document chunks to retrieve
            max_length: Maximum length of generated answer
            temperature: Sampling temperature (0-1)
            
        Returns:
            RAGResult containing the answer and source documents
        """
        self.initialize_model()
        
        # 1. Retrieve relevant documents
        retrieved = self.retriever.retrieve(
            query=question,
            subject=subject,
            grade=grade,
            top_k=top_k
        )
        
        if not retrieved:
            return RAGResult(
                answer="I couldn't find any relevant information to answer your question.",
                source_documents=[],
                context="",
                metadata={"retrieved_docs": 0}
            )
        
        # 2. Format context from retrieved documents
        context_parts = []
        source_documents = []
        
        for i, result in enumerate(retrieved, 1):
            chunk = result['chunk']
            metadata = result['metadata']
            score = result['score']
            
            source_info = {
                'source': metadata.get('source_path', 'Unknown'),
                'page': chunk.page_number,
                'score': score,
                'subject': metadata.get('subject'),
                'grade': metadata.get('grade')
            }
            
            context_parts.append(
                f"[Document {i}] Source: {source_info['source']}, Page: {source_info['page']}\n"
                f"Relevance: {score:.2f}\n"
                f"{chunk.text}\n"
            )
            
            source_documents.append({
                'content': chunk.text,
                'metadata': source_info
            })
        
        context = "\n\n".join(context_parts)
        
        # 3. Format prompt
        prompt = self.format_prompt(
            question=question,
            context=context,
            subject=subject,
            grade=grade
        )
        
        # 4. Generate answer
        inputs = self.tokenizer(
            prompt,
            return_tensors="pt",
            padding=True,
            truncation=True,
            max_length=4000,  # Leave room for generation
            return_token_type_ids=False
        ).to(self.device)
        
        with torch.no_grad():
            outputs = self.model.generate(
                **inputs,
                max_new_tokens=max_length,
                temperature=temperature,
                do_sample=True,
                top_p=0.9,
                pad_token_id=self.tokenizer.eos_token_id
            )
        
        # Decode and clean up the response
        answer = self.tokenizer.decode(
            outputs[0][inputs['input_ids'].shape[1]:],
            skip_special_tokens=True
        ).strip()
        
        return RAGResult(
            answer=answer,
            source_documents=source_documents,
            context=context,
            metadata={
                'retrieved_docs': len(retrieved),
                'model': self.model_name,
                'subject': subject,
                'grade': grade
            }
        )
    
    def __call__(self, question: str, **kwargs) -> RAGResult:
        """Alias for generate_answer for easier invocation."""
        return self.generate_answer(question, **kwargs)

# Example usage
if __name__ == "__main__":
    import torch
    import logging
    logging.basicConfig(level=logging.INFO)
    
    # Example usage
    # 1. Initialize the pipeline
    # pipeline = RAGPipeline(
    #     vector_store="data/vector_store",
    #     model_name="mistralai/Mistral-7B-Instruct-v0.3",
    #     device="cuda" if torch.cuda.is_available() else "cpu"
    # )
    
    # 2. Ask a question
    # question = "What is the quadratic formula and how is it derived?"
    # result = pipeline(
    #     question,
    #     subject="mathematics",
    #     grade=12,
    #     top_k=3
    # )
    
    # 3. Print the result
    # print("\nQuestion:", question)
    # print("\nAnswer:")
    # print(result.answer)
    # 
    # print("\nSources:")
    # for i, doc in enumerate(result.source_documents, 1):
    #     print(f"\nSource {i}:")
    #     print(f"- Document: {doc['metadata']['source']}")
    #     print(f"- Page: {doc['metadata']['page']}")
    #     print(f"- Relevance: {doc['metadata']['score']:.3f}")
    #     print("-" * 50)
