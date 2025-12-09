import os
import re
import shutil
from pathlib import Path

def organize_files():
    base_dir = Path('c:/Uhambo/studio')
    
    # Define source directories
    sources = [
        base_dir / 'training' / 'saexampapers_grade12_it',
        base_dir / 'downloads' / '20251113_032610_saexampapers_grade-12-information-technology',
        base_dir / 'downloads' / 'stanmore_physical_science_grade12',
        base_dir / 'training' / 'manual_downloads',
    ]
    
    # Define destination structure
    subjects = {
        'it': 'information-technology',
        'information-technology': 'information-technology',
        'physical-science': 'physical-sciences',
        'physical_science': 'physical-sciences',
        'mathematics': 'mathematics',
        'accounting': 'accounting',
        'life-science': 'life-sciences'
    }
    
    # Process each source directory
    for source in sources:
        if not source.exists():
            print(f"Source directory not found: {source}")
            continue
            
        print(f"Processing: {source}")
        
        # Find all PDFs
        for pdf_path in source.rglob('*.pdf'):
            try:
                filename = pdf_path.name.lower()
                
                # Skip if already in the right place
                if 'data/scraped_enhanced' in str(pdf_path):
                    continue
                
                # Determine subject
                subject = None
                for key, subj in subjects.items():
                    if key in filename or key in str(pdf_path.parent).lower():
                        subject = subj
                        break
                
                if not subject:
                    print(f"Could not determine subject for: {pdf_path}")
                    continue
                
                # Determine year and paper type
                year = None
                paper_type = 'other'
                
                # Try to extract year from filename
                year_match = re.search(r'(20\d{2})', filename)
                if year_match:
                    year = year_match.group(1)
                
                # Determine paper type
                if 'memo' in filename:
                    paper_type = 'memo'
                elif any(x in filename for x in ['paper1', 'p1_']):
                    paper_type = 'paper1'
                elif any(x in filename for x in ['paper2', 'p2_']):
                    paper_type = 'paper2'
                
                # Build destination path
                dest_dir = base_dir / 'data' / 'scraped_enhanced' / subject / 'grade-12'
                
                if year:
                    dest_dir = dest_dir / year
                
                if 'stanmore' in str(pdf_path).lower():
                    dest_dir = dest_dir / 'stanmore'
                
                # Create destination directory if it doesn't exist
                dest_dir.mkdir(parents=True, exist_ok=True)
                
                # Copy file
                dest_path = dest_dir / pdf_path.name
                
                # If file exists, add a suffix
                counter = 1
                while dest_path.exists():
                    stem = pdf_path.stem
                    dest_path = dest_dir / f"{stem}_{counter}{pdf_path.suffix}"
                    counter += 1
                
                print(f"Copying: {pdf_path} -> {dest_path}")
                shutil.copy2(pdf_path, dest_path)
                
            except Exception as e:
                print(f"Error processing {pdf_path}: {str(e)}")

if __name__ == "__main__":
    organize_files()
