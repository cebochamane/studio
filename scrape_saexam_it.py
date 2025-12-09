"""
SA Exam Papers Scraper for Grade 12 Information Technology

This script scrapes past exam papers from saexampapers.co.za for Grade 12 IT.
It downloads the files and creates a metadata CSV with details about each paper.
"""

import re
import csv
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup
from tqdm import tqdm

# Configure logging
import logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Constants
BASE_URL = "https://www.saexampapers.co.za/grade-12-information-technology/"
OUTPUT_DIR = Path("training/saexampapers_grade12_it")
SESSION = requests.Session()
SESSION.headers.update({
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) "
                  "Chrome/120.0.0.0 Safari/537.36"
})

# File extensions to look for
FILE_EXTENSIONS = (".pdf", ".zip", ".rar", ".7z", ".doc", ".docx")

def fetch_page(url: str) -> str:
    """Fetch the HTML content of a URL with error handling."""
    try:
        response = SESSION.get(url, timeout=30)
        response.raise_for_status()
        return response.text
    except requests.RequestException as e:
        logger.error(f"Error fetching {url}: {e}")
        return ""

def is_download_link(href: str) -> bool:
    """Check if a URL points to a downloadable file."""
    if not href:
        return False
    
    href = href.lower()
    
    # Check for direct file extensions
    if href.endswith(FILE_EXTENSIONS):
        return True
        
    # Check for common patterns in download links
    if "/wp-content/" in href and any(k in href for k in ("it", "information", "data")):
        return True
        
    return False

def parse_metadata(text: str) -> dict:
    """Extract metadata from the link text."""
    meta = {
        "year": None,
        "session": None,
        "paper": None,      # P1, P2, etc.
        "type": None,       # QP, MEMO, DATA
        "language": None,   # Eng, Afr
        "province": None,   # EC, WC, etc.
        "raw_text": text.strip()
    }
    
    t = text.upper()
    
    # Extract year (4-digit number)
    year_match = re.search(r'(20\d{2})', t)
    if year_match:
        meta["year"] = year_match.group(1)
    
    # Extract session
    if "SEPTEMBER" in t or "SEPT" in t:
        meta["session"] = "September"
    elif "MAY-JUNE" in t or "MAY - JUNE" in t or "JUNE" in t:
        meta["session"] = "May-June"
    elif "NOVEMBER" in t or "NOV" in t:
        meta["session"] = "November"
    elif "FEB-MARCH" in t or "FEB - MARCH" in t or "MARCH" in t:
        meta["session"] = "Feb-March"
    
    # Extract paper number (P1, P2, etc.)
    paper_match = re.search(r'\bP\s*([12])\b', t)
    if paper_match:
        meta["paper"] = f"P{paper_match.group(1)}"
    
    # Extract type (QP, MEMO, DATA)
    if "MEMO" in t or "MG" in t:
        meta["type"] = "MEMO"
    elif "QP" in t or "QUESTION PAPER" in t or "PAPER" in t:
        meta["type"] = "QP"
    elif "DATA" in t or "LEARNER FILE" in t or "FILES" in t:
        meta["type"] = "DATA"
    
    # Extract language
    if "ENG" in t or "ENGLISH" in t:
        meta["language"] = "Eng"
    elif "AFR" in t or "AFRIKAANS" in t:
        meta["language"] = "Afr"
    
    # Extract province
    provinces = {
        "EASTERN CAPE": "EC",
        "WESTERN CAPE": "WC",
        "KWA-ZULU NATAL": "KZN",
        "KWAZULU NATAL": "KZN",
        "GAUTENG": "GP",
        "MPUMALANGA": "MP",
        "NORTH WEST": "NW",
        "FREE STATE": "FS",
        "NORTHERN CAPE": "NC",
        "LIMPOPO": "LP",
    }
    
    for full_name, code in provinces.items():
        if full_name in t or f"({code})" in t:
            meta["province"] = code
            break
    
    return meta

