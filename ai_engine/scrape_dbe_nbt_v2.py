"""
Enhanced DBE & NBT Scraper

Based on official sources:
1. DBE: https://www.education.gov.za/Curriculum/NationalSeniorCertificate(NSC)Examinations/NSCPastExaminationpapers.aspx
2. NBT: Practice materials from third-party educational sites (since NBT doesn't release past papers)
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
import re


class EnhancedDBEScraper:
    """
    Scrape DBE papers from the official NSC Past Examination Papers page.
    """
    
    def __init__(self, output_dir: str = "scraped_materials/dbe_papers"):
        self.base_url = "https://www.education.gov.za"
        self.nsc_page = "https://www.education.gov.za/Curriculum/NationalSeniorCertificate(NSC)Examinations/NSCPastExaminationpapers.aspx"
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
    
    def scrape_from_official_page(self):
        """Scrape PDFs from the official NSC page."""
        print("="*70)
        print("SCRAPING DBE OFFICIAL PAGE")
        print("="*70)
        print(f"\nFetching: {self.nsc_page}")
        
        try:
            response = requests.get(self.nsc_page, headers=self.headers, timeout=15)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.text, 'html.parser')
            
            # Find all PDF links
            pdf_links = []
            for link in soup.find_all('a', href=True):
                href = link['href']
                if '.pdf' in href.lower():
                    full_url = urljoin(self.base_url, href)
                    text = link.get_text(strip=True)
                    
                    pdf_links.append({
                        'url': full_url,
                        'title': text,
                        'filename': os.path.basename(urlparse(href).path)
                    })
            
            print(f"Found {len(pdf_links)} PDF links on the page")
            
            # Download PDFs
            downloaded = 0
            for i, pdf in enumerate(pdf_links, 1):
                print(f"\n[{i}/{len(pdf_links)}] {pdf['title'][:60]}...")
                if self.download_pdf(pdf):
                    downloaded += 1
                time.sleep(0.5)
            
            print(f"\n\nDownloaded {downloaded}/{len(pdf_links)} papers")
            return downloaded
            
        except Exception as e:
            print(f"Error scraping official page: {e}")
            return 0
    
    def scrape_direct_urls(self, years: List[int] = None, subjects: List[str] = None):
        """
        Use direct URL patterns to download papers.
        More reliable than HTML parsing.
        """
        print("\n" + "="*70)
        print("USING DIRECT URL METHOD")
        print("="*70)
        
        if years is None:
            years = [2023, 2022, 2021]
        
        if subjects is None:
            subjects = {
                'Mathematics': 'Mathematics',
                'Physical_Sciences': 'Physical_Sciences',
                'Life_Sciences': 'Life_Sciences',
                'English_HL': 'English_HL',
                'Accounting': 'Accounting',
            }
        else:
            # Convert list to dict
            subjects = {s: s.replace(' ', '_') for s in subjects}
        
        # URL patterns to try
        patterns = [
            "https://www.education.gov.za/Portals/0/{year}/November/{subject}_P{paper}_Nov_{year}_Eng.pdf",
            "https://www.education.gov.za/Portals/0/{year}/November/{subject}_P{paper}_Nov_{year}_Memo_Eng.pdf",
            "https://www.education.gov.za/Portals/0/{year}/November/{subject}_P{paper}_{year}.pdf",
            "https://www.education.gov.za/Portals/0/{year}/November/{subject}_P{paper}_{year}_Memo.pdf",
        ]
        
        downloaded = 0
        total_attempts = 0
        
        for subject_name, subject_code in subjects.items():
            print(f"\n{subject_name.replace('_', ' ')}:")
            
            for year in years:
                for paper_num in [1, 2]:
                    for pattern in patterns:
                        url = pattern.format(year=year, subject=subject_code, paper=paper_num)
                        total_attempts += 1
                        
                        try:
                            # Check if exists
                            head = requests.head(url, headers=self.headers, timeout=5, allow_redirects=True)
                            
                            if head.status_code == 200:
                                is_memo = 'Memo' in pattern
                                filename = f"{subject_name}_{year}_P{paper_num}"
                                if is_memo:
                                    filename += "_Memo"
                                filename += ".pdf"
                                
                                pdf = {
                                    'url': url,
                                    'title': f"{subject_name.replace('_', ' ')} {year} P{paper_num}" + (" Memo" if is_memo else ""),
                                    'filename': filename
                                }
                                
                                if self.download_pdf(pdf):
                                    downloaded += 1
                                    print(f"  ✓ {year} P{paper_num}" + (" Memo" if is_memo else ""))
                                
                                time.sleep(0.3)
                                break  # Found it, try next paper
                        except:
                            pass
        
        print(f"\n\n{'='*70}")
        print(f"Downloaded {downloaded} papers from {total_attempts} attempts")
        print(f"Success rate: {(downloaded/total_attempts*100) if total_attempts > 0 else 0:.1f}%")
        print(f"Saved to: {self.output_dir.absolute()}")
        print('='*70)
        
        return downloaded
    
    def download_pdf(self, pdf: Dict) -> bool:
        """Download a single PDF."""
        try:
            response = requests.get(pdf['url'], headers=self.headers, timeout=30, stream=True)
            response.raise_for_status()
            
            filepath = self.output_dir / pdf['filename']
            
            with open(filepath, 'wb') as f:
                for chunk in response.iter_content(chunk_size=8192):
                    f.write(chunk)
            
            return True
        except Exception as e:
            print(f"    Error: {e}")
            return False


class NBTPracticeScraper:
    """
    Scrape NBT practice materials from third-party educational sites.
    
    Note: NBT does NOT release actual past papers.
    We scrape practice questions from educational websites.
    """
    
    def __init__(self, output_dir: str = "scraped_materials/nbt_practice"):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }
    
    def scrape_practice_materials(self):
        """Scrape NBT practice materials from various sources."""
        print("\n" + "="*70)
        print("NBT PRACTICE MATERIALS SCRAPER")
        print("="*70)
        print("\nNote: NBT does NOT release actual past papers.")
        print("Collecting practice questions from educational websites...\n")
        
        # Known practice material sources
        sources = [
            {
                'name': 'OLICO NBT Practice',
                'url': 'https://www.olico.org/nbt-practice-tests',
                'type': 'practice'
            },
            {
                'name': 'Study Opportunities NBT',
                'url': 'https://studyopportunities.co.za/nbt-practice-test/',
                'type': 'practice'
            },
            {
                'name': 'Careers Portal NBT',
                'url': 'https://www.careersportal.co.za/subjects/nbt',
                'type': 'info'
            }
        ]
        
        downloaded = 0
        
        for source in sources:
            print(f"\nChecking: {source['name']}")
            print(f"URL: {source['url']}")
            
            try:
                response = requests.get(source['url'], headers=self.headers, timeout=10)
                
                if response.status_code == 200:
                    soup = BeautifulSoup(response.text, 'html.parser')
                    
                    # Find PDF links
                    pdf_links = []
                    for link in soup.find_all('a', href=True):
                        href = link['href']
                        if '.pdf' in href.lower() and any(kw in href.lower() for kw in ['nbt', 'aql', 'mat', 'practice']):
                            full_url = urljoin(source['url'], href)
                            pdf_links.append({
                                'url': full_url,
                                'filename': os.path.basename(urlparse(href).path),
                                'source': source['name']
                            })
                    
                    if pdf_links:
                        print(f"  Found {len(pdf_links)} PDFs")
                        for pdf in pdf_links:
                            if self.download_pdf(pdf):
                                downloaded += 1
                    else:
                        print("  No PDFs found (may require login or dynamic loading)")
                
                time.sleep(1)
                
            except Exception as e:
                print(f"  Error: {e}")
        
        # Create a README with practice sources
        self.create_practice_readme(sources)
        
        print(f"\n\nDownloaded {downloaded} practice materials")
        print(f"Saved to: {self.output_dir.absolute()}")
        
        return downloaded
    
    def download_pdf(self, pdf: Dict) -> bool:
        """Download a single PDF."""
        try:
            print(f"  Downloading: {pdf['filename']}")
            
            response = requests.get(pdf['url'], headers=self.headers, timeout=30, stream=True)
            response.raise_for_status()
            
            filepath = self.output_dir / pdf['filename']
            
            with open(filepath, 'wb') as f:
                for chunk in response.iter_content(chunk_size=8192):
                    f.write(chunk)
            
            print(f"    ✓ Saved")
            return True
        except Exception as e:
            print(f"    ✗ Error: {e}")
            return False
    
    def create_practice_readme(self, sources: List[Dict]):
        """Create a README with NBT practice sources."""
        readme_content = """# NBT Practice Materials

