"""
Siyavula API Content Scraper

This module provides functionality to scrape educational content from Siyavula's API.
"""

import os
import json
import time
import logging
import requests
from pathlib import Path
from typing import Dict, List, Optional, Any
from urllib.parse import urljoin

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class SiyavulaAPIScraper:
    """Scraper for Siyavula educational content using their API."""
    
    BASE_URL = "https://api.siyavula.com/reader/v1/"
    
    # Common headers to mimic a browser request
    HEADERS = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.siyavula.com/',
        'DNT': '1',
        'Connection': 'keep-alive'
    }
    
    # Subject to Siyavula subject code mapping
    SUBJECT_MAPPING = {
        'mathematics': 'maths',
        'physical-sciences': 'physical-sciences',
        'life-sciences': 'life-sciences',
        'accounting': 'accounting',
        'information-technology': 'information-technology',
        'mathematical-literacy': 'mathematical-literacy',
        'natural-sciences': 'natural-sciences',
        'computer-applications-technology': 'computer-applications-technology'
    }
    
    def __init__(self, output_dir: str = "training/siyavula"):
        """Initialize the Siyavula API scraper."""
        self.output_dir = Path(output_dir)
        self.session = requests.Session()
        self.session.headers.update(self.HEADERS)
    
    def get_books(self) -> List[Dict[str, Any]]:
        """Get a list of available books from the Siyavula API."""
        url = urljoin(self.BASE_URL, "books/list")
        try:
            response = self.session.get(url, timeout=15)
            response.raise_for_status()
            data = response.json()
            return data.get('books', [])
        except Exception as e:
            logger.error(f"Failed to fetch books: {e}")
            return []
    
    def get_book_content(self, book_id: str) -> Optional[Dict[str, Any]]:
        """Get the content of a specific book."""
        url = urljoin(self.BASE_URL, f"books/{book_id}")
        try:
            response = self.session.get(url, timeout=15)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Failed to fetch book {book_id}: {e}")
            return None
    
    def get_chapter_content(self, book_id: str, chapter_id: str) -> Optional[Dict[str, Any]]:
        """Get the content of a specific chapter."""
        url = urljoin(self.BASE_URL, f"books/{book_id}/chapters/{chapter_id}")
        try:
            response = self.session.get(url, timeout=15)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Failed to fetch chapter {chapter_id}: {e}")
            return None
    
    def scrape_subject(self, subject: str, grades: List[int] = None):
        """
        Scrape content for a specific subject and grades.
        
        Args:
            subject: Subject to scrape (e.g., 'mathematics', 'physical-sciences')
            grades: List of grades to scrape (default: [10, 11, 12])
        """
        if grades is None:
            grades = [10, 11, 12]
            
        logger.info(f"Starting to scrape {subject} for grades {grades}")
        
        # Get all available books
        books = self.get_books()
        if not books:
            logger.error("No books found. The API might be down or the endpoint has changed.")
            return
        
        # Filter books for the requested subject and grades
        subject_books = []
        subject_lower = subject.lower()
        
        for book in books:
            book_subject = book.get('subject', '').lower()
            book_grade = book.get('grade')
            
            # Check if this book matches our criteria
            if (subject_lower in book_subject or 
                any(s in book_subject for s in [subject_lower, self.SUBJECT_MAPPING.get(subject_lower, '')])):
                
                # Check if the grade matches
                if book_grade and int(book_grade) in grades:
                    subject_books.append(book)
        
        if not subject_books:
            logger.warning(f"No books found for subject: {subject} and grades: {grades}")
            return
        
        logger.info(f"Found {len(subject_books)} books for {subject}")
        
        # Process each book
        for book in subject_books:
            self._process_book(book, subject)
    
    def _process_book(self, book: Dict[str, Any], subject: str):
        """Process a single book and save its content."""
        book_id = book.get('id')
        book_title = book.get('title', 'Untitled')
        book_grade = book.get('grade', 'unknown')
        
        logger.info(f"Processing book: {book_title} (Grade {book_grade})")
        
        # Get the book content
        book_data = self.get_book_content(book_id)
        if not book_data:
            logger.error(f"Failed to get content for book: {book_title}")
            return
        
        # Create output directory
        output_dir = self.output_dir / subject / f"grade-{book_grade}"
        output_dir.mkdir(parents=True, exist_ok=True)
        
        # Save book metadata
        metadata = {
            'book_id': book_id,
            'title': book_title,
            'grade': book_grade,
            'subject': subject,
            'chapters': []
        }
        
        # Process each chapter
        chapters = book_data.get('chapters', [])
        for chapter in chapters:
            chapter_id = chapter.get('id')
            chapter_title = chapter.get('title', f"Chapter {len(metadata['chapters']) + 1}")
            
            logger.info(f"  Processing chapter: {chapter_title}")
            
            # Get chapter content
            chapter_data = self.get_chapter_content(book_id, chapter_id)
            if not chapter_data:
                logger.warning(f"    Failed to get content for chapter: {chapter_title}")
                continue
            
            # Extract sections from the chapter
            sections = self._extract_sections(chapter_data, book_id, chapter_id, output_dir)
            
            # Add to metadata
            metadata['chapters'].append({
                'id': chapter_id,
                'title': chapter_title,
                'section_count': len(sections),
                'sections': [s['title'] for s in sections]
            })
            
            # Be nice to the server
            time.sleep(1)
        
        # Save the metadata
        with open(output_dir / 'metadata.json', 'w', encoding='utf-8') as f:
            json.dump(metadata, f, indent=2, ensure_ascii=False)
    
    def _extract_sections(self, chapter_data: Dict[str, Any], 
                         book_id: str, chapter_id: str, 
                         output_dir: Path) -> List[Dict[str, Any]]:
        """Extract sections from chapter data and save them."""
        sections = []
        section_elements = chapter_data.get('sections', [])
        
        for i, section in enumerate(section_elements, 1):
            section_id = section.get('id')
            section_title = section.get('title', f"Section {i}")
            section_content = section.get('content', '')
            
            # Clean up the content
            # Remove HTML tags and extra whitespace
            import re
            from bs4 import BeautifulSoup
            
            soup = BeautifulSoup(section_content, 'html.parser')
            text_content = '\n\n'.join(p.get_text() for p in soup.find_all(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li']))
            
            # Create section data
            section_data = {
                'id': section_id,
                'title': section_title,
                'content': text_content,
                'section_number': i,
                'source_url': f"https://www.siyavula.com/read/za/{book_id}/chapters/{chapter_id}/sections/{section_id}",
                'scraped_at': time.strftime("%Y-%m-%d %H:%M:%S")
            }
            
            sections.append(section_data)
            
            # Save individual section
            section_file = output_dir / f"section_{i:03d}.json"
            with open(section_file, 'w', encoding='utf-8') as f:
                json.dump(section_data, f, indent=2, ensure_ascii=False)
        
        # Save all sections to a single file
        if sections:
            with open(output_dir / 'full_content.jsonl', 'w', encoding='utf-8') as f:
                for section in sections:
                    f.write(json.dumps(section, ensure_ascii=False) + '\n')
        
        return sections
    
    def close(self):
        """Close the session."""
        self.session.close()
    
    def __enter__(self):
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()


def main():
    """Main function to run the scraper."""
    import argparse
    
    parser = argparse.ArgumentParser(description='Scrape Siyavula educational content using their API.')
    parser.add_argument('--subject', type=str, default='mathematics',
                       help='Subject to scrape (default: mathematics)')
    parser.add_argument('--grades', type=int, nargs='+', default=[10, 11, 12],
                       help='Grades to scrape (default: 10 11 12)')
    parser.add_argument('--output', type=str, default='training/siyavula',
                       help='Output directory (default: training/siyavula)')
    
    args = parser.parse_args()
    
    with SiyavulaAPIScraper(output_dir=args.output) as scraper:
        scraper.scrape_subject(args.subject, args.grades)
    
    logger.info("Scraping completed successfully!")


if __name__ == "__main__":
    main()
