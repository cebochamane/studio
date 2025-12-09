#!/usr/bin/env python3
# nsc_scraper.py
# One-file, pragmatic NSC data collector for the Top-5 subjects:
# Mathematics, Physical Sciences, Accounting, Life Sciences, Information Technology.
#
# What it does (free, no keys):
# 1) Finds direct DBE PDF links for papers/memos via DBE search and DuckDuckGo HTML.
# 2) Downloads PDFs, stores them under /corpus/<subject>/<year>/<paper>/... and extracts per-page text.
# 3) Scrapes Siyavula open textbooks (CC-BY) for the chosen subjects and saves clean chunks for retrieval.
# 4) Writes a compact manifest (JSONL) you can index with FAISS immediately.
#
# Dependencies:
#   pip install requests tqdm pymupdf pypdf beautifulsoup4 lxml
# Optional (for stubborn ASP.NET pages that bounce to login/home):
#   pip install playwright && playwright install chromium
#
# Example:
#   python nsc_scraper.py --out data/scraped_enhanced --subjects maths,physics,accounting,life,IT --years 2020-2024
#
# Folder layout:
#   <out>/
#     corpus/<subject>/<year>/<paper>/file.pdf
#     pages/<subject>/<year>/<paper>/<filehash>_pages/0001.txt
#     siyavula/<subject>/*.jsonl
#     index/chunks.jsonl    (combined text chunks w/ metadata)
#     logs/scrape.log

import os, re, sys, json, time, hashlib, argparse, random, pathlib, logging
from urllib.parse import urljoin, quote_plus
from dataclasses import dataclass, asdict
from typing import List, Dict, Tuple, Optional, Iterable

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler('scraper.log')
    ]
)
logger = logging.getLogger(__name__)

import requests
from bs4 import BeautifulSoup
from tqdm import tqdm

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None
    print("Warning: PyMuPDF not installed. Install with `pip install pymupdf` for per-page text extraction.", file=sys.stderr)

# -------------------- Config -------------------- #

DEFAULT_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-ZA,en;q=0.9",
    "Connection": "keep-alive",
    "Pragma": "no-cache",
    "Cache-Control": "no-cache",
}

LOGIN_PATTERNS = ("/login.aspx", "ReturnUrl=", "/user/login")
HOME_PATTERNS = ("Home.aspx", "/education")

PDF_HREF_RE = re.compile(r'["\']([^"\']+\.pdf)["\']', re.I)

# Subject mapping for Siyavula - using full subject names as per Siyavula's URL structure
SIYAVULA_SUBJECTS = {
    "mathematics": {
        "url_key": "mathematics",
        "grades": range(7, 13),  # Grades 7-12
        "name": "Mathematics"
    },
    "physical-sciences": {
        "url_key": "physical-sciences",
        "grades": [10, 11, 12],
        "name": "Physical Sciences"
    },
    "accounting": {
        "url_key": "accounting",
        "grades": [10, 11, 12],
        "name": "Accounting"
    },
    "life-sciences": {
        "url_key": "life-sciences",
        "grades": [10, 11, 12],
        "name": "Life Sciences"
    },
    "information-technology": {
        "url_key": "information-technology",
        "grades": [10, 11, 12],
        "name": "Information Technology"
    },
    "mathematical-literacy": {
        "url_key": "mathematical-literacy",
        "grades": [10, 11, 12],
        "name": "Mathematical Literacy"
    },
    "natural-sciences": {
        "url_key": "natural-sciences",
        "grades": [7, 8, 9],
        "name": "Natural Sciences"
    },
    "computer-applications-technology": {
        "url_key": "computer-applications-technology",
        "grades": [10, 11, 12],
        "name": "Computer Applications Technology"
    }
}