def safe_filename(meta: dict, url: str) -> str:
    """Generate a safe filename from metadata."""
    # Get file extension from URL or default to .pdf
    ext = ".pdf"
    for e in FILE_EXTENSIONS:
        if url.lower().endswith(e):
            ext = e
            break
    
    # Build filename parts
    parts = []
    if meta.get("year"):
        parts.append(meta["year"])
    if meta.get("session"):
        parts.append(meta["session"].replace(" ", ""))
    if meta.get("paper"):
        parts.append(meta["paper"])
    if meta.get("type"):
        parts.append(meta["type"])
    if meta.get("language"):
        parts.append(meta["language"])
    if meta.get("province"):
        parts.append(meta["province"])
    
    # Fallback if no metadata
    if not parts:
        base = re.sub(r'[^A-Za-z0-9]+', '_', meta.get("raw_text", "")[:80]).strip('_')
    else:
        base = "_".join(parts)
    
    # Final fallback
    if not base:
        base = url.split("/")[-1].split("?")[0] or "file"
    
    return f"{base}{ext}"

def download_file(url: str, output_path: Path) -> bool:
    """Download a file from URL to the specified path."""
    try:
        # Skip if file already exists
        if output_path.exists():
            logger.info(f"Skipping existing file: {output_path.name}")
            return True
            
        # Create parent directories if they don't exist
        output_path.parent.mkdir(parents=True, exist_ok=True)
        
        # Download the file
        logger.info(f"Downloading {url} to {output_path}")
        with SESSION.get(url, stream=True, timeout=60) as response:
            response.raise_for_status()
            
            # Get total file size for progress bar
            total_size = int(response.headers.get('content-length', 0))
            
            # Download with progress bar
            with open(output_path, 'wb') as f, tqdm(
                desc=output_path.name,
                total=total_size,
                unit='B',
                unit_scale=True,
                unit_divisor=1024,
            ) as pbar:
                for chunk in response.iter_content(chunk_size=8192):
                    if chunk:
                        f.write(chunk)
                        pbar.update(len(chunk))
            
            return True
            
    except Exception as e:
        logger.error(f"Error downloading {url}: {e}")
        # Clean up partially downloaded file
        if output_path.exists():
            output_path.unlink()
        return False

def main():
    """Main function to run the scraper."""
    # Create output directory
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    
    # Fetch the main page
    logger.info(f"Fetching page: {BASE_URL}")
    html = fetch_page(BASE_URL)
    if not html:
        logger.error("Failed to fetch the page. Exiting.")
        return
    
    # Parse the HTML
    soup = BeautifulSoup(html, 'html.parser')
    
    # Find all download links
    links = []
    for a in soup.find_all('a', href=True):
        href = a['href']
        if not is_download_link(href):
            continue
            
        # Convert relative URLs to absolute
        full_url = urljoin(BASE_URL, href)
        link_text = a.get_text(strip=True) or full_url
        links.append((link_text, full_url))
    
    # Remove duplicate URLs while preserving order
    seen = set()
    unique_links = []
    for text, url in links:
        if url not in seen:
            seen.add(url)
            unique_links.append((text, url))
    
    logger.info(f"Found {len(unique_links)} unique download links")
    
    # Prepare CSV file for metadata
    csv_path = OUTPUT_DIR / "metadata_grade12_it.csv"
    fieldnames = [
        "filename", "url", "year", "session", 
        "paper", "type", "language", "province", "raw_text"
    ]
    
    with open(csv_path, 'w', newline='', encoding='utf-8') as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        
        # Process each download link
        for text, url in tqdm(unique_links, desc="Processing files"):
            try:
                # Parse metadata from link text
                meta = parse_metadata(text)
                
                # Generate a safe filename
                filename = safe_filename(meta, url)
                output_path = OUTPUT_DIR / filename
                
                # Download the file
                if download_file(url, output_path):
                    # Write metadata to CSV
                    row = {
                        "filename": filename,
                        "url": url,
                        "year": meta.get("year"),
                        "session": meta.get("session"),
                        "paper": meta.get("paper"),
                        "type": meta.get("type"),
                        "language": meta.get("language"),
                        "province": meta.get("province"),
                        "raw_text": meta.get("raw_text"),
                    }
                    writer.writerow(row)
                    csvfile.flush()  # Ensure data is written after each row
                    
                    # Be nice to the server
                    time.sleep(1)
                    
            except Exception as e:
                logger.error(f"Error processing {url}: {e}")
    
    logger.info(f"Scraping completed. Files saved to: {OUTPUT_DIR}")
    logger.info(f"Metadata saved to: {csv_path}")

if __name__ == "__main__":
    main()
