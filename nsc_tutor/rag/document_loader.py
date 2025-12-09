"""Document loading and processing for NSC Tutor RAG system."""
import fitz  # PyMuPDF
import docx
import pandas as pd
from pathlib import Path
from typing import List, Dict, Optional, Union, Iterator, Tuple
import re
import json
from dataclasses import dataclass
import logging

from ..config.settings import CORPUS_DIR, DATA_DIR
from ..data_models import Chunk, SubjectType, Question, PaperMetadata, Citation

logger = logging.getLogger(__name__)

@dataclass
class Document:
    """Represents a document with metadata and content."""
    text: str
    metadata: Dict[str, str]
    page_number: Optional[int] = None
    source_path: Optional[Path] = None

class DocumentLoader:
    """Handles loading and processing of different document types."""
    
    def __init__(self, chunk_size: int = 500, chunk_overlap: int = 50):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        
    def load_document(self, file_path: Union[str, Path]) -> List[Document]:
        """Load a document and return its content with metadata."""
        file_path = Path(file_path)
        if not file_path.exists():
            raise FileNotFoundError(f"File not found: {file_path}")
            
        logger.info(f"Loading document: {file_path}")
        
        # Extract metadata from file path
        metadata = self._extract_metadata_from_path(file_path)
        
        # Load based on file extension
        if file_path.suffix.lower() == '.pdf':
            return self._load_pdf(file_path, metadata)
        elif file_path.suffix.lower() == '.docx':
            return self._load_docx(file_path, metadata)
        elif file_path.suffix.lower() == '.txt':
            return self._load_text(file_path, metadata)
        elif file_path.suffix.lower() == '.csv':
            return self._load_csv(file_path, metadata)
        else:
            raise ValueError(f"Unsupported file format: {file_path.suffix}")
    
    def _extract_metadata_from_path(self, file_path: Path) -> Dict[str, str]:
        """Extract metadata from file path structure."""
        parts = file_path.parts
        metadata = {
            'file_name': file_path.name,
            'file_type': file_path.suffix.lstrip('.'),
            'source_path': str(file_path)
        }
        
        # Extract subject, grade, paper from path
        try:
            subject_idx = parts.index('corpus')
            if len(parts) > subject_idx + 1:
                metadata['subject'] = parts[subject_idx + 1]
            if len(parts) > subject_idx + 2 and parts[subject_idx + 2].startswith('grade_'):
                metadata['grade'] = parts[subject_idx + 2].replace('grade_', '')
            if len(parts) > subject_idx + 3 and parts[subject_idx + 3] in ['P1', 'P2']:
                metadata['paper'] = parts[subject_idx + 3]
            if len(parts) > subject_idx + 4 and parts[subject_idx + 4] in ['en', 'afr']:
                metadata['language'] = parts[subject_idx + 4]
        except (ValueError, IndexError):
            pass
            
        return metadata
    
    def _load_pdf(self, file_path: Path, metadata: Dict) -> List[Document]:
        """Load and process PDF files."""
        documents = []
        try:
            with fitz.open(file_path) as doc:
                for page_num, page in enumerate(doc):
                    text = page.get_text("text")
                    page_metadata = metadata.copy()
                    page_metadata.update({
                        'page_number': page_num + 1,
                        'total_pages': len(doc)
                    })
                    documents.append(Document(
                        text=text,
                        metadata=page_metadata,
                        page_number=page_num + 1,
                        source_path=file_path
                    ))
        except Exception as e:
            logger.error(f"Error loading PDF {file_path}: {str(e)}")
            raise
        return documents
    
    def _load_docx(self, file_path: Path, metadata: Dict) -> List[Document]:
        """Load and process DOCX files."""
        try:
            doc = docx.Document(file_path)
            text = "\n".join([para.text for para in doc.paragraphs if para.text])
            return [Document(
                text=text,
                metadata=metadata,
                source_path=file_path
            )]
        except Exception as e:
            logger.error(f"Error loading DOCX {file_path}: {str(e)}")
            raise
    
    def _load_text(self, file_path: Path, metadata: Dict) -> List[Document]:
        """Load plain text files."""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                text = f.read()
            return [Document(
                text=text,
                metadata=metadata,
                source_path=file_path
            )]
        except Exception as e:
            logger.error(f"Error loading text file {file_path}: {str(e)}")
            raise
    
    def _load_csv(self, file_path: Path, metadata: Dict) -> List[Document]:
        """Load CSV files as tabular data."""
        try:
            df = pd.read_csv(file_path)
            # Convert each row to a document
            documents = []
            for _, row in df.iterrows():
                row_metadata = metadata.copy()
                row_metadata.update(row.to_dict())
                text = "\n".join(f"{col}: {val}" for col, val in row.items() if pd.notna(val))
                documents.append(Document(
                    text=text,
                    metadata=row_metadata,
                    source_path=file_path
                ))
            return documents
        except Exception as e:
            logger.error(f"Error loading CSV {file_path}: {str(e)}")
            raise
    
    def chunk_document(self, document: Document) -> List[Chunk]:
        """Split a document into chunks with overlapping."""
        text = document.text
        chunks = []
        chunk_id = 0
        
        # Split into paragraphs first
        paragraphs = [p for p in text.split('\n') if p.strip()]
        
        current_chunk = []
        current_length = 0
        
        for para in paragraphs:
            para_words = para.split()
            para_length = len(para_words)
            
            # If adding this paragraph exceeds chunk size, finalize current chunk
            if current_length + para_length > self.chunk_size and current_chunk:
                chunk_text = '\n'.join(current_chunk)
                chunks.append(self._create_chunk(chunk_text, document, chunk_id))
                chunk_id += 1
                
                # Keep overlap
                overlap = ' '.join(current_chunk[-self.chunk_overlap:])
                current_chunk = [overlap] if overlap.strip() else []
                current_length = len(overlap.split())
            
            current_chunk.append(para)
            current_length += para_length
        
        # Add the last chunk if not empty
        if current_chunk:
            chunk_text = '\n'.join(current_chunk)
            chunks.append(self._create_chunk(chunk_text, document, chunk_id))
        
        return chunks
    
    def _create_chunk(self, text: str, document: Document, chunk_id: int) -> Chunk:
        """Create a Chunk object from text and document metadata."""
        chunk_metadata = document.metadata.copy()
        chunk_metadata.update({
            'chunk_id': chunk_id,
            'chunk_size': len(text.split()),
            'source': str(document.source_path) if document.source_path else None
        })
        
        return Chunk(
            id=f"{document.source_path.stem}_chunk_{chunk_id}" if document.source_path else f"chunk_{chunk_id}",
            text=text,
            metadata=chunk_metadata,
            source=str(document.source_path) if document.source_path else None,
            page_number=document.page_number
        )
    
    def process_directory(self, directory: Union[str, Path], recursive: bool = True) -> List[Chunk]:
        """Process all supported documents in a directory."""
        directory = Path(directory)
        if not directory.exists() or not directory.is_dir():
            raise ValueError(f"Directory not found: {directory}")
        
        chunks = []
        patterns = ['*.pdf', '*.docx', '*.txt', '*.csv']
        
        for pattern in patterns:
            files = directory.rglob(pattern) if recursive else directory.glob(pattern)
            for file_path in files:
                try:
                    documents = self.load_document(file_path)
                    for doc in documents:
                        chunks.extend(self.chunk_document(doc))
                    logger.info(f"Processed {len(documents)} pages from {file_path}")
                except Exception as e:
                    logger.error(f"Error processing {file_path}: {str(e)}")
                    continue
        
        logger.info(f"Processed {len(chunks)} chunks from {directory}")
        return chunks

# Example usage
if __name__ == "__main__":
    import logging
    logging.basicConfig(level=logging.INFO)
    
    # Example usage
    loader = DocumentLoader(chunk_size=500, chunk_overlap=50)
    
    # Process a single file
    # documents = loader.load_document("path/to/your/document.pdf")
    # chunks = []
    # for doc in documents:
    #     chunks.extend(loader.chunk_document(doc))
    # print(f"Created {len(chunks)} chunks")
    
    # Process a directory
    # chunks = loader.process_directory("path/to/your/corpus")
    # print(f"Processed {len(chunks)} chunks from directory")