SUBJECT_ALIASES = {
    "mathematics": "mathematics",
    "maths": "mathematics",
    "physical_sciences": "physical-sciences",
    "physics": "physical-sciences",
    "accounting": "accounting",
    "life_sciences": "life-sciences",
    "life": "life-sciences",
    "information_technology": "information-technology",
    "it": "information-technology",
    "IT": "information-technology",
}

DBE_SUBJECT_TERMS = {
    "mathematics": ["Mathematics"],
    "physical-sciences": ["Physical Sciences", "Physics", "Chemistry"],
    "accounting": ["Accounting"],
    "life-sciences": ["Life Sciences", "Biology"],
    "information-technology": ["Information Technology"],
}

PAPER_HINTS = ["Paper 1", "Paper 2", "P1", "P2", "November", "June", "NSC", "Memo", "Marking"]

# -------------------- Utilities -------------------- #

class SmartSession(requests.Session):
    """Session that spots DBE login/home bounces and can be toggled to allow them."""
    def __init__(self):
        super().__init__()
        self.headers.update(DEFAULT_HEADERS)

    def get_html(self, url: str, ref: Optional[str] = None, allow_bounce: bool = False, timeout: int = 30) -> Tuple[str, str]:
        if ref:
            self.headers["Referer"] = ref
        r = self.get(url, timeout=timeout)
        final_url = r.url
        low = final_url.lower()
        if not allow_bounce:
            if any(p in low for p in LOGIN_PATTERNS):
                raise RuntimeError(f"Auth/login bounce detected -> {final_url}")
            if any(p in low for p in HOME_PATTERNS):
                raise RuntimeError(f"Generic home bounce -> {final_url}")
        return final_url, r.text


def ensure_dir(p: str | pathlib.Path) -> pathlib.Path:
    path = pathlib.Path(p)
    path.mkdir(parents=True, exist_ok=True)
    return path


def hash_name(s: str) -> str:
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def clean_join(base: str, href: str) -> str:
    try:
        return href if href.startswith("http") else urljoin(base, href)
    except Exception:
        return href


# -------------------- DBE PDF Discovery -------------------- #

