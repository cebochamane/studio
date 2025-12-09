"""
SA Exam Papers Scraper

This module provides functionality to scrape past exam papers from saexampapers.co.za.
It's designed to be integrated with the existing NSC Tutor scraping infrastructure.
"""

import os
import re
import time
import json
import logging
import random
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any
from urllib.parse import urljoin, urlparse

from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException, WebDriverException
from webdriver_manager.chrome import ChromeDriverManager
from bs4 import BeautifulSoup
from tqdm import tqdm

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Default headers to mimic a browser
DEFAULT_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'DNT': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Sec-Fetch-User': '?1',
    'Cache-Control': 'max-age=0',
}

class SAExamPapersScraper:
    """Scraper for SA Exam Papers website (saexampapers.co.za)."""
    
    BASE_URL = "https://www.saexampapers.co.za"
    
    # Mapping of subjects to their URLs on SA Exam Papers
    SUBJECT_URLS = {
        'mathematics': {
            'grade-12': f"{BASE_URL}/grade-12-mathematics/",
            'grade-11': f"{BASE_URL}/grade-11-mathematics/",
            'grade-10': f"{BASE_URL}/grade-10-mathematics/"
        },
        'physical-sciences': {
            'grade-12': f"{BASE_URL}/grade-12-physical-sciences/",
            'grade-11': f"{BASE_URL}/grade-11-physical-sciences/",
            'grade-10': f"{BASE_URL}/grade-10-physical-sciences/"
        },
        'life-sciences': {
            'grade-12': f"{BASE_URL}/grade-12-life-sciences/",
            'grade-11': f"{BASE_URL}/grade-11-life-sciences/",
            'grade-10': f"{BASE_URL}/grade-10-life-sciences/"
        },
        'accounting': {
            'grade-12': f"{BASE_URL}/grade-12-accounting/",
            'grade-11': f"{BASE_URL}/grade-11-accounting/",
            'grade-10': f"{BASE_URL}/grade-10-accounting/"
        },
        'information-technology': {
            'grade-12': f"{BASE_URL}/grade-12-information-technology/",
            'grade-11': f"{BASE_URL}/grade-11-information-technology/",
            'grade-10': f"{BASE_URL}/grade-10-information-technology/"
        },
        'mathematical-literacy': {
            'grade-12': f"{BASE_URL}/grade-12-mathematical-literacy/",
            'grade-11': f"{BASE_URL}/grade-11-mathematical-literacy/",
            'grade-10': f"{BASE_URL}/grade-10-mathematical-literacy/"
        }
    }
    
    def __init__(self, output_dir: str = "training/manual_downloads/saexampapers", headless: bool = True):
        """Initialize the scraper with output directory.
        
        Args:
            output_dir: Directory to save downloaded files
            headless: Whether to run browser in headless mode
        """
        self.output_dir = Path(output_dir)
        self.visited_urls = set()
        self.headless = headless
        
        # Initialize the WebDriver
        self.driver = self._init_driver()
        
        # Create output directory if it doesn't exist
        self.output_dir.mkdir(parents=True, exist_ok=True)
    
    def _init_driver(self):
        """Initialize and configure the Selenium WebDriver."""
        chrome_options = Options()
        if self.headless:
            chrome_options.add_argument("--headless=new")
        
        # Add browser-like headers and settings
        chrome_options.add_argument("--no-sandbox")
        chrome_options.add_argument("--disable-dev-shm-usage")
        chrome_options.add_argument("--window-size=1920,1080")
        chrome_options.add_argument("--disable-blink-features=AutomationControlled")
        chrome_options.add_experimental_option("excludeSwitches", ["enable-automation"])
        chrome_options.add_experimental_option('useAutomationExtension', False)
        
        # Set a realistic user agent
        user_agent = (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/120.0.0.0 Safari/537.36"
        )
        chrome_options.add_argument(f"user-agent={user_agent}")
        
        try:
            service = Service(ChromeDriverManager().install())
            driver = webdriver.Chrome(service=service, options=chrome_options)
            driver.set_page_load_timeout(30)
            
            # Set additional browser-like headers
            driver.execute_cdp_cmd(
                'Network.setUserAgentOverride',
                {"userAgent": user_agent}
            )
            
            return driver
        except Exception as e:
            logger.error(f"Failed to initialize WebDriver: {e}")
            raise
    
    def _make_request(self, url: str, wait_for: str = None, timeout: int = 30) -> Optional[str]:
        """Load a URL with Selenium and return the page source.
        
        Args:
            url: URL to load
            wait_for: CSS selector to wait for (optional)
            timeout: Maximum time to wait in seconds
            
        Returns:
            Page source as string or None if failed
        """
        try:
            self.driver.get(url)
            
            # Wait for a specific element if specified
            if wait_for:
                WebDriverWait(self.driver, timeout).until(
                    EC.presence_of_element_located((By.CSS_SELECTOR, wait_for))
                )
            
            # Wait a bit for dynamic content to load
            time.sleep(2)
            
            # Scroll to the bottom of the page to trigger lazy loading
            self.driver.execute_script("window.scrollTo(0, document.body.scrollHeight);")
            time.sleep(1)
            
            return self.driver.page_source
            
        except TimeoutException:
            logger.warning(f"Timed out waiting for {wait_for} on {url}")
            return self.driver.page_source  # Return what we have
            
        except WebDriverException as e:
            logger.error(f"Error loading {url}: {e}")
            return None
    
    def _extract_metadata(self, text: str, url: str) -> Dict[str, Any]:
        """Extract metadata from the link text and URL."""
        # Default metadata
        metadata = {
            'title': text.strip(),
            'year': None,
            'province': None,
            'paper_type': None,  # QP (Question Paper), MEMO (Memorandum), AB (Answer Book), etc.
            'paper_number': None,  # P1, P2, etc.
            'language': None,  # en, afr
            'exam_type': None,  # NSC, IEB, etc.
            'subject': None,
            'grade': None,
            'source_url': url,
            'scraped_at': time.strftime("%Y-%m-%d %H:%M:%S")
        }
        
        # Extract year (4-digit number between 2000-2099)
        year_match = re.search(r'(20\d{2})', text)
        if year_match:
            metadata['year'] = int(year_match.group(1))
        
        # Extract province
        provinces = [
            'eastern cape', 'western cape', 'gauteng', 'kwazulu-natal', 'limpopo',
            'mpumalanga', 'north west', 'northern cape', 'free state'
        ]
        for province in provinces:
            if province in text.lower():
                metadata['province'] = province.title()
                break
        
        # Extract paper type and number
        paper_matches = [
            (r'(QP|Question Paper|Paper|P)[\s-]*(\d+)', 'QP'),  # QP1, Paper 1, P1, etc.
            (r'(Memo|Memorandum|MEMO|M)', 'MEMO'),
            (r'(Answer Book|AB|Ans)', 'AB'),
            (r'(Data Sheet|Formula Sheet|DS)', 'DS'),
            (r'(Examiner\'?s Report|Report|ER)', 'ER')
        ]
        
        for pattern, paper_type in paper_matches:
            if re.search(pattern, text, re.IGNORECASE):
                metadata['paper_type'] = paper_type
                # Try to extract paper number if it's a question paper
                if paper_type == 'QP':
                    num_match = re.search(r'(?:(?:QP|Paper|P)[\s-]*)(\d+)', text, re.IGNORECASE)
                    if num_match:
                        metadata['paper_number'] = int(num_match.group(1))
                break
        
        # Extract language
        if any(term in text.lower() for term in ['eng', 'english', 'afr', 'afrikaans']):
            if any(term in text.lower() for term in ['eng', 'english']):
                metadata['language'] = 'en'
            elif any(term in text.lower() for term in ['afr', 'afrikaans']):
                metadata['language'] = 'afr'
        
        # Extract exam type
        if 'nsc' in text.lower():
            metadata['exam_type'] = 'NSC'
        elif 'ieb' in text.lower():
            metadata['exam_type'] = 'IEB'
        
        # Extract subject and grade from URL
        url_parts = url.lower().split('/')
        for part in url_parts:
            if 'grade-' in part:
                metadata['grade'] = part.replace('grade-', '')
            
            # Match subject from URL
            for subject in self.SUBJECT_URLS.keys():
                if subject.replace('-', '') in part.replace('-', ''):
                    metadata['subject'] = subject
                    break
        
        return metadata
    
    def _sanitize_filename(self, text: str) -> str:
        """Convert text to a safe filename."""
        # Remove invalid characters
        filename = re.sub(r'[<>:"/\\|?*\x00-\x1F\x7F]', '', text)
        # Replace spaces and multiple underscores with a single underscore
        filename = re.sub(r'[\s_]+', '_', filename)
        # Remove leading/trailing underscores and dots
        filename = filename.strip('_.')
        # Truncate to avoid path length issues
        return filename[:200]
    
    def _download_file(self, url: str, output_path: Path, metadata: Dict[str, Any]) -> bool:
        """Download a file and save it with metadata."""
        # Skip if file already exists
        if output_path.exists():
            logger.info(f"Skipping existing file: {output_path}")
            return True
        
        # Create parent directories if they don't exist
        try:
            # Ensure the parent directory exists
            output_path.parent.mkdir(parents=True, exist_ok=True)
            
            # Use Selenium to navigate to the PDF URL
            self.driver.get(url)
            
            # Wait a bit for the file to start downloading
            time.sleep(2)
            
            # Check if we're on a PDF page or if it's a direct download
            if 'pdf' in self.driver.current_url.lower() or 'blob:' in self.driver.current_url.lower():
                # If it's a PDF, we can get the page source as binary data
                pdf_content = self.driver.page_source.encode('utf-8')
                with open(output_path, 'wb') as f:
                    f.write(pdf_content)
            else:
                # If not a PDF, try to find the download link or button
                try:
                    # Look for a download button or link
                    download_btn = self.driver.find_element(
                        By.XPATH, 
                        '//a[contains(@href, ".pdf") or contains(@href, "download") or contains(text(), "Download")]'
                    )
                    download_url = download_btn.get_attribute('href')
                    if download_url:
                        # If we found a download link, navigate to it
                        self.driver.get(download_url)
                        time.sleep(2)  # Wait for download to start
                except:
                    # If we can't find a download button, just take a screenshot
                    self.driver.save_screenshot(str(output_path.with_suffix('.png')))
                    logger.warning(f"Could not find PDF content at {url}, saved screenshot instead")
                    return False
            
            # Save metadata as JSON
            metadata_path = output_path.with_suffix('.json')
            with open(metadata_path, 'w', encoding='utf-8') as f:
                json.dump(metadata, f, indent=2, ensure_ascii=False)
            
            logger.info(f"Downloaded {url} to {output_path}")
            return True
            
        except Exception as e:
            logger.error(f"Error downloading {url}: {e}")
            # Clean up partially downloaded file if it exists
            if output_path.exists():
                output_path.unlink()
            return False
    
    def scrape_subject(self, subject: str, grades: List[str] = None):
        """Scrape all papers for a specific subject and grades."""
        if subject not in self.SUBJECT_URLS:
            logger.error(f"Unsupported subject: {subject}. Available subjects: {', '.join(self.SUBJECT_URLS.keys())}")
            return False
        
        if not grades:
            grades = list(self.SUBJECT_URLS[subject].keys())
        
        success = True
        for grade in grades:
            if grade not in self.SUBJECT_URLS[subject]:
                logger.warning(f"No papers available for {subject} {grade}. Skipping...")
                continue
                
            url = self.SUBJECT_URLS[subject][grade]
            logger.info(f"Scraping {subject} - {grade} from {url}")
            
            if not self._scrape_grade_page(url, subject, grade):
                success = False
                
            # Be nice to the server
            time.sleep(2)
        
        return success
    
    def _scrape_grade_page(self, url: str, subject: str, grade: str) -> bool:
        """Scrape a grade page for PDF links."""
        logger.info(f"Loading page: {url}")
        
        # Try different selectors to find the content
        selectors_to_try = [
            'a[href$=".pdf"]',  # Direct PDF links
            '.entry-content a[href*="download"]',  # Common download link pattern
            '.download-link',  # Common download link class
            'a.download',  # Another common download link class
            'a:has(img[src*="pdf"])',  # Links with PDF icons
            'a:contains("Download")',  # Links with "Download" text
            'a:contains("PDF")',  # Links with "PDF" text
            'a[href*="file"]',  # Links with "file" in URL
            'a[href*="download"]',  # Links with "download" in URL
            'a[href*="paper"]',  # Links with "paper" in URL
            'a[href*="exam"]',  # Links with "exam" in URL
            'a[href*="past"]',  # Links with "past" in URL
        ]
        
        pdf_links = []
        
        # Try each selector until we find PDF links
        for selector in selectors_to_try:
            try:
                # Load the page and wait for the selector
                self.driver.get(url)
                WebDriverWait(self.driver, 10).until(
                    EC.presence_of_element_located((By.CSS_SELECTOR, selector))
                )
                
                # Scroll to load any lazy-loaded content
                self.driver.execute_script("window.scrollTo(0, document.body.scrollHeight);")
                time.sleep(2)
                
                # Find all matching elements
                elements = self.driver.find_elements(By.CSS_SELECTOR, selector)
                
                # Extract links
                for elem in elements:
                    try:
                        href = elem.get_attribute('href')
                        if href and href.lower().endswith('.pdf'):
                            text = elem.text.strip() or elem.get_attribute('title') or f"{subject} {grade} Paper"
                            full_url = urljoin(url, href)
                            pdf_links.append((text, full_url))
                    except Exception as e:
                        logger.debug(f"Error processing element: {e}")
                        continue
                
                # If we found some PDFs, no need to try other selectors
                if pdf_links:
                    break
                    
            except TimeoutException:
                logger.debug(f"Selector not found: {selector}")
                continue
            except Exception as e:
                logger.debug(f"Error with selector {selector}: {e}")
                continue
        
        # If no PDFs found with selectors, try to find any PDF links on the page
        if not pdf_links:
            logger.info("No PDFs found with selectors, trying to find any PDF links on the page...")
            try:
                self.driver.get(url)
                time.sleep(3)  # Wait for page to load
                
                # Try to find any PDF links
                links = self.driver.find_elements(By.TAG_NAME, 'a')
                for link in links:
                    try:
                        href = link.get_attribute('href')
                        if href and href.lower().endswith('.pdf'):
                            text = link.text.strip() or f"{subject} {grade} Paper"
                            full_url = urljoin(url, href)
                            pdf_links.append((text, full_url))
                    except:
                        continue
            except Exception as e:
                logger.error(f"Error finding PDF links: {e}")
        
        # If still no PDFs found, try to save the page source for debugging
        if not pdf_links:
            logger.warning(f"No PDF links found on {url}")
            try:
                debug_dir = self.output_dir / "_debug"
                debug_dir.mkdir(exist_ok=True, parents=True)
                
                # Save page source
                page_source = self.driver.page_source
                with open(debug_dir / f"{subject}_{grade}_page.html", 'w', encoding='utf-8') as f:
                    f.write(page_source)
                
                # Take a screenshot
                self.driver.save_screenshot(str(debug_dir / f"{subject}_{grade}_screenshot.png"))
                
                logger.info(f"Saved debug information to {debug_dir}")
            except Exception as e:
                logger.error(f"Error saving debug information: {e}")
                
            return False
        
        logger.info(f"Found {len(pdf_links)} PDFs for {subject} {grade}")
        
        # Download each PDF with metadata
        success = True
        for text, pdf_url in tqdm(pdf_links, desc=f"Downloading {subject} {grade} PDFs"):
            # Skip if we've already processed this URL
            if pdf_url in self.visited_urls:
                continue
                
            self.visited_urls.add(pdf_url)
            
            # Extract metadata from the link text
            metadata = self._extract_metadata(text, pdf_url)
            
            # Ensure required metadata is set
            metadata['subject'] = subject
            metadata['grade'] = grade.split('-')[-1]  # Convert 'grade-12' to '12'
            if not metadata.get('title'):
                metadata['title'] = f"{subject} {grade} Paper"
            
            # Create a safe filename
            filename = self._sanitize_filename(f"{subject}_{grade}_{metadata.get('year', '')}_{metadata.get('paper_type', '')}_{metadata.get('paper_number', '')}")
            if metadata.get('language'):
                filename += f"_{metadata['language']}"
            filename += ".pdf"
            
            # Determine output path
            output_dir = self.output_dir / subject / f"grade-{metadata['grade']}"
            output_path = output_dir / filename
            
            # Download the file
            if not self._download_file(pdf_url, output_path, metadata):
                logger.error(f"Failed to download {pdf_url}")
                success = False
                continue
            
            # Be nice to the server
            time.sleep(1)
        
        return success

def main():
    """Command-line interface for the SA Exam Papers scraper."""
    import argparse
    
    parser = argparse.ArgumentParser(description='Scrape past exam papers from saexampapers.co.za')
    parser.add_argument('--subject', type=str, default='mathematics',
                       help='Subject to scrape (default: mathematics)')
    parser.add_argument('--grades', type=str, nargs='+', default=['grade-12'],
                       help='Grades to scrape (e.g., grade-10 grade-11 grade-12)')
    parser.add_argument('--output', type=str, default='training/manual_downloads/saexampapers',
                       help='Output directory (default: training/manual_downloads/saexampapers)')
    
    args = parser.parse_args()
    
    scraper = SAExamPapersScraper(output_dir=args.output)
    success = scraper.scrape_subject(args.subject, args.grades)
    
    if success:
        logger.info("Scraping completed successfully!")
    else:
        logger.error("Scraping completed with some errors.")

if __name__ == "__main__":
    main()
