"""
Process study materials with enhanced math and diagram support
"""
import os
import json
import fitz  # PyMuPDF
from pathlib import Path
from tqdm import tqdm
import logging
from typing import Dict, List, Optional, Tuple
import shutil
import re

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class StudyMaterialProcessor:
    def __init__(self, input_dir: str, output_dir: str):
        self.input_dir = Path(input_dir)
        self.output_dir = Path(output_dir)
        self.math_dir = self.output_dir / "math"
        self.diagrams_dir = self.output_dir / "diagrams"
        
        # Create output directories
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.math_dir.mkdir(exist_ok=True)
        self.diagrams_dir.mkdir(exist_ok=True)
        
        # Math symbol patterns
        self.math_patterns = [
            # Geometry
            r'\b(?:angle|triangle|circle|radius|diameter|circumference|area|perimeter|parallel|perpendicular|congruent|similar|bisector|theorem|proof|qed)\b',
            # Trigonometry
            r'\b(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|arccot|arcsec|arccsc|sinh|cosh|tanh|coth|sech|csch|arsinh|arcosh|artanh|arcoth|arsech|arcsch)\b',
            # Greek letters (common in math)
            r'\b(?:alpha|beta|gamma|delta|epsilon|zeta|eta|theta|iota|kappa|lambda|mu|nu|xi|omicron|pi|rho|sigma|tau|upsilon|phi|chi|psi|omega)\b',
            # Common math notations
            r'[=+\-*/^√∛∜∫∬∭∮∯∰∱∲∳∀∁∂∃∄∅∆∇∈∉∊∋∌∍∎∏∐∑−∓∔∕∖∗∘∙√∛∜∝∞∟∠∡∢∣∤∥∦∧∨∩∪∴∵∶∷∼∽∾∿≁≂≃≄≅≆≇≈≉≊≋≌≍≎≏≐≑≒≓≔≕≖≗≘≙≚≛≜≝≞≟≠≡≢≣≤≥≦≧≨≩≪≫≬≭≮≯≰≱≲≳≴≵≶≷≸≹≺≻≼≽≾≿⊀⊁⊂⊃⊄⊅⊆⊇⊈⊉⊊⊋⊌⊍⊎⊏⊐⊑⊒⊓⊔⊕⊖⊗⊘⊙⊚⊛⊜⊝⊞⊟⊠⊡⊢⊣⊤⊥⊦⊧⊨⊩⊪⊫⊬⊭⊮⊯⊰⊱⊲⊳⊴⊵⊶⊷⊸⊹⊺⊻⊼⊽⊾⊿⋀⋁⋂⋃⋅⋆⋇⋈⋉⋊⋋⋌⋍⋎⋏⋐⋑⋒⋓⋔⋕⋖⋗⋘⋙⋚⋛⋜⋝⋞⋟⋠⋡⋢⋣⋤⋥⋦⋧⋨⋩⋪⋫⋬⋭⋮⋯⋰⋱⋲⋳⋴⋵⋶⋷⋸⋹⋺⋻⋼⋽⋾⋿]',
            # LaTeX math delimiters
            r'\$[^$]+\$',  # Inline math
            r'\\\[.*?\\\]',  # Display math
            r'\\([^a-zA-Z]|$)'  # LaTeX commands
        ]
    
    def is_math_content(self, text: str) -> bool:
        """Check if text contains mathematical content."""
        for pattern in self.math_patterns:
            if re.search(pattern, text, re.IGNORECASE):
                return True
        return False
    
    def extract_diagrams(self, pdf_path: Path, output_base: Path) -> List[Dict]:
        """Extract diagrams from PDF."""
        diagrams = []
        try:
            doc = fitz.open(pdf_path)
            for page_num in range(len(doc)):
                page = doc.load_page(page_num)
                image_list = page.get_images(full=True)
                
                for img_index, img in enumerate(image_list):
                    xref = img[0]
                    base_image = doc.extract_image(xref)
                    image_bytes = base_image["image"]
                    
                    # Save image
                    img_ext = base_image["ext"]
                    img_filename = f"{output_base.stem}_p{page_num+1}_img{img_index+1}.{img_ext}"
                    img_path = self.diagrams_dir / img_filename
                    
                    with open(img_path, "wb") as img_file:
                        img_file.write(image_bytes)
                    
                    diagrams.append({
                        "page": page_num + 1,
                        "image_path": str(img_path.relative_to(self.output_dir)),
                        "bbox": img[1:5]  # x0, y0, x1, y1
                    })
            
            return diagrams
        except Exception as e:
            logger.error(f"Error extracting diagrams from {pdf_path}: {str(e)}")
            return []
    
    def process_pdf(self, pdf_path: Path) -> Optional[Dict]:
        """Process a single PDF file with math and diagram support."""
        try:
            doc = fitz.open(pdf_path)
            output = {
                "file": str(pdf_path.relative_to(self.input_dir)),
                "pages": [],
                "diagrams": self.extract_diagrams(pdf_path, pdf_path.stem)
            }
            
            for page_num in range(len(doc)):
                try:
                    page = doc.load_page(page_num)
                    text = page.get_text("text")
                    
                    # Extract math regions
                    math_regions = []
                    blocks = page.get_text("dict", flags=11).get("blocks", [])
                    
                    for b in blocks:
                        if b.get("type") == 0:  # Text block
                            for l in b.get("lines", []):
                                for s in l.get("spans", []):
                                    if self.is_math_content(s["text"]):
                                        math_regions.append({
                                            "text": s["text"],
                                            "bbox": s["bbox"],
                                            "font": s["font"],
                                            "size": s["size"]
                                        })
                    
                    output["pages"].append({
                        "page": page_num + 1,
                        "text": text,
                        "math_regions": math_regions
                    })
                    
                except Exception as e:
                    logger.error(f"Error processing page {page_num} of {pdf_path}: {str(e)}")
                    continue
            
            return output
            
        except Exception as e:
            logger.error(f"Error processing {pdf_path}: {str(e)}")
            return None
    
    def process_all(self):
        """Process all PDFs in the input directory."""
        pdf_files = list(self.input_dir.rglob("*.pdf"))
        results = []
        
        for pdf_file in tqdm(pdf_files, desc="Processing PDFs"):
            rel_path = pdf_file.relative_to(self.input_dir)
            try:
                result = self.process_pdf(pdf_file)
                if result:
                    # Save individual result
                    output_path = self.output_dir / rel_path.with_suffix('.json')
                    output_path.parent.mkdir(parents=True, exist_ok=True)
                    
                    with open(output_path, 'w', encoding='utf-8') as f:
                        json.dump(result, f, indent=2, ensure_ascii=False)
                    
                    results.append({
                        "file": str(rel_path),
                        "status": "success",
                        "pages": len(result.get("pages", [])),
                        "diagrams": len(result.get("diagrams", []))
                    })
                else:
                    results.append({
                        "file": str(rel_path),
                        "status": "failed",
                        "error": "Processing failed"
                    })
            except Exception as e:
                results.append({
                    "file": str(rel_path),
                    "status": "error",
                    "error": str(e)
                })
        
        # Save summary
        with open(self.output_dir / "processing_summary.json", 'w', encoding='utf-8') as f:
            json.dump({
                "total_files": len(pdf_files),
                "successful": len([r for r in results if r["status"] == "success"]),
                "failed": len([r for r in results if r["status"] == "failed"]),
                "errors": [r for r in results if "error" in r],
                "files": results
            }, f, indent=2)
        
        return results

def main():
    import argparse
    
    parser = argparse.ArgumentParser(description='Process study materials with enhanced math support')
    parser.add_argument('--input', type=str, required=True, help='Input directory containing PDFs')
    parser.add_argument('--output', type=str, required=True, help='Output directory for processed content')
    
    args = parser.parse_args()
    
    processor = StudyMaterialProcessor(args.input, args.output)
    results = processor.process_all()
    
    print(f"\nProcessing complete!")
    print(f"Total files: {len(results)}")
    print(f"Successful: {len([r for r in results if r['status'] == 'success'])}")
    print(f"Failed: {len([r for r in results if r['status'] == 'failed'])}")
    print(f"Output directory: {args.output}")

if __name__ == "__main__":
    main()