def search_dbe_pdfs(sess: SmartSession, subject_terms: List[str], years: List[int]) -> List[str]:
    """Find direct PDF links from DBE using multiple search strategies."""
    found: List[str] = []
    base_url = "https://www.education.gov.za/"
    
    # Add common DBE subject variations
    subject_variations = {
        'mathematics': ['mathematics', 'math', 'maths'],
        'physical-sciences': ['physical sciences', 'physics', 'chemistry'],
        'accounting': ['accounting', 'accountancy'],
        'life-sciences': ['life sciences', 'biology', 'life orientation'],
        'information-technology': ['information technology', 'computer applications technology', 'CAT']
    }
    search_terms = [
        ("NSC", "Exam", "Paper"),
        ("NSC", "Exam", "Memo"),
        ("NSC", "Examination", "Question"),
        ("NSC", "Examination", "Memorandum"),
        ("NSC", "Past", "Paper"),
        ("NSC", "Past", "Exam")
    ]

    # 1) Direct DBE search with different term combinations
    for term in subject_terms:
        for year in years:
            # Try different search term combinations
            for search_tuple in search_terms:
                search = f"{term} {' '.join(search_tuple)} {year}"
                q = f"{base_url}SearchDBE.aspx?q={quote_plus(search)}"
                try:
                    final, html = sess.get_html(q, ref=base_url, allow_bounce=True)
                    # Look for PDF links in the search results
                    soup = BeautifulSoup(html, 'lxml')
                    for link in soup.find_all('a', href=PDF_HREF_RE):
                        href = link.get('href', '')
                        if href.lower().endswith('.pdf'):
                            url = clean_join(base_url, href)
                            if url not in found:
                                found.append(url)
                except Exception as e:
                    logger.debug(f"DBE search failed for {search}: {str(e)}")

    # 2) Direct PDF directory traversal (common DBE paths)
    common_paths = [
        f"Examinations/Exampapers/{year}/" for year in years
    ]
    
    for path in common_paths:
        try:
            url = urljoin(base_url, path)
            _, html = sess.get_html(url, allow_bounce=True)
            soup = BeautifulSoup(html, 'lxml')
            for link in soup.find_all('a', href=PDF_HREF_RE):
                href = link.get('href', '')
                if any(term.lower() in href.lower() for term in subject_terms):
                    pdf_url = clean_join(url, href)
                    if pdf_url not in found:
                        found.append(pdf_url)
        except Exception as e:
            logger.debug(f"Directory scan failed for {path}: {str(e)}")

    # 3) Try direct DBE examination papers directory
    exam_paper_paths = [
        "/Examinations/NationalSeniorCertificateExaminations/PastExamPapers.aspx",
        "/Curriculum/NationalSeniorCertificate/Examinations/PreviousExamPapers.aspx",
        "/Curriculum/NationalSeniorCertificate/Examinations/PreviousExamPapers/"
    ]
    
    for path in exam_paper_paths:
        try:
            url = urljoin(base_url, path)
            logger.info(f"Trying DBE exam papers directory: {url}")
            _, html = sess.get_html(url, allow_bounce=True)
            soup = BeautifulSoup(html, 'lxml')
            
            # Look for links that might contain past papers
            for link in soup.find_all('a', href=True):
                href = link.get('href', '').lower()
                if any(term in href for term in ['paper', 'exam', 'nsc', 'past']) and 'pdf' in href:
                    full_url = clean_join(base_url, href)
                    if full_url not in found:
                        found.append(full_url)
                        logger.info(f"Found potential exam paper: {full_url}")
        except Exception as e:
            logger.warning(f"Error accessing DBE exam papers at {path}: {str(e)}")
    
    # 4) DuckDuckGo as fallback (only if not in offline mode)
    if not found and not os.environ.get('OFFLINE_MODE'):
        try:
            import duckduckgo_search
            from duckduckgo_search import DDGS
            
            logger.info("Using DuckDuckGo search API for additional resources")
            ddgs = DDGS()
            
            for term in subject_terms:
                # Get variations for the subject
                variations = subject_variations.get(term, [term])
                
                for variation in variations:
                    for year in years:
                        queries = [
                            f'site:education.gov.za filetype:pdf "{variation}" "NSC" "{year}" (Paper OR Memo OR Marking)',
                            f'site:education.gov.za filetype:pdf "{variation}" "National Senior Certificate"',
                            f'site:education.gov.za "{variation} {year}" examination (question OR paper OR memo)'
                        ]
                        
                        for query in queries:
                            try:
                                results = ddgs.text(query, max_results=5)
                                for r in results:
                                    if r.get('href', '').lower().endswith('.pdf') and r['href'] not in found:
                                        found.append(r['href'])
                                        logger.info(f"Found via DDG: {r['href']}")
                            except Exception as e:
                                logger.warning(f"DuckDuckGo search failed for '{query}': {str(e)}")
                                continue
        except ImportError:
            logger.warning("DuckDuckGo search API not available. Install with: pip install duckduckgo-search")
        except Exception as e:
            logger.error(f"Error in DuckDuckGo search: {str(e)}")

    # Filter by year hint (if appear in URL) and useful tokens
    urls = []
    for u in dict.fromkeys(found):
        low = u.lower()
        if not low.endswith(".pdf"):
            continue
        if not any(h in low for h in ["paper", "memo", "mark", "examin", "nsc", "nov", "jun"]):
            continue
        if years:
            if not any(str(y) in low for y in years):
                # Keep if ambiguous year (file path may not include year) – we'll still download.
                pass
        urls.append(u)
    return urls


# -------------------- PDF Download + Page Text -------------------- #

