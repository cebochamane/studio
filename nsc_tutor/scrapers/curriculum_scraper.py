import os
import re
import sys
import json
import time
import logging
import requests
from typing import Dict, List, Optional, Set, Tuple, Any, Union
from dataclasses import dataclass, asdict, field
from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse, parse_qs, urlunparse
from tqdm import tqdm
from loguru import logger

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

@dataclass
class ScrapedContent:
    """Container for scraped content with metadata."""
    url: str
    title: str
    content: str
    subject: str
    source: str
    content_type: str = "text/html"
    language: str = "en"
    grade_level: Optional[str] = None
    topics: List[str] = None
    metadata: Dict = None

    def to_dict(self) -> Dict:
        """Convert to dictionary for JSON serialization."""
        return asdict(self)

class CurriculumScraper:
    """Scraper for educational content across multiple sources."""
    
    def __init__(self, output_dir: str = "data/scraped"):
        """Initialize the scraper with output directory."""
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        
        # Initialize session with headers
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Referer': 'https://www.education.gov.za/'
        })
        
        # Add DBE-specific cookies
        self.session.cookies.update({
            'language': 'en-US',
            'dnn_IsMobile': 'false',
            'cookieconsent_status': 'dismiss',
            'Dnn_IsMobile': 'false'
        })
        
        # Track visited URLs to avoid duplicates
        self.visited_urls: Set[str] = set()
        
        # Rate limiting
        self.last_request_time = 0
        self.request_delay = 1.0  # seconds between requests
        
        # Subject-specific configurations with more detailed search terms and sources
        self.subjects = {
            'mathematics': {
                'search_terms': [
                    'mathematics', 'maths', 'algebra', 'calculus', 'geometry',
                    'trigonometry', 'statistics', 'probability', 'arithmetic',
                    'grade 12 maths', 'mathematical literacy', 'functions', 'graphs'
                ],
                'sources': [
                    'https://www.education.gov.za/Curriculum/Mathematics/tabid/426/Default.aspx',
                    'https://www.education.gov.za/Curriculum/CurriculumAssessmentPolicyStatements/CAPSGradesR12/Mathematics/tabid/420/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/MathematicsP1/tabid/799/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/MathematicsP2/tabid/800/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/MathematicalLiteracyP1/tabid/801/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/MathematicalLiteracyP2/tabid/802/Default.aspx',
                    'https://wcedonline.westerncape.gov.za/curriculum/grade-12/mathematics',
                    'https://www.siyavula.com/read/maths',
                    'https://www.khanacademy.org/math',
                    'https://www.mindsetlearn.com/learn/mathematics/grade-12'
                ]
            },
            'physical_sciences': {
                'search_terms': [
                    'physical sciences', 'physics', 'chemistry', 'science grade 12',
                    'mechanics', 'electricity', 'magnetism', 'waves', 'optics',
                    'organic chemistry', 'inorganic chemistry', 'chemical reactions',
                    'periodic table', 'atoms', 'molecules', 'nuclear physics'
                ],
                'sources': [
                    'https://www.education.gov.za/Curriculum/PhysicalSciences/tabid/427/Default.aspx',
                    'https://www.education.gov.za/Curriculum/CurriculumAssessmentPolicyStatements/CAPSGradesR12/PhysicalSciences/tabid/421/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/PhysicalSciencesP1/tabid/803/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/PhysicalSciencesP2/tabid/804/Default.aspx',
                    'https://wcedonline.westerncape.gov.za/curriculum/grade-12/physical-sciences',
                    'https://www.siyavula.com/read/science',
                    'https://www.khanacademy.org/science',
                    'https://www.mindsetlearn.com/learn/physical-sciences/grade-12'
                ]
            },
            'accounting': {
                'search_terms': [
                    'accounting', 'financial accounting', 'accounting principles',
                    'grade 12 accounting', 'financial statements', 'balance sheet',
                    'income statement', 'cash flow', 'ledger', 'trial balance',
                    'GAAP', 'IFRS', 'bookkeeping', 'financial management'
                ],
                'sources': [
                    'https://www.education.gov.za/Curriculum/Accounting/tabid/421/Default.aspx',
                    'https://www.education.gov.za/Curriculum/CurriculumAssessmentPolicyStatements/CAPSGradesR12/Accounting/tabid/415/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/AccountingP1/tabid/785/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/AccountingP2/tabid/786/Default.aspx',
                    'https://wcedonline.westerncape.gov.za/curriculum/grade-12/accounting',
                    'https://www.siyavula.com/read/accounting',
                    'https://www.mindsetlearn.com/learn/accounting/grade-12'
                ]
            },
            'life_sciences': {
                'search_terms': [
                    'life sciences', 'biology', 'life science grade 12',
                    'human biology', 'genetics', 'evolution', 'ecology',
                    'cells', 'DNA', 'genetics', 'physiology', 'zoology',
                    'botany', 'microbiology', 'biochemistry'
                ],
                'sources': [
                    'https://www.education.gov.za/Curriculum/LifeSciences/tabid/424/Default.aspx',
                    'https://www.education.gov.za/Curriculum/CurriculumAssessmentPolicyStatements/CAPSGradesR12/LifeSciences/tabid/418/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/LifeSciencesP1/tabid/797/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/LifeSciencesP2/tabid/798/Default.aspx',
                    'https://wcedonline.westerncape.gov.za/curriculum/grade-12/life-sciences',
                    'https://www.siyavula.com/read/science/grade-10-lifesciences',
                    'https://www.khanacademy.org/science/biology',
                    'https://www.mindsetlearn.com/learn/life-sciences/grade-12'
                ]
            },
            'information_technology': {
                'search_terms': [
                    'information technology', 'computer science', 'IT grade 12',
                    'programming', 'networking', 'databases', 'web development',
                    'systems analysis', 'system design', 'computer hardware',
                    'software development', 'cybersecurity', 'data structures',
                    'algorithms', 'SQL', 'Python', 'Java', 'HTML', 'CSS', 'JavaScript'
                ],
                'sources': [
                    'https://www.education.gov.za/Curriculum/InformationTechnology/tabid/425/Default.aspx',
                    'https://www.education.gov.za/Curriculum/CurriculumAssessmentPolicyStatements/CAPSGradesR12/InformationTechnology/tabid/419/Default.aspx',
                    'https://www.education.gov.za/Curriculum/ExaminationPapers/InformationTechnology/tabid/805/Default.aspx',
                    'https://wcedonline.westerncape.gov.za/curriculum/grade-12/information-technology',
                    'https://www.khanacademy.org/computing',
                    'https://www.mindsetlearn.com/learn/information-technology/grade-12'
                ]
            }
        }
    
    def _rate_limit(self):
        """Enforce rate limiting between requests."""
        elapsed = time.time() - self.last_request_time
        if elapsed < self.request_delay:
            time.sleep(self.request_delay - elapsed)
        self.last_request_time = time.time()
    
    def fetch_page(self, url: str, is_pdf: bool = False) -> Optional[Union[str, bytes]]:
        """Fetch a web page or PDF with error handling and rate limiting."""
        if url in self.visited_urls:
            return None
            
        self._rate_limit()
        
        try:
            response = self.session.get(
                url,
                timeout=30,
                headers={
                    'Referer': 'https://www.education.gov.za/',
                    'Accept': 'application/pdf,text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8' if is_pdf else None
                },
                stream=is_pdf
            )
            
            # Handle redirects
            if response.history:
                logger.info(f"Redirected from {url} to {response.url}")
                url = response.url
                
            response.raise_for_status()
            self.visited_urls.add(url)
            
            if is_pdf:
                return response.content
            return response.text
            
        except requests.exceptions.RequestException as e:
            logger.error(f"Error fetching {url}: {str(e)}")
            if hasattr(e, 'response') and e.response is not None:
                logger.error(f"Status code: {e.response.status_code}")
            return None
    
    def extract_links(self, html: str, base_url: str) -> List[str]:
        """Extract all links from HTML content."""
        if not html:
            return []
            
        soup = BeautifulSoup(html, 'html.parser')
        links = []
        
        for a in soup.find_all('a', href=True):
            href = a['href'].strip()
            if not href or href.startswith('javascript:') or href.startswith('mailto:'):
                continue
                
            # Resolve relative URLs
            full_url = urljoin(base_url, href)
            
            # Filter out non-HTTP links and anchors
            if full_url.startswith('http') and '#' not in full_url:
                links.append(full_url)
                
        return links
    
    def extract_content(self, html: str, url: str) -> Optional[ScrapedContent]:
        """Extract main content from HTML."""
        if not html:
            return None
            
        # Handle PDF files
        if url.lower().endswith('.pdf'):
            return self._extract_pdf_content(html, url)
            
        soup = BeautifulSoup(html, 'html.parser')
        
        # Remove unwanted elements
        for element in soup(['script', 'style', 'nav', 'footer', 'header', 'iframe']):
            element.decompose()
        
        # Extract title
        title = soup.title.string if soup.title else urlparse(url).path.split('/')[-1]
        
        # Extract main content (heuristic based on common content containers)
        content_containers = [
            soup.find('main'),
            soup.find('article'),
            soup.find('div', class_=lambda x: x and ('content' in x or 'main' in x or 'post' in x)),
            soup.find('div', id= lambda x: x and ('content' in x or 'main' in x or 'post' in x)),
            soup.find('body')
        ]
        
        content = None
        for container in content_containers:
            if container:
                content = container.get_text('\n', strip=True)
                if len(content) > 100:  # Ensure we have substantial content
                    break
        
        if not content:
            return None
            
        # Determine subject from URL or content
        subject = self._guess_subject(url, content)
        
        # Clean up content
        content = self._clean_content(content)
        
        # Extract metadata
        metadata = {
            'source_url': url,
            'scraped_at': time.strftime('%Y-%m-%d %H:%M:%S'),
            'domain': urlparse(url).netloc,
            'path': urlparse(url).path
        }
        
        # Try to extract grade level from URL or content
        grade_level = self._extract_grade_level(url, content)
        
        # Extract topics from content
        topics = self._extract_topics(content, subject)
        
        return ScrapedContent(
            url=url,
            title=title.strip() if title else "Untitled",
            content=content,
            subject=subject,
            source=urlparse(url).netloc,
            content_type="application/pdf" if url.lower().endswith('.pdf') else "text/html",
            language="en",
            grade_level=grade_level,
            topics=topics,
            metadata=metadata
        )
    
    def _extract_pdf_content(self, pdf_content: bytes, url: str) -> Optional[str]:
        """Extract text content from PDF with improved error handling and formatting."""
        try:
            import PyPDF2
            from io import BytesIO
            
            text = ""
            pdf_file = BytesIO(pdf_content)
            
            try:
                # Try with PyPDF2 first
                reader = PyPDF2.PdfReader(pdf_file)
                for page in reader.pages:
                    page_text = page.extract_text()
                    if page_text:
                        text += page_text + "\n\n"
                
                # If no text was extracted, try with pdfminer.six as fallback
                if not text.strip():
                    try:
                        from pdfminer.high_level import extract_text as pdfminer_extract_text
                        text = pdfminer_extract_text(BytesIO(pdf_content))
                    except ImportError:
                        logger.warning("pdfminer.six not installed. Install with: pip install pdfminer.six")
            
            except Exception as e:
                logger.warning(f"PyPDF2 failed, trying fallback method: {str(e)}")
                try:
                    from pdfminer.high_level import extract_text as pdfminer_extract_text
                    text = pdfminer_extract_text(BytesIO(pdf_content))
                except ImportError:
                    logger.error("PDF extraction failed and pdfminer.six is not installed")
                    return None
            
            # Clean up the extracted text
            if text:
                # Remove excessive whitespace and normalize newlines
                text = ' '.join(text.split())
                text = re.sub(r'\s+', ' ', text).strip()
                
                # Remove common PDF artifacts
                text = re.sub(r'\s*\n\s*', '\n', text)  # Normalize line breaks
                text = re.sub(r'\s*\f\s*', '\n\n', text)  # Form feeds to paragraph breaks
                text = re.sub(r'\s*\u2028\s*', '\n', text)  # Line separator
                text = re.sub(r'\s*\u2029\s*', '\n\n', text)  # Paragraph separator
                
                # Remove page numbers and headers/footers
                text = re.sub(r'\n\s*\d+\s*\n', '\n', text)  # Page numbers on their own line
                text = re.sub(r'\b(?:page|p\.?)\s*\d+\b', '', text, flags=re.IGNORECASE)
                
                # Remove common PDF artifacts and watermarks
                artifacts = [
                    'This is a sample document', 'Confidential', 'Draft',
                    'DO NOT CIRCULATE', 'For Review Only', 'Unofficial Copy',
                    'Generated on', 'Printed:', r'Page \d+ of \d+',
                    '©', r'© \d+', 'All rights reserved',
                    r'http[s]?://\S+',  # URLs
                    r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'  # Emails
                ]
                
                for artifact in artifacts:
                    text = re.sub(artifact, '', text, flags=re.IGNORECASE)
                
                # Final cleanup
                text = re.sub(r'\n{3,}', '\n\n', text)  # Remove excessive newlines
                text = text.strip()
                
                return text if text else None
            
            return None
            
        except Exception as e:
            logger.error(f"Error extracting text from PDF {url}: {str(e)}")
            logger.exception("PDF extraction error:")
            return None
            
    def _clean_content(self, content: str) -> str:
        """Clean and normalize scraped content."""
        if not content:
            return ""
            
        # Remove extra whitespace and normalize newlines
        content = ' '.join(content.split())
        content = re.sub(r'\s+', ' ', content).strip()
        
        # Remove common navigation elements
        patterns = [
            r'Home\s*\|\s*About Us\s*\|.*?\|\s*Contact',
            r'Copyright.*?\d{4}',
            r'All rights reserved',
            r'Privacy Policy',
            r'Terms of Use',
            r'Sitemap',
            r'Back to top',
            r'\bMenu\b',
            r'\bSearch\b',
            r'\bLogin\b',
            r'\bSign (In|Up)\b',
            r'\bFollow us\b',
        ]
        
        for pattern in patterns:
            content = re.sub(pattern, '', content, flags=re.IGNORECASE)
            
        return content.strip()
        
    def _extract_grade_level(self, url: str, content: str) -> Optional[str]:
        """Extract grade level from URL or content."""
        # Check URL first
        grade_match = re.search(r'(grade|gr[. ]*|class[ .]*)([0-9]{1,2})', url, re.IGNORECASE)
        if grade_match:
            return f"Grade {grade_match.group(2)}"
            
        # Check content
        grade_match = re.search(r'\b(grade|gr[. ]*|class[ .]*)([0-9]{1,2})\b', content, re.IGNORECASE)
        if grade_match:
            return f"Grade {grade_match.group(2)}"
            
        return None
        
    def _extract_topics(self, content: str, subject: str) -> List[str]:
        """Extract relevant topics from content."""
        if not content:
            return []
            
        # Common educational topics by subject
        subject_topics = {
            'mathematics': [
                'algebra', 'geometry', 'calculus', 'trigonometry', 'statistics',
                'probability', 'arithmetic', 'fractions', 'equations', 'graphs'
            ],
            'physical_sciences': [
                'physics', 'chemistry', 'motion', 'energy', 'atoms',
                'periodic table', 'reactions', 'forces', 'electricity', 'magnetism'
            ],
            'accounting': [
                'financial statements', 'balance sheet', 'income statement',
                'ledger', 'trial balance', 'debits', 'credits', 'bookkeeping',
                'taxation', 'budgeting'
            ],
            'life_sciences': [
                'biology', 'cells', 'genetics', 'evolution', 'ecology',
                'human body', 'plants', 'animals', 'microorganisms', 'DNA'
            ],
            'information_technology': [
                'programming', 'networking', 'databases', 'web development',
                'cybersecurity', 'algorithms', 'data structures', 'AI', 'ML', 'coding'
            ]
        }
        
        # Find matching topics in content
        topics = []
        for topic in subject_topics.get(subject, []):
            if re.search(r'\b' + re.escape(topic) + r'\b', content, re.IGNORECASE):
                topics.append(topic)
                
        return topics
    
    def _guess_subject(self, url: str, content: str) -> str:
        """Guess the subject based on URL and content."""
        if not url or not content:
            return 'unknown'
            
        url_lower = url.lower()
        content_lower = content.lower()
        
        # First check URL patterns for direct matches
        for subject, data in self.subjects.items():
            # Check URL for subject indicators
            if any(term in url_lower for term in [subject] + data['search_terms']):
                return subject
        
        # Then check content if URL didn't match
        for subject, data in self.subjects.items():
            if any(term in content_lower for term in data['search_terms']):
                return subject
                
        # Try to guess from common patterns
        if 'math' in url_lower or 'math' in content_lower:
            return 'mathematics'
        elif 'physic' in url_lower or 'physic' in content_lower:
            return 'physical_sciences'
        elif 'account' in url_lower or 'account' in content_lower:
            return 'accounting'
        elif 'biology' in url_lower or 'biology' in content_lower or 'life science' in content_lower:
            return 'life_sciences'
        elif 'comput' in url_lower or 'program' in url_lower or 'it' in url_lower:
            return 'information_technology'
                
        return 'general'
    
    def save_content(self, content: ScrapedContent):
        """Save scraped content to a JSON file."""
        if not content:
            return
            
        # Create a safe filename
        safe_title = re.sub(r'[^\w\s-]', '', content.title).strip().lower()
        safe_title = re.sub(r'[-\s]+', '-', safe_title)[:100]  # Limit length
        
        # Create subject directory
        subject_dir = self.output_dir / content.subject
        subject_dir.mkdir(parents=True, exist_ok=True)
        
        # Save as JSON
        filepath = subject_dir / f"{safe_title}.json"
        
        try:
            with open(filepath, 'w', encoding='utf-8') as f:
                json.dump(content.to_dict(), f, ensure_ascii=False, indent=2)
            logger.info(f"Saved: {filepath}")
        except Exception as e:
            logger.error(f"Error saving {filepath}: {str(e)}")
    
    def scrape_url(self, url: str, depth: int = 2, max_pages: int = 20, subject: str = None) -> List[ScrapedContent]:
        """Scrape a URL and follow links up to a certain depth."""
        if depth < 0 or len(self.visited_urls) >= max_pages:
            return []
            
        logger.info(f"Scraping: {url} (depth: {depth})")
        
        # Check if this is a PDF or other downloadable file
        is_pdf = url.lower().endswith('.pdf')
        is_doc = any(url.lower().endswith(ext) for ext in ['.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'])
        
        # Fetch the page or file
        content = None
        if is_pdf:
            # Handle PDF files
            pdf_content = self.fetch_page(url, is_pdf=True)
            if pdf_content:
                content = self._extract_pdf_content(pdf_content, url)
                if content and subject:
                    content.subject = subject
        elif is_doc:
            # For now, skip other document types or implement specific handlers
            logger.info(f"Skipping document file: {url}")
            return []
        else:
            # Handle HTML content
            html = self.fetch_page(url)
            if html:
                content = self.extract_content(html, url)
                if content and subject:
                    content.subject = subject
        
        results = []
        
        # Process the extracted content
        if content and (isinstance(content, str) or (hasattr(content, 'content') and content.content.strip())):
            if not isinstance(content, ScrapedContent):
                # Create a ScrapedContent object for PDF content
                content = ScrapedContent(
                    url=url,
                    title=url.split('/')[-1].replace('-', ' ').title(),
                    content=content,
                    subject=subject or 'unknown',
                    source=urlparse(url).netloc,
                    content_type='application/pdf' if is_pdf else 'text/plain',
                    language='en',
                    grade_level=self._extract_grade_level(url, content),
                    topics=self._extract_topics(content, subject) if subject else [],
                    metadata={
                        'source_url': url,
                        'scraped_at': time.strftime('%Y-%m-%d %H:%M:%S'),
                        'domain': urlparse(url).netloc,
                        'path': urlparse(url).path,
                        'file_type': 'pdf' if is_pdf else 'document' if is_doc else 'html'
                    }
                )
            
            self.save_content(content)
            results.append(content)
        
        # If we have depth remaining and this is an HTML page, follow links
        if depth > 0 and not is_pdf and not is_doc and html:
            try:
                links = self.extract_links(html, url)
                relevant_links = []
                
                # Filter links based on relevance to the subject
                for link in links:
                    if len(self.visited_urls) >= max_pages:
                        break
                        
                    # Check if link is relevant to the subject
                    link_lower = link.lower()
                    subject_terms = self.subjects.get(subject, {}).get('search_terms', []) if subject else []
                    
                    # Check if link contains any subject terms or is from a trusted domain
                    is_relevant = (
                        any(term in link_lower for term in subject_terms + [subject] if subject) or
                        any(domain in link_lower for domain in [
                            'education.gov.za', 'wcedonline.westerncape.gov.za',
                            'khanacademy.org', 'siyavula.com', 'mindsetlearn.com'
                        ])
                    )
                    
                    if is_relevant:
                        relevant_links.append(link)
                
                # Process up to 5 relevant links
                for link in relevant_links[:5]:
                    results.extend(self.scrape_url(link, depth-1, max_pages, subject))
                    
            except Exception as e:
                logger.error(f"Error processing links from {url}: {str(e)}")
                logger.exception("Full traceback:")
                
        return results
        
        return results
    
    def scrape_subject(self, subject: str, max_pages: int = 20) -> List[ScrapedContent]:
        """Scrape content for a specific subject."""
        if subject not in self.subjects:
            logger.error(f"Unknown subject: {subject}")
            return []
            
        logger.info(f"Starting to scrape content for: {subject}")
        
        results = []
        sources = self.subjects[subject]['sources']
        
        for source in sources:
            if len(self.visited_urls) >= max_pages:
                break
                
            logger.info(f"Scraping from source: {source}")
            try:
                if 'khanacademy.org' in source:
                    # Deeper scraping for Khan Academy
                    results.extend(self.scrape_url(source, depth=2, max_pages=max_pages, subject=subject))
                else:
                    # Shallow scraping for other sources
                    results.extend(self.scrape_url(source, depth=1, max_pages=max_pages, subject=subject))
            except Exception as e:
                logger.error(f"Error scraping {source}: {str(e)}")
                continue  # Continue with next source on error
                
        # If no results from direct scraping, try a web search
        if not results and max_pages > 0:
            logger.info(f"No results from direct scraping, trying web search for {subject}...")
            search_query = f"site:education.gov.za {subject} grade 10 OR 11 OR 12 curriculum"
            search_results = self.web_search(search_query, max_results=min(5, max_pages))
            
            for url in search_results:
                if len(self.visited_urls) >= max_pages:
                    break
                try:
                    results.extend(self.scrape_url(url, depth=0, max_pages=max_pages, subject=subject))
                except Exception as e:
                    logger.error(f"Error scraping search result {url}: {str(e)}")
        
        return results
    
    def web_search(self, query: str, max_results: int = 5) -> List[str]:
        """Perform a web search to find relevant URLs."""
        try:
            from googlesearch import search
            
            logger.info(f"Searching web for: {query}")
            results = []
            
            for url in search(query, num=max_results, stop=max_results, pause=2):
                if url not in self.visited_urls:
                    results.append(url)
                    if len(results) >= max_results:
                        break
                        
            return results
            
        except ImportError:
            logger.warning("googlesearch-python not installed. Please install with: pip install google")
            return []
        except Exception as e:
            logger.error(f"Web search failed: {str(e)}")
            return []
    
    def run(self, max_pages_per_subject: int = 10):
        """Run the scraper for all subjects."""
        logger.info("Starting curriculum scraper...")
        
        # Create a directory for logs
        log_dir = self.output_dir.parent / 'logs'
        log_dir.mkdir(exist_ok=True)
        
        # Set up file logging
        logger.add(
            log_dir / 'scraper.log',
            rotation='10 MB',
            retention='7 days',
            level='INFO',
            format='{time:YYYY-MM-DD HH:mm:ss} | {level: <8} | {name}:{function}:{line} - {message}'
        )
        
        all_results = {}
        
        # Process each subject
        for subject in self.subjects:
            try:
                logger.info(f"\n{'='*50}")
                logger.info(f"Scraping: {subject.upper()}")
                logger.info(f"{'='*50}")
                
                # Reset visited URLs for each subject
                self.visited_urls = set()
                
                # Scrape the subject
                results = self.scrape_subject(subject, max_pages=max_pages_per_subject)
                all_results[subject] = len(results)
                
                logger.info(f"Scraped {len(results)} pages for {subject}")
                
                # Save progress after each subject
                with open(self.output_dir / 'scraping_progress.json', 'w') as f:
                    json.dump({
                        'subjects': all_results,
                        'last_updated': time.strftime('%Y-%m-%d %H:%M:%S')
                    }, f, indent=2)
                
                # Be nice to the servers
                time.sleep(5)
                
            except Exception as e:
                logger.error(f"Error processing {subject}: {str(e)}", exc_info=True)
                all_results[subject] = f"Error: {str(e)}"
                continue
        
        # Print and save final summary
        summary = "\nScraping complete! Summary:\n"
        for subject, count in all_results.items():
            summary += f"- {subject}: {count} pages\n"
            
        logger.info(summary)
        
        # Save final results
        with open(self.output_dir / 'scraping_summary.json', 'w') as f:
            json.dump({
                'subjects': all_results,
                'total_pages': sum(c for c in all_results.values() if isinstance(c, int)),
                'completed_at': time.strftime('%Y-%m-%d %H:%M:%S')
            }, f, indent=2)
        
        return all_results

if __name__ == "__main__":
    # Configure logging
    logger.remove()  # Remove default handler
    logger.add(
        sys.stderr,
        format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | <level>{level: <8}</level> | <cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> - <level>{message}</level>"
    )
    
    # Initialize and run the scraper
    try:
        scraper = CurriculumScraper(output_dir="data/scraped")
        results = scraper.run(max_pages_per_subject=10)  # Reduced for testing
        logger.info("\nScraping completed successfully!")
    except KeyboardInterrupt:
        logger.warning("Scraping interrupted by user")
    except Exception as e:
        logger.error(f"Error in scraper: {str(e)}", exc_info=True)