## Important Note
The National Benchmark Test (NBT) project does NOT release actual past papers.
These are practice materials from educational websites.

## Official NBT Information
- Website: https://nbt.ac.za
- Exemplar booklets: https://nbt.ac.za/content/exemplar-test-questions
- Preparing for NBTs: https://nbt.ac.za/content/preparing-nbts

## Practice Material Sources

"""
        for source in sources:
            readme_content += f"### {source['name']}\n"
            readme_content += f"- URL: {source['url']}\n"
            readme_content += f"- Type: {source['type']}\n\n"
        
        readme_content += """
## What to Expect in NBT

### Academic Literacy (AQL)
- Reading comprehension
- Critical reasoning
- Vocabulary
- Text analysis

### Mathematics (MAT)
- Algebra
- Geometry
- Trigonometry
- Functions and graphs
- Statistics

## Study Tips
1. Use official exemplar booklets from nbt.ac.za
2. Practice with these third-party materials
3. Focus on understanding concepts, not memorizing
4. Time yourself when practicing
5. Review your mistakes

## Disclaimer
These practice materials are collected from publicly available educational websites.
They are NOT official NBT past papers (which are not released).
Use them for practice and familiarization with the test format.
"""
        
        readme_path = self.output_dir / "README.md"
        with open(readme_path, 'w', encoding='utf-8') as f:
            f.write(readme_content)
        
        print(f"\n  Created README: {readme_path}")


def main():
    """Main scraper function."""
    print("="*70)
    print("ENHANCED DBE & NBT SCRAPER v2")
    print("="*70)
    print()
    print("This scraper will:")
    print("1. Download DBE/NSC past papers from education.gov.za")
    print("2. Collect NBT practice materials from educational websites")
    print()
    print("All materials are publicly available and legal to download.")
    print("="*70)
    print()
    
    # Part 1: DBE Papers
    print("\n" + "="*70)
    print("PART 1: DBE PAST PAPERS")
    print("="*70)
    
    dbe_scraper = EnhancedDBEScraper()
    
    # Try official page first
    downloaded_official = dbe_scraper.scrape_from_official_page()
    
    # If that didn't work well, use direct URLs
    if downloaded_official < 5:
        print("\nOfficial page didn't yield many papers. Trying direct URLs...")
        dbe_scraper.scrape_direct_urls(
            years=[2023, 2022, 2021],
            subjects=['Mathematics', 'Physical Sciences', 'Life Sciences', 'English', 'Accounting']
        )
    
    # Part 2: NBT Practice Materials
    print("\n\n" + "="*70)
    print("PART 2: NBT PRACTICE MATERIALS")
    print("="*70)
    
    nbt_scraper = NBTPracticeScraper()
    nbt_scraper.scrape_practice_materials()
    
    # Summary
    print("\n\n" + "="*70)
    print("SCRAPING COMPLETE!")
    print("="*70)
    print()
    print("Materials saved to:")
    print(f"  - DBE Papers: scraped_materials/dbe_papers/")
    print(f"  - NBT Practice: scraped_materials/nbt_practice/")
    print()
    print("Next steps:")
    print("  1. Review downloaded materials")
    print("  2. Run: python integrate_scraped_papers.py")
    print("  3. Integrate into your Uhambo app")
    print()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\nScraping interrupted by user.")
    except Exception as e:
        print(f"\n\nError: {e}")
        import traceback
        traceback.print_exc()