def download_pdf(url: str, dst_pdf: pathlib.Path) -> bool:
    """Download a PDF file with retries and better error handling."""
    max_retries = 3
    timeout = 30
    
    for attempt in range(max_retries):
        try:
            # Try with session first
            session = requests.Session()
            session.headers.update(DEFAULT_HEADERS)
            
            # Add a referrer to avoid 403 errors
            headers = DEFAULT_HEADERS.copy()
            if 'education.gov.za' in url:
                headers['Referer'] = 'https://www.education.gov.za/'
            
            r = session.get(url, headers=headers, timeout=timeout, stream=True)
            r.raise_for_status()
            
            # Check if it's actually a PDF
            content_type = r.headers.get('content-type', '').lower()
            if 'pdf' not in content_type and not url.lower().endswith('.pdf'):
                logger.warning(f"URL {url} doesn't appear to be a PDF (Content-Type: {content_type})")
                return False
            
            # Save the file
            with open(dst_pdf, 'wb') as f:
                for chunk in r.iter_content(chunk_size=8192):
                    if chunk:  # filter out keep-alive new chunks
                        f.write(chunk)
            
            # Verify the file is not empty and is a valid PDF
            if dst_pdf.stat().st_size < 100:  # PDFs should be at least 100 bytes
                logger.warning(f"Downloaded file is too small: {dst_pdf}")
                return False
                
            # Quick check if it's a valid PDF
            with open(dst_pdf, 'rb') as f:
                header = f.read(4)
                if header != b'%PDF':
                    logger.warning(f"Downloaded file is not a valid PDF: {dst_pdf}")
                    return False
                    
            return True
            
        except requests.exceptions.RequestException as e:
            logger.warning(f"Attempt {attempt + 1} failed for {url}: {str(e)}")
            if attempt == max_retries - 1:  # Last attempt
                return False
            time.sleep(1)  # Wait before retrying


def extract_pages(pdf_path: pathlib.Path, out_dir: pathlib.Path) -> List[pathlib.Path]:
    pages = []
    if fitz is None:
        return pages
    try:
        doc = fitz.open(pdf_path)
        for i, page in enumerate(doc, start=1):
            txt = page.get_text("text")
            p = out_dir / f"{i:04d}.txt"
            p.write_text(txt, encoding="utf-8")
            pages.append(p)
    except Exception:
        pass
    return pages


# -------------------- Siyavula Scraper (in-path only) -------------------- #

