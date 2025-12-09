"""
Text Extraction Utility for PDF and EPUB Files

This script extracts text from PDF and EPUB files in the specified directories
and saves them as text files in an organized structure.
"""

import os
import re
import shutil
from pathlib import Path
from typing import List, Optional, Tuple
import logging

# Third-party libraries (will check if installed)
try:
    import fitz  # PyMuPDF for PDFs
    import ebooklib
    from bs4 import BeautifulSoup
    from ebooklib import epub
    from tqdm import tqdm
    from concurrent.futures import ThreadPoolExecutor, as_completed
    HAS_DEPS = True
except ImportError:
    HAS_DEPS = False

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('text_extraction.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

class TextExtractor:
    """Handles text extraction from PDF and EPUB files."""
    
    def __init__(self, base_dir: str, output_dir: str):
        """Initialize with base and output directories."""
        self.base_dir = Path(base_dir)
        self.output_dir = Path(output_dir)
        self.supported_formats = ('.pdf', '.epub')
        
        # Create output directory if it doesn't exist
        self.output_dir.mkdir(parents=True, exist_ok=True)
    
    def extract_pdf_text(self, pdf_path: Path) -> Optional[str]:
        """Extract text from a PDF file."""
        try:
            text = ""
            with fitz.open(pdf_path) as doc:
                for page in doc:
                    text += page.get_text() + "\n\n"
            return text.strip()
        except Exception as e:
            logger.error(f"Error extracting text from {pdf_path.name}: {str(e)}")
            return None
    
    def extract_epub_text(self, epub_path: Path) -> Optional[str]:
        """Extract text from an EPUB file."""
        try:
            book = epub.read_epub(epub_path)
            text = []
            
            # Extract text from all document items
            for item in book.get_items():
                if item.get_type() == ebooklib.ITEM_DOCUMENT:
                    soup = BeautifulSoup(item.get_content(), 'html.parser')
                    text.append(soup.get_text())
            
            return '\n\n'.join(text).strip()
        except Exception as e:
            logger.error(f"Error extracting text from {epub_path.name}: {str(e)}")
            return None
    
    def process_file(self, file_path: Path) -> Tuple[bool, str]:
        """Process a single file and return (success, output_path)."""
        # Determine output path
        rel_path = file_path.relative_to(self.base_dir)
        output_path = self.output_dir / rel_path.with_suffix('.txt')
        
        # Skip if already processed
        if output_path.exists():
            return True, str(output_path)
        
        # Create parent directory if it doesn't exist
        output_path.parent.mkdir(parents=True, exist_ok=True)
        
        # Extract text based on file type
        text = None
        if file_path.suffix.lower() == '.pdf':
            text = self.extract_pdf_text(file_path)
        elif file_path.suffix.lower() == '.epub':
            text = self.extract_epub_text(file_path)
        
        # Save extracted text
        if text:
            try:
                with open(output_path, 'w', encoding='utf-8') as f:
                    f.write(text)
                return True, str(output_path)
            except Exception as e:
                logger.error(f"Error saving text to {output_path}: {str(e)}")
                return False, str(output_path)
        
        return False, str(output_path)
    
    def find_documents(self) -> List[Path]:
        """Find all PDF and EPUB files in the base directory."""
        documents = []
        for ext in self.supported_formats:
            documents.extend(self.base_dir.rglob(f'*{ext}'))
            documents.extend(self.base_dir.rglob(f'*{ext.upper()}'))
        return documents
    
    def run(self, max_workers: int = 4):
        """Run text extraction on all found documents."""
        if not HAS_DEPS:
            logger.error("Required dependencies not found. Please install with:")
            logger.error("pip install pymupdf ebooklib beautifulsoup4 tqdm")
            return
        
        documents = self.find_documents()
        if not documents:
            logger.warning(f"No PDF or EPUB files found in {self.base_dir}")
            return
        
        logger.info(f"Found {len(documents)} documents to process")
        
        success_count = 0
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            # Create a dictionary to hold future to file mapping
            future_to_file = {
                executor.submit(self.process_file, doc): doc 
                for doc in documents
            }
            
            # Process results as they complete
            for future in tqdm(
                as_completed(future_to_file),
                total=len(future_to_file),
                desc="Extracting text"
            ):
                doc = future_to_file[future]
                try:
                    success, output_path = future.result()
                    if success:
                        success_count += 1
                        logger.debug(f"Processed: {doc} -> {output_path}")
                    else:
                        logger.warning(f"Failed to process: {doc}")
                except Exception as e:
                    logger.error(f"Error processing {doc}: {str(e)}")
        
        logger.info(f"Processing complete. Successfully processed {success_count}/{len(documents)} files.")
        logger.info(f"Extracted text saved to: {self.output_dir}")


def main():
    import argparse
    
    parser = argparse.ArgumentParser(description='Extract text from PDF and EPUB files')
    parser.add_argument('--input', type=str, required=True,
                        help='Base directory containing PDF/EPUB files')
    parser.add_argument('--output', type=str, default='extracted_text',
                        help='Output directory for extracted text files')
    parser.add_argument('--workers', type=int, default=4,
                        help='Number of worker threads (default: 4)')
    
    args = parser.parse_args()
    
    extractor = TextExtractor(args.input, args.output)
    extractor.run(max_workers=args.workers)


if __name__ == '__main__':
    main()
