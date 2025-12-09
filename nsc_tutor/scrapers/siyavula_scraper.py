"""
Siyavula Content Scraper

This module provides functionality to scrape educational content from Siyavula's website
using Selenium for JavaScript rendering and proper waiting mechanisms.
"""

import os
import time
import json
import logging
from pathlib import Path
from typing import Dict, List, Optional
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException, NoSuchElementException
from urllib.parse import urljoin

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class SiyavulaScraper:
    """Scraper for Siyavula educational content."""
    
    BASE_URL = "https://www.siyavula.com"
    
    def __init__(self, output_dir: str = "training/siyavula", headless: bool = True):
        """
        Initialize the Siyavula scraper.
        
        Args:
            output_dir: Directory to save scraped content
            headless: Whether to run browser in headless mode
        """
        self.output_dir = Path(output_dir)
        self.headless = headless
        self.driver = self._init_driver()
        
    def _init_driver(self):
        """Initialize and return a configured Selenium WebDriver."""
        from selenium.webdriver.chrome.service import Service
        from selenium.webdriver.chrome.options import Options
        from webdriver_manager.chrome import ChromeDriverManager
        
        chrome_options = Options()
        if self.headless:
            chrome_options.add_argument("--headless")
        chrome_options.add_argument("--no-sandbox")
        chrome_options.add_argument("--disable-dev-shm-usage")
        chrome_options.add_argument("--window-size=1920,1080")
        
        # Add user agent to mimic a real browser
        chrome_options.add_argument('--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36')
        
        try:
            service = Service(ChromeDriverManager().install())
            driver = webdriver.Chrome(service=service, options=chrome_options)
            driver.set_page_load_timeout(30)
            return driver
        except Exception as e:
            logger.error(f"Failed to initialize WebDriver: {e}")
            raise
    
    def _wait_for_element(self, by: By, selector: str, timeout: int = 10):
        """Wait for an element to be present on the page."""
        try:
            return WebDriverWait(self.driver, timeout).until(
                EC.presence_of_element_located((by, selector))
            )
        except TimeoutException:
            logger.warning(f"Timed out waiting for element: {selector}")
            return None
    
    def _get_page_content(self, url: str) -> Optional[str]:
        """Get the page content with retries and handle dynamic content."""
        max_retries = 3
        for attempt in range(max_retries):
            try:
                self.driver.get(url)
                
                # Wait for the page to be interactive
                time.sleep(3)  # Initial wait for any JavaScript to load
                
                # Try different selectors for main content
                selectors = [
                    'main', 
                    '.book-content', 
                    '.chapter-content',
                    '.book-view',
                    '.book-text',
                    'article',
                    'body'  # Fallback to body if nothing else works
                ]
                
                # Wait for any of the selectors to be present
                for selector in selectors:
                    try:
                        element = self._wait_for_element(By.CSS_SELECTOR, selector, timeout=5)
                        if element:
                            # Scroll to the element to trigger any lazy loading
                            self.driver.execute_script("arguments[0].scrollIntoView({behavior: 'smooth', block: 'center'});", element)
                            time.sleep(1)  # Wait for any lazy-loaded content
                            break
                    except:
                        continue
                
                # Take a screenshot for debugging
                screenshot_path = Path("debug_screenshots")
                screenshot_path.mkdir(exist_ok=True)
                filename = f"{url.replace('https://', '').replace('/', '_')}.png"
                self.driver.save_screenshot(str(screenshot_path / filename))
                
                return self.driver.page_source
                
            except Exception as e:
                logger.warning(f"Attempt {attempt + 1} failed for {url}: {str(e)}")
                if attempt == max_retries - 1:
                    logger.error(f"Failed to load {url} after {max_retries} attempts")
                    return None
                time.sleep(2)  # Wait before retrying
    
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
        
        for grade in grades:
            grade_str = f"grade-{grade}"
            logger.info(f"Scraping {subject} - {grade_str}")
            
            # Create output directory
            output_dir = self.output_dir / subject / grade_str
            output_dir.mkdir(parents=True, exist_ok=True)
            
            # Scrape the main content page for this grade
            self._scrape_grade_content(subject, grade_str, output_dir)
    
    def _scrape_grade_content(self, subject: str, grade: str, output_dir: Path):
        """Scrape content for a specific subject and grade."""
        # Build the URL for the grade page
        url = f"{self.BASE_URL}/read/za/{subject}/{grade}"
        logger.info(f"Scraping content from: {url}")
        
        page_content = self._get_page_content(url)
        if not page_content:
            logger.error(f"Failed to load content from {url}")
            return
        
        # Parse the page with BeautifulSoup
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(page_content, 'html.parser')
        
        # Extract chapters/sections
        chapters = []
        chapter_links = soup.select('.chapter-list a, .toc-chapter a')
        
        if not chapter_links:
            logger.warning(f"No chapters found at {url}")
            # Try to extract content directly if no chapter links found
            self._extract_content(soup, subject, grade, "", output_dir)
            return
        
        # Process each chapter
        for i, link in enumerate(chapter_links, 1):
            chapter_url = urljoin(self.BASE_URL, link.get('href'))
            chapter_title = link.get_text(strip=True) or f"Chapter {i}"
            
            logger.info(f"Scraping chapter: {chapter_title}")
            
            # Get chapter content
            self.driver.get(chapter_url)
            chapter_soup = BeautifulSoup(self.driver.page_source, 'html.parser')
            
            # Extract content for this chapter
            chapter_content = self._extract_content(
                chapter_soup, subject, grade, chapter_title, output_dir
            )
            
            if chapter_content:
                chapters.append({
                    'title': chapter_title,
                    'url': chapter_url,
                    'sections': chapter_content
                })
            
            # Be nice to the server
            time.sleep(1)
        
        # Save the chapter metadata
        metadata = {
            'subject': subject,
            'grade': grade,
            'url': url,
            'chapters': chapters,
            'scraped_at': time.strftime("%Y-%m-%d %H:%M:%S")
        }
        
        with open(output_dir / 'metadata.json', 'w', encoding='utf-8') as f:
            json.dump(metadata, f, indent=2, ensure_ascii=False)
    
    def _extract_content(self, soup, subject: str, grade: str, 
                        chapter_title: str, output_dir: Path) -> List[Dict]:
        """Extract content from a page and save it."""
        sections = []
        
        # Create output directory if it doesn't exist
        output_dir.mkdir(parents=True, exist_ok=True)
        
        # Try different selectors to find content
        content_selectors = [
            '.section, .section-content',  # Standard section selectors
            'div[role="main"]',          # Main content area
            '.book-text',                 # Book text content
            'article',                    # Article tag
            '.content',                   # Generic content class
            'div.container',              # Container divs
            'div.row',                    # Rows in the content
            'div.col-md-8, div.col-lg-9'  # Common content column classes
        ]
        
        # Try to find content using different selectors
        content_found = False
        
        for selector in content_selectors:
            section_elements = soup.select(selector)
            if not section_elements:
                continue
                
            logger.info(f"Found content using selector: {selector}")
            content_found = True
            
            for i, section in enumerate(section_elements, 1):
                # Skip very small sections that are likely navigation or headers
                if len(section.get_text(strip=True)) < 50:
                    continue
                    
                # Get section title
                title_elem = section.find(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
                title = title_elem.get_text(strip=True) if title_elem else f"Section {i}"
                
                # Extract text content, preserving some structure
                content_parts = []
                
                # Add title if it's not already in the content
                if title_elem and title_elem.get_text(strip=True):
                    content_parts.append(f"# {title}")
                
                # Extract text from all paragraphs and lists
                for elem in section.find_all(['p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']):
                    text = elem.get_text(strip=True)
                    if text and len(text) > 10:  # Skip very short texts
                        if elem.name.startswith('h'):
                            level = int(elem.name[1])
                            content_parts.append(f"{'#' * level} {text}")
                        elif elem.name == 'li':
                            content_parts.append(f"- {text}")
                        else:
                            content_parts.append(text)
                
                content = '\n\n'.join(content_parts)
                
                if not content.strip():
                    continue
                
                # Create section data
                section_data = {
                    'title': title,
                    'content': content,
                    'section_number': i,
                    'chapter': chapter_title,
                    'source_url': self.driver.current_url,
                    'scraped_at': time.strftime("%Y-%m-%d %H:%M:%S")
                }
                
                sections.append(section_data)
                
                # Save individual section
                section_file = output_dir / f"section_{i:03d}.json"
                with open(section_file, 'w', encoding='utf-8') as f:
                    json.dump(section_data, f, indent=2, ensure_ascii=False)
            
            # If we found content with this selector, no need to try others
            if sections:
                break
        
        # If no content found with selectors, try to extract text from the whole page
        if not content_found or not sections:
            logger.warning("No content found with selectors, falling back to full page text extraction")
            
            # Get all text from the page with some basic cleaning
            text = '\n\n'.join([p.get_text(strip=True) for p in soup.find_all(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']) if p.get_text(strip=True)])
            
            if text.strip():
                section_data = {
                    'title': f"{subject.capitalize()} {grade.replace('-', ' ').capitalize()} Content",
                    'content': text,
                    'section_number': 1,
                    'chapter': chapter_title or "General",
                    'source_url': self.driver.current_url,
                    'scraped_at': time.strftime("%Y-%m-%d %H:%M:%S")
                }
                sections.append(section_data)
                
                # Save the single section
                section_file = output_dir / "section_001.json"
                with open(section_file, 'w', encoding='utf-8') as f:
                    json.dump(section_data, f, indent=2, ensure_ascii=False)
        
        # Save all sections to a single file
        if sections:
            with open(output_dir / 'full_content.jsonl', 'w', encoding='utf-8') as f:
                for section in sections:
                    f.write(json.dumps(section, ensure_ascii=False) + '\n')
        
        return sections
    
    def close(self):
        """Close the WebDriver."""
        if hasattr(self, 'driver'):
            self.driver.quit()
    
    def __enter__(self):
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()


def main():
    """Main function to run the scraper."""
    import argparse
    
    parser = argparse.ArgumentParser(description='Scrape Siyavula educational content.')
    parser.add_argument('--subject', type=str, default='mathematics',
                       help='Subject to scrape (default: mathematics)')
    parser.add_argument('--grades', type=int, nargs='+', default=[10, 11, 12],
                       help='Grades to scrape (default: 10 11 12)')
    parser.add_argument('--output', type=str, default='training/siyavula',
                       help='Output directory (default: training/siyavula)')
    parser.add_argument('--headless', action='store_true',
                       help='Run browser in headless mode (default: True)')
    
    args = parser.parse_args()
    
    with SiyavulaScraper(output_dir=args.output, headless=args.headless) as scraper:
        scraper.scrape_subject(args.subject, args.grades)
    
    logger.info("Scraping completed successfully!")


if __name__ == "__main__":
    main()