def crawl_siyavula(subject_key: str, out_dir: pathlib.Path, max_pages: int = 500) -> List[Dict]:
    """Crawl Siyavula grade pages for a subject (EN-ZA) using their API. Save text chunks by grade and section.
    
    Args:
        subject_key: The subject key from SIYAVULA_SUBJECTS (e.g., 'mathematics', 'physical-sciences')
        out_dir: Base directory to save scraped content
        max_pages: Maximum number of pages to scrape (not used in this implementation)
    """
    # Get subject configuration
    subject_config = SIYAVULA_SUBJECTS.get(subject_key)
    if not subject_config:
        logger.warning(f"No configuration found for subject: {subject_key}")
        return []
    
    # Create output directory for this subject
    subject_out_dir = out_dir / subject_config['url_key']
    os.makedirs(subject_out_dir, exist_ok=True)
    
    # Initialize session with browser-like headers
    session = SmartSession()
    session.headers.update({
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.siyavula.com/',
        'DNT': '1',
        'Connection': 'keep-alive'
    })
    
    all_chunks = []
    
    # Siyavula API endpoint for content
    base_api_url = "https://api.siyavula.com/reader/v1/books"
    
    # Try to get available books from the API
    try:
        logger.info(f"Fetching available books for {subject_config['name']}...")
        
        # Try to get the list of available books
        response = session.get(f"{base_api_url}/list", timeout=15)
        response.raise_for_status()
        
        books_data = response.json()
        
        # Filter books for the current subject and South Africa (za)
        subject_books = []
        for book in books_data.get('books', []):
            if (subject_config['url_key'] in book.get('title', '').lower() or 
                subject_config['name'].lower() in book.get('title', '').lower()):
                if 'za' in book.get('country_codes', []):
                    subject_books.append(book)
        
        if not subject_books:
            logger.warning(f"No books found for subject: {subject_config['name']}")
            return []
            
        logger.info(f"Found {len(subject_books)} books for {subject_config['name']}")
        
        # Process each book
        for book in subject_books:
            try:
                book_id = book.get('id')
                book_title = book.get('title', 'Untitled')
                logger.info(f"Processing book: {book_title}")
                
                # Get book content
                book_url = f"{base_api_url}/{book_id}"
                response = session.get(book_url, timeout=15)
                response.raise_for_status()
                
                book_data = response.json()
                
                # Extract grade from book title or metadata
                grade = ""
                for g in range(7, 13):
                    if f"grade {g}" in book_title.lower() or f"grade-{g}" in book_title.lower():
                        grade = f"grade-{g}"
                        break
                
                # Extract chapters/sections
                chapters = book_data.get('chapters', [])
                
                for chapter in chapters:
                    chapter_title = chapter.get('title', 'Untitled Chapter')
                    chapter_id = chapter.get('id')
                    
                    # Get chapter content
                    chapter_url = f"{base_api_url}/{book_id}/chapters/{chapter_id}"
                    response = session.get(chapter_url, timeout=15)
                    response.raise_for_status()
                    
                    chapter_data = response.json()
                    
                    # Extract text content
                    text_parts = [f"# {chapter_title}"]
                    
                    # Process sections in the chapter
                    for section in chapter_data.get('sections', []):
                        section_title = section.get('title', 'Untitled Section')
                        content = section.get('content', '')
                        
                        if content:
                            text_parts.append(f"## {section_title}\n{content}")
                    
                    # Combine all text
                    text = '\n\n'.join(text_parts)
                    
                    if not text.strip():
                        logger.warning(f"No content found in chapter: {chapter_title}")
                        continue
                    
                    # Create chunk
                    chunk = {
                        'text': text,
                        'url': f"https://www.siyavula.com/read/za/{subject_config['url_key']}/{grade}/chapters/{chapter_id}",
                        'source': 'siyavula',
                        'subject': subject_key,
                        'subject_name': subject_config['name'],
                        'grade': grade,
                        'section': chapter_title,
                        'title': f"{book_title} - {chapter_title}",
                        'timestamp': datetime.datetime.utcnow().isoformat()
                    }
                    all_chunks.append(chunk)
                    
                    # Be nice to the server
                    time.sleep(0.5)
                
                logger.info(f"Processed book: {book_title} with {len(chapters)} chapters")
                
            except Exception as e:
                logger.error(f"Error processing book {book.get('title', 'Unknown')}: {str(e)}")
                continue
                
    except Exception as e:
        logger.error(f"Error fetching books from Siyavula API: {str(e)}")
        return []
    
    # Save the chunks by grade
    if all_chunks:
        # Group chunks by grade
        chunks_by_grade = {}
        for chunk in all_chunks:
            grade = chunk.get('grade', 'unknown')
            if grade not in chunks_by_grade:
                chunks_by_grade[grade] = []
            chunks_by_grade[grade].append(chunk)
        
        # Save each grade's chunks
        for grade, grade_chunks in chunks_by_grade.items():
            if not grade_chunks:
                continue
                
            grade_dir = subject_out_dir / grade
            os.makedirs(grade_dir, exist_ok=True)
            
            # Save as JSONL
            output_file = grade_dir / 'full_content.jsonl'
            with open(output_file, 'w', encoding='utf-8') as f:
                for chunk in grade_chunks:
                    f.write(json.dumps(chunk, ensure_ascii=False) + '\n')
            
            logger.info(f"Saved {len(grade_chunks)} chunks for {subject_key} {grade} to {output_file}")
            
            # Also save individual section files for easier inspection
            for i, chunk in enumerate(grade_chunks):
                section_file = grade_dir / f"section_{i+1:03d}.json"
                with open(section_file, 'w', encoding='utf-8') as f:
                    json.dump(chunk, f, indent=2, ensure_ascii=False)
    else:
        logger.warning(f"No content found for subject: {subject_key}")
    
    return all_chunks


