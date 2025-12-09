"""
Scraper for South African Educational Materials

1. DBE (Department of Basic Education) Past Papers
   - NSC (National Senior Certificate) exam papers
   - Freely available from education.gov.za
   
2. NBT (National Benchmark Test) Exemplar Materials
   - Sample questions from nbt.ac.za
   - Only exemplar papers (no actual past papers released)

Legal: All materials scraped are publicly available and free.
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

import requests
from bs4 import BeautifulSoup
import os
import json
from pathlib import Path
from typing import List, Dict
import time
from urllib.parse import urljoin, urlparse


class DBEPaperScraper:
    """
    Scrape DBE/NSC past papers from education.gov.za
    
    Papers are freely available and can be legally downloaded.
    """
    
    def __init__(self, output_dir: str = "dbe_papers"):
        self.base_url = "https://www.education.gov.za"
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(exist_ok=True)
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }
    
    def get_past_papers_page(self) -> str:
        """Get the main past papers page."""
        urls_to_try = [
            "https://www.education.gov.za/Curriculum/NationalSeniorCertificate(NSC)Examinations/NSCPastExaminationpapers.aspx",
            "https://www.education.gov.za/Curriculum/NationalSeniorCertificate(NSC)Examinations.aspx",
            "https://www.education.gov.za/Home/DownloadCenter.aspx"
        ]
        
        for url in urls_to_try:
            try:
                print(f"Trying: {url}")
                response = requests.get(url, headers=self.headers, timeout=10)
                if response.status_code == 200:
                    print(f"Success! Found papers at: {url}")
                    return response.text
            except Exception as e:
                print(f"Failed: {e}")
                continue
        
        return ""
    
    def find_paper_links(self, html: str) -> List[Dict]:
        """Extract PDF links from the page."""
        soup = BeautifulSoup(html, 'html.parser')
        papers = []
        
        # Find all PDF links
        for link in soup.find_all('a', href=True):
            href = link['href']
            if '.pdf' in href.lower():
                # Extract metadata from link text and URL
                text = link.get_text(strip=True)
                
                paper_info = {
                    'url': urljoin(self.base_url, href),
                    'title': text,
                    'filename': os.path.basename(urlparse(href).path)
                }
                
                # Try to extract year, subject, paper number
                if any(year in text for year in ['2023', '2022', '2021', '2020', '2019']):
                    papers.append(paper_info)
        
        return papers
    
    def download_paper(self, paper: Dict) -> bool:
        """Download a single paper."""
        try:
            print(f"Downloading: {paper['title']}")
            
            response = requests.get(paper['url'], headers=self.headers, timeout=30)
            response.raise_for_status()
            
            # Save to file
            filepath = self.output_dir / paper['filename']
            with open(filepath, 'wb') as f:
                f.write(response.content)
            
            print(f"  Saved to: {filepath}")
            return True
            
        except Exception as e:
            print(f"  Error: {e}")
            return False
    
    def scrape_all(self, subjects: List[str] = None, years: List[int] = None):
        """
        Scrape all available papers.
        
        Args:
            subjects: Filter by subjects (e.g. ['Mathematics', 'Physical Sciences'])
            years: Filter by years (e.g. [2023, 2022, 2021])
        """
        print("="*70)
        print("DBE PAST PAPERS SCRAPER")
        print("="*70)
        print()
        
        # Skip HTML parsing, go straight to direct links
        print("Using direct download method (more reliable)...")
        self._scrape_direct_links(subjects, years)
    
    def _scrape_direct_links(self, filter_subjects: List[str] = None, filter_years: List[int] = None):
        """
        Alternative method: Use known direct links to papers.
        DBE papers follow a pattern.
        """
        print("\nTrying direct download links...")
        
        # Known subjects and their URL codes
        all_subjects = {
            'Mathematics': 'Mathematics',
            'Physical Sciences': 'Physical_Sciences',
            'Life Sciences': 'Life_Sciences',
            'English': 'English_HL',
            'Accounting': 'Accounting',
        }
        
        # Filter subjects if specified
        if filter_subjects:
            subjects = {k: v for k, v in all_subjects.items() if k in filter_subjects}
        else:
            subjects = all_subjects
        
        # Filter years if specified
        if filter_years:
            years = filter_years
        else:
            years = [2023, 2022, 2021]
        
        papers = [1, 2]  # Paper 1 and Paper 2
        
        # Multiple URL patterns to try
        url_patterns = [
            # Pattern 1: Standard format
            "https://www.education.gov.za/Portals/0/{year}/November/{subject}_P{paper}_Nov_{year}_Eng.pdf",
            "https://www.education.gov.za/Portals/0/{year}/November/{subject}_P{paper}_Nov_{year}_Memo_Eng.pdf",
            # Pattern 2: Without language suffix
            "https://www.education.gov.za/Portals/0/{year}/November/{subject}_P{paper}_Nov_{year}.pdf",
            "https://www.education.gov.za/Portals/0/{year}/November/{subject}_P{paper}_Nov_{year}_Memo.pdf",
            # Pattern 3: Simplified
            "https://www.education.gov.za/Portals/0/{year}/{subject}_P{paper}_{year}.pdf",
        ]
        
        print(f"Attempting to download {len(subjects)} subjects for {len(years)} years...")
        print()
        
        downloaded = 0
        attempted = 0
        
        for subject_name, subject_code in subjects.items():
            print(f"\n{subject_name}:")
            for year in years:
                for paper_num in papers:
                    found = False
                    for pattern in url_patterns:
                        if found:
                            break
                        
                        url = pattern.format(year=year, subject=subject_code, paper=paper_num)
                        attempted += 1
                        
                        try:
                            # Check if file exists
                            response = requests.head(url, headers=self.headers, timeout=5, allow_redirects=True)
                            
                            if response.status_code == 200:
                                # File exists, download it
                                is_memo = 'Memo' in pattern
                                filename = f"{subject_name.replace(' ', '_')}_{year}_P{paper_num}"
                                if is_memo:
                                    filename += "_Memo"
                                filename += ".pdf"
                                
                                paper = {
                                    'url': url,
                                    'title': f"{subject_name} {year} Paper {paper_num}" + (" Memo" if is_memo else ""),
                                    'filename': filename
                                }
                                
                                if self.download_paper(paper):
                                    downloaded += 1
                                    found = True
                                
                                time.sleep(0.3)  # Be polite
                        except Exception as e:
                            pass  # Try next pattern
        
        print(f"\n\n{'='*70}")
        print(f"Download Summary:")
        print(f"  Attempted: {attempted} URLs")
        print(f"  Downloaded: {downloaded} papers")
        print(f"  Success rate: {(downloaded/attempted*100) if attempted > 0 else 0:.1f}%")
        print(f"  Saved to: {self.output_dir.absolute()}")
        print('='*70)


class NBTExemplarScraper:
    """
    Scrape NBT exemplar materials from nbt.ac.za
    
    Note: NBT does NOT release actual past papers.
    Only exemplar questions are available.
    """
    
    def __init__(self, output_dir: str = "nbt_exemplars"):
        self.base_url = "https://nbt.ac.za"
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(exist_ok=True)
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }
    
    def get_exemplar_page(self) -> str:
        """Get the exemplar materials page."""
        urls_to_try = [
            "https://nbt.ac.za/content/exemplar-test-questions",
            "https://nbt.ac.za/content/preparing-nbts",
            "https://nbt.ac.za/content/sample-questions"
        ]
        
        for url in urls_to_try:
            try:
                print(f"Trying: {url}")
                response = requests.get(url, headers=self.headers, timeout=10)
                if response.status_code == 200:
                    print(f"Success! Found exemplars at: {url}")
                    return response.text
            except Exception as e:
                print(f"Failed: {e}")
                continue
        
        return ""
    
    def find_exemplar_links(self, html: str) -> List[Dict]:
        """Extract exemplar PDF links."""
        soup = BeautifulSoup(html, 'html.parser')
        exemplars = []
        
        for link in soup.find_all('a', href=True):
            href = link['href']
            text = link.get_text(strip=True)
            
            # Look for PDF links related to AQL, MAT, or exemplar
            if '.pdf' in href.lower() and any(keyword in text.lower() for keyword in ['aql', 'mat', 'exemplar', 'sample']):
                exemplars.append({
                    'url': urljoin(self.base_url, href),
                    'title': text,
                    'filename': os.path.basename(urlparse(href).path)
                })
        
        return exemplars
    
    def download_exemplar(self, exemplar: Dict) -> bool:
        """Download a single exemplar."""
        try:
            print(f"Downloading: {exemplar['title']}")
            
            response = requests.get(exemplar['url'], headers=self.headers, timeout=30)
            response.raise_for_status()
            
            filepath = self.output_dir / exemplar['filename']
            with open(filepath, 'wb') as f:
                f.write(response.content)
            
            print(f"  Saved to: {filepath}")
            return True
            
        except Exception as e:
            print(f"  Error: {e}")
            return False
    
    def scrape_all(self):
        """Scrape all available NBT exemplar materials."""
        print("="*70)
        print("NBT EXEMPLAR SCRAPER")
        print("="*70)
        print("\nNote: NBT does NOT release actual past papers.")
        print("Only exemplar questions are available.\n")
        
        html = self.get_exemplar_page()
        if not html:
            print("Could not access NBT website. Using known exemplar links...")
            self._download_known_exemplars()
            return
        
        exemplars = self.find_exemplar_links(html)
        print(f"\nFound {len(exemplars)} exemplar materials\n")
        
        successful = 0
        for i, exemplar in enumerate(exemplars, 1):
            print(f"\n[{i}/{len(exemplars)}]")
            if self.download_exemplar(exemplar):
                successful += 1
            time.sleep(1)
        
        print(f"\n\nDownloaded {successful}/{len(exemplars)} exemplars successfully")
        print(f"Saved to: {self.output_dir.absolute()}")
    
    def _download_known_exemplars(self):
        """Download known NBT exemplar files."""
        # Known exemplar URLs (these are publicly available)
        known_exemplars = [
            {
                'url': 'https://nbt.ac.za/sites/default/files/AQL%20Exemplar%20Booklet.pdf',
                'title': 'AQL Exemplar Booklet',
                'filename': 'NBT_AQL_Exemplar.pdf'
            },
            {
                'url': 'https://nbt.ac.za/sites/default/files/MAT%20Exemplar%20Booklet.pdf',
                'title': 'MAT Exemplar Booklet',
                'filename': 'NBT_MAT_Exemplar.pdf'
            }
        ]
        
        print(f"Downloading {len(known_exemplars)} known exemplar files...")
        
        for exemplar in known_exemplars:
            self.download_exemplar(exemplar)
            time.sleep(1)


def main():
    """Main scraper function."""
    print("="*70)
    print("SOUTH AFRICAN EDUCATIONAL MATERIALS SCRAPER")
    print("="*70)
    print()
    print("This script will download:")
    print("1. DBE/NSC Past Papers (freely available)")
    print("2. NBT Exemplar Materials (sample questions only)")
    print()
    print("All materials are publicly available and legal to download.")
    print("="*70)
    print()
    
    # Create output directory
    output_base = Path("scraped_materials")
    output_base.mkdir(exist_ok=True)
    
    # 1. Scrape DBE Papers
    print("\n\n" + "="*70)
    print("PART 1: DBE PAST PAPERS")
    print("="*70)
    
    dbe_scraper = DBEPaperScraper(output_dir=str(output_base / "dbe_papers"))
    
    # You can filter by subjects and years
    subjects_to_scrape = [
        'Mathematics',
        'Physical Sciences',
        'Life Sciences',
        'English',
        'Accounting'
    ]
    
    years_to_scrape = [2023, 2022, 2021]
    
    dbe_scraper.scrape_all(subjects=subjects_to_scrape, years=years_to_scrape)
    
    # 2. Scrape NBT Exemplars
    print("\n\n" + "="*70)
    print("PART 2: NBT EXEMPLAR MATERIALS")
    print("="*70)
    
    nbt_scraper = NBTExemplarScraper(output_dir=str(output_base / "nbt_exemplars"))
    nbt_scraper.scrape_all()
    
    # Summary
    print("\n\n" + "="*70)
    print("SCRAPING COMPLETE!")
    print("="*70)
    print()
    print(f"All materials saved to: {output_base.absolute()}")
    print()
    print("Directory structure:")
    print("  scraped_materials/")
    print("    ├── dbe_papers/")
    print("    │   ├── Mathematics_2023_P1.pdf")
    print("    │   ├── Mathematics_2023_P1_Memo.pdf")
    print("    │   └── ...")
    print("    └── nbt_exemplars/")
    print("        ├── NBT_AQL_Exemplar.pdf")
    print("        ├── NBT_MAT_Exemplar.pdf")
    print("        └── ...")
    print()
    print("Next steps:")
    print("  1. Review the downloaded materials")
    print("  2. Organize them by subject/year")
    print("  3. Integrate into your Uhambo app")
    print("  4. Use RAG to make them searchable")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\nScraping interrupted by user.")
    except Exception as e:
        print(f"\n\nError: {e}")
        import traceback
        traceback.print_exc()
