"""
Enhanced text extraction with better math and diagram support
"""
import fitz  # PyMuPDF
import os
import re
from typing import List, Dict, Tuple, Optional
import json
from pathlib import Path
import logging
from tqdm import tqdm

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class MathExtractor:
    def __init__(self, output_dir: str):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.math_dir = self.output_dir / "math"
        self.math_dir.mkdir(exist_ok=True)
        
    def extract_math_regions(self, doc, page_num: int) -> List[Dict]:
        """Extract mathematical formulas and diagrams from PDF page"""
        page = doc.load_page(page_num)
        math_regions = []
        
        # Extract text with position information
        blocks = page.get_text("dict", flags=11)["blocks"]  # flags=11 preserves layout
        
        for b in blocks:
            if b["type"] == 0:  # Text block
                for l in b.get("lines", []):
                    for s in l.get("spans", []):
                        # Look for math-like patterns
                        text = s["text"].strip()
                        if self._is_math_formula(text):
                            math_regions.append({
                                "type": "formula",
                                "text": text,
                                "bbox": s["bbox"],
                                "font": s["font"],
                                "size": s["size"],
                                "color": s["color"]
                            })
            
            # Extract images that might contain diagrams
            elif b["type"] == 1:  # Image block
                math_regions.append({
                    "type": "diagram",
                    "bbox": b["bbox"],
                    "image": b.get("image"),
                    "ext": "png"
                })
        
        return math_regions
    
    def _is_math_formula(self, text: str) -> bool:
        """Check if text looks like a mathematical formula"""
        # Common math symbols
        math_symbols = r'[=+\-*/^√∛∜∫∬∭∮∯∰∱∲∳∀∁∂∃∄∅∆∇∈∉∊∋∌∍∎∏∐∑−∓∔∕∖∗∘∙√∛∜∝∞∟∠∡∢∣∤∥∦∧∨∩∪∴∵∶∷∼∽∾∿≁≂≃≄≅≆≇≈≉≊≋≌≍≎≏≐≑≒≓≔≕≖≗≘≙≚≛≜≝≞≟≠≡≢≣≤≥≦≧≨≩≪≫≬≭≮≯≰≱≲≳≴≵≶≷≸≹≺≻≼≽≾≿⊀⊁⊂⊃⊄⊅⊆⊇⊈⊉⊊⊋⊌⊍⊎⊏⊐⊑⊒⊓⊔⊕⊖⊗⊘⊙⊚⊛⊜⊝⊞⊟⊠⊡⊢⊣⊤⊥⊦⊧⊨⊩⊪⊫⊬⊭⊮⊯⊰⊱⊲⊳⊴⊵⊶⊷⊸⊹⊺⊻⊼⊽⊾⊿⋀⋁⋂⋃⋅⋆⋇⋈⋉⋊⋋⋌⋍⋎⋏⋐⋑⋒⋓⋔⋕⋖⋗⋘⋙⋚⋛⋜⋝⋞⋟⋠⋡⋢⋣⋤⋥⋦⋧⋨⋩⋪⋫⋬⋭⋮⋯⋰⋱⋲⋳⋴⋵⋶⋷⋸⋹⋺⋻⋼⋽⋾⋿]'
        
        # Check for math symbols or common math patterns
        if re.search(math_symbols, text):
            return True
            
        # Check for common math patterns
        math_patterns = [
            r'\b(?:sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|log|ln|exp|sqrt|cbrt|sum|prod|int|lim|max|min|det|mod)\b',
            r'\b(?:frac|tfrac|dfrac|sqrt|root|sum|prod|int|oint|iint|iiint|iiiint|idotsint|bigcup|bigcap|bigsqcup|biguplus|bigvee|bigwedge|bigoplus|bigotimes|bigodot)\s*\{',
            r'\b(?:begin|end)\s*\{(?:equation|align|gather|multline|split|matrix|pmatrix|bmatrix|vmatrix|Vmatrix|smallmatrix|array|cases)\b',
            r'\\(?:[a-zA-Z]+|.)',  # LaTeX commands
            r'\$[^$]+\$',  # Inline math
            r'\\(?:\[|\()',  # Display math
        ]
        
        for pattern in math_patterns:
            if re.search(pattern, text):
                return True
                
        return False
    
    def process_pdf(self, pdf_path: str) -> Dict:
        """Process a PDF file and extract math content"""
        doc = fitz.open(pdf_path)
        math_content = {
            "file": os.path.basename(pdf_path),
            "pages": []
        }
        
        for page_num in tqdm(range(len(doc)), desc=f"Processing {os.path.basename(pdf_path)}"):
            try:
                math_regions = self.extract_math_regions(doc, page_num)
                if math_regions:
                    math_content["pages"].append({
                        "page": page_num + 1,
                        "math_regions": math_regions
                    })
            except Exception as e:
                logger.error(f"Error processing page {page_num} of {pdf_path}: {str(e)}")
                continue
                
        return math_content
    
    def save_math_content(self, math_content: Dict, output_file: str):
        """Save extracted math content to a JSON file"""
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(math_content, f, indent=2, ensure_ascii=False)
        logger.info(f"Saved math content to {output_file}")

def process_directory(input_dir: str, output_dir: str):
    """Process all PDFs in a directory"""
    input_dir = Path(input_dir)
    output_dir = Path(output_dir)
    
    extractor = MathExtractor(output_dir)
    
    for pdf_file in tqdm(list(input_dir.rglob('*.pdf')), desc="Processing PDFs"):
        try:
            # Create output path
            rel_path = pdf_file.relative_to(input_dir)
            output_path = output_dir / rel_path.with_suffix('.json')
            output_path.parent.mkdir(parents=True, exist_ok=True)
            
            # Skip if already processed
            if output_path.exists():
                continue
                
            # Process PDF
            math_content = extractor.process_pdf(str(pdf_file))
            
            # Save results
            if math_content["pages"]:  # Only save if we found math content
                extractor.save_math_content(math_content, str(output_path))
                
        except Exception as e:
            logger.error(f"Error processing {pdf_file}: {str(e)}")
            continue

if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description='Extract math content from PDFs')
    parser.add_argument('--input', type=str, required=True, help='Input directory containing PDFs')
    parser.add_argument('--output', type=str, required=True, help='Output directory for extracted content')
    
    args = parser.parse_args()
    process_directory(args.input, args.output)