# -------------------- Chunk Writer (combined) -------------------- #

@dataclass
class Chunk:
    text: str
    meta: Dict

def write_chunks_jsonl(chunks: Iterable[Chunk], out_file: pathlib.Path):
    ensure_dir(out_file.parent)
    with out_file.open("w", encoding="utf-8") as f:
        for ch in chunks:
            f.write(json.dumps({"text": ch.text, "meta": ch.meta}, ensure_ascii=False) + "\n")


# -------------------- Main Orchestration -------------------- #

def subject_slug(s: str) -> str:
    s = s.strip().lower()
    return SUBJECT_ALIASES.get(s, s.replace(" ", "_"))

def guess_subject_from_url(url: str) -> str:
    low = url.lower()
    if "mathemat" in low: return "mathematics"
    if "physical" in low or "physics" in low or "sciences" in low: return "physical-sciences"
    if "account" in low: return "accounting"
    if "life-sciences" in low or "lifesciences" in low or "biology" in low: return "life-sciences"
    if "information technology" in low or "informationtechnology" in low or "it/" in low: return "information-technology"
    return "unknown"

def main():
    ap = argparse.ArgumentParser(description="NSC (CAPS) curriculum scraper for top 5 subjects.")
    ap.add_argument("--out", default="data/scraped_enhanced", help="Output directory")
    ap.add_argument("--subjects", default="mathematics,physical-sciences,accounting,life-sciences,information-technology",
                    help="Comma-separated: mathematics,physical-sciences,accounting,life-sciences,information-technology")
    ap.add_argument("--years", default="2022-2024", help="Either 'YYYY-YYYY' or '2020,2021,2024'")
    ap.add_argument("--limit", type=int, default=200, help="Max PDFs to download overall")
    ap.add_argument("--siyavula", action="store_true", help="Also scrape Siyavula open textbooks")
    ap.add_argument("--offline", action="store_true", help="Run in offline mode (skip web searches)")
    ap.add_argument("--debug", action="store_true", help="Enable debug logging")
    args = ap.parse_args()
    
    # Set log level
    log_level = logging.DEBUG if args.debug else logging.INFO
    logging.getLogger().setLevel(log_level)
    
    # Set offline mode if requested
    if args.offline:
        os.environ['OFFLINE_MODE'] = '1'
        logger.info("Running in offline mode - web searches will be skipped")

    out_root = ensure_dir(args.out)
    log_dir = ensure_dir(out_root / "logs")
    
    # Add file handler for logging
    file_handler = logging.FileHandler(log_dir / "scrape.log")
    file_handler.setLevel(log_level)
    formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
    file_handler.setFormatter(formatter)
    logging.getLogger().addHandler(file_handler)
    
    logger.info(f"Starting scraper at {time.ctime()}")

    # parse years
    years_list: List[int] = []
    if "-" in args.years:
        a, b = args.years.split("-", 1)
        years_list = list(range(int(a), int(b) + 1))
    else:
        years_list = [int(x) for x in args.years.split(",") if x.strip().isdigit()]

    subjects = [subject_slug(s) for s in args.subjects.split(",") if s.strip()]
    sess = SmartSession()

    # Create DBE papers directory structure
    dbe_dir = ensure_dir(out_root / "dbe_papers")
    
    # 1) Find DBE PDFs per subject
    all_pdf_urls: Dict[str, List[Dict]] = {}
    for s in subjects:
        # Create subject directory
        subject_dir = ensure_dir(dbe_dir / s)
        
        # Create year directories
        for year in years_list:
            ensure_dir(subject_dir / str(year))
        
        # Search for PDFs
        terms = DBE_SUBJECT_TERMS.get(s, [s])
        urls = search_dbe_pdfs(sess, terms, years_list)
        
        # Process URLs and organize by year
        organized_urls = []
        for url in dict.fromkeys(urls):  # de-duplicate
            # Try to extract year from URL
            year_found = None
            for year in years_list:
                if str(year) in url:
                    year_found = str(year)
                    break
            
            # If no year found, use 'unknown'
            if not year_found:
                year_found = 'unknown'
                ensure_dir(subject_dir / 'unknown')
            
            # Add to organized list
            organized_urls.append({
                'url': url,
                'year': year_found,
                'filename': url.split('/')[-1].split('?')[0],  # Get filename from URL
                'downloaded': False
            })
        
        # Save URLs to a manifest file
        manifest_file = subject_dir / 'manifest.json'
        with manifest_file.open('w', encoding='utf-8') as f:
            json.dump({
                'subject': s,
                'last_updated': time.strftime('%Y-%m-%d %H:%M:%S'),
                'files': organized_urls
            }, f, indent=2)
        
        all_pdf_urls[s] = organized_urls
        print(f"[DBE] {s}: found {len(organized_urls)} candidate PDFs")
        print(f"      Manifest saved to: {manifest_file}")
        print(f"      Download directory: {subject_dir}")

    # 2) Prepare for PDF downloads (manual or automatic)
    chunks: List[Chunk] = []
    
    # Create a README file with instructions for manual downloads
    readme_path = dbe_dir / "README.md"
    with open(readme_path, 'w', encoding='utf-8') as f:
        f.write("# DBE Past Papers - Download Instructions\n\n")
        f.write("This directory contains manifests of DBE past papers for various subjects.\n\n")
        f.write("## How to download papers manually\n")
        f.write("1. For each subject, open the `manifest.json` file in the subject's directory\n")
        f.write("2. The manifest contains direct download links to past papers\n")
        f.write("3. Download the PDFs and place them in the appropriate year directory\n")
        f.write("4. The expected directory structure is: `subject/year/filename.pdf`\n\n")
        f.write("## Subject Directories\n")
        for subject in subjects:
            f.write(f"- `{subject}/` - {subject.capitalize()} papers\n")
    
    print(f"\n{'='*80}\n")
    print("DBE Papers Download Instructions:")
    print(f"1. Review the manifest files in: {dbe_dir}")
    print(f"2. Follow the instructions in: {readme_path}")
    print("3. After downloading, run the scraper again to process the downloaded papers")
    print(f"{'='*80}\n")

    # 3) (Optional) Siyavula scrape to enrich explanations
    if args.siyavula:
        for s in subjects:
            if s not in SIYAVULA_SUBJECTS:
                continue
            sub_dir = ensure_dir(out_root / "siyavula" / s)
            siy_chunks = crawl_siyavula(s, sub_dir, max_pages=60)
            for rec in siy_chunks:
                text = rec["text"]
                meta = {"subject": s, "provider": "siyavula", "url": rec["source"]}
                # shorter chunks (RAG-friendly)
                chunks.append(Chunk(text=text[:4000], meta=meta))

    # 4) Save combined chunks
    index_dir = ensure_dir(out_root / "index")
    with (index_dir / "chunks.jsonl").open("w", encoding="utf-8") as f:
        for c in chunks:
            f.write(json.dumps({"text": c.text, "meta": c.meta}, ensure_ascii=False) + "\n")

    # 5) Print summary
    summary = {
        "subjects": subjects,
        "years": years_list,
        "pdfs_downloaded_or_seen": 0,  # Will be updated when implementing DBE downloads
        "total_chunks": len(chunks),
        "out_root": str(out_root),
        "dbe_papers_dir": str(dbe_dir.relative_to(out_root)),
        "siyavula_dir": "siyavula" if args.siyavula else "not_scraped"
    }
    print(json.dumps(summary, indent=2))
    (out_root / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
