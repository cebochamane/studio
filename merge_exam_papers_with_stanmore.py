import csv
import json
from pathlib import Path

import pdfplumber

# Existing SAExamPapers file
SAEXAM_PATH = Path("data/processed/exam_papers.jsonl")

# Stanmore inputs
STANMORE_DIR = Path("downloads/stanmore_physical_science_grade12")
STANMORE_CSV = STANMORE_DIR / "metadata_stanmore_physical_science_g12.csv"

# Output merged file
OUT_PATH = Path("data/processed/exam_papers_merged.jsonl")


def extract_pdf_text(pdf_path: Path) -> str:
    """Extract full text from a PDF using pdfplumber with better error handling."""
    try:
        with pdfplumber.open(str(pdf_path)) as pdf:
            texts = []
            for i, page in enumerate(pdf.pages, 1):
                try:
                    text = page.extract_text()
                    if text:
                        texts.append(text)
                except Exception as page_error:
                    print(f"[WARN] Error on page {i} of {pdf_path.name}: {str(page_error)[:100]}...")
                    continue
        
        if not texts:
            print(f"[WARN] No text extracted from {pdf_path.name}")
            return ""
            
        return "\n\n".join(texts).strip()
    except KeyboardInterrupt:
        raise
    except Exception as e:
        print(f"[ERR] Failed to process {pdf_path.name}: {str(e)[:200]}")
        return ""


def add_saexam_docs(out_f):
    """Copy all existing SAExamPapers docs into the merged file."""
    if not SAEXAM_PATH.exists():
        print(f"[WARN] SAExam file not found: {SAEXAM_PATH}")
        return 0

    count = 0
    with SAEXAM_PATH.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            doc = json.loads(line)

            # Make sure source is explicit and consistent
            if "source" not in doc:
                doc["source"] = "saexampapers"

            out_f.write(json.dumps(doc, ensure_ascii=False) + "\n")
            count += 1

    print(f"[OK] Copied {count} SAExam documents")
    return count


def add_stanmore_docs(out_f):
    """Read Stanmore CSV + PDFs and write them in the same schema."""
    if not STANMORE_CSV.exists():
        print(f"[WARN] Stanmore CSV not found: {STANMORE_CSV}")
        return 0

    count = 0
    processed_files = set()
    
    with STANMORE_CSV.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        total_files = sum(1 for _ in reader)  # Count total files first
        f.seek(0)  # Reset file pointer
        next(reader)  # Skip header
        
        print(f"[INFO] Processing {total_files} Stanmore files...")
        
        for i, row in enumerate(reader, 1):
            try:
                filename = row.get("filename")
                if not filename:
                    print(f"[WARN] Missing filename in row {i}")
                    continue
                    
                if filename in processed_files:
                    print(f"[INFO] Skipping duplicate file: {filename}")
                    continue
                    
                pdf_path = STANMORE_DIR / filename
                if not pdf_path.exists():
                    print(f"[WARN] Stanmore file missing: {filename}")
                    continue
                    
                print(f"[{i}/{total_files}] Processing {filename}...")
                content = extract_pdf_text(pdf_path)
                if not content:
                    print(f"[WARN] No content extracted from {filename}")
                    continue
                    
                processed_files.add(filename)

            # Build an ID that won't clash with SAExam ones
            doc_id = f"stanmore::physical-science-grade-12::{filename}"

            exam_doc = {
                "id": doc_id,
                "subject": "Physical Sciences",
                "subject_slug": "physical-sciences",
                "grade": 12,
                "filename": filename,
                "url": row.get("url"),
                "year": row.get("year"),
                "session": row.get("session"),
                "paper": row.get("paper"),
                "type": row.get("type"),  # QP / MEMO / BOTH
                "language": None,         # Stanmore filenames usually don't encode Eng/Afr
                "province": row.get("province"),
                "raw_text": row.get("raw_name"),
                "content": content,
                "source": "stanmore",
            }

            out_f.write(json.dumps(exam_doc, ensure_ascii=False) + "\n")
            count += 1

    print(f"[OK] Added {count} Stanmore documents")
    return count


def main():
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    total_sa = 0
    total_stanmore = 0

    with OUT_PATH.open("w", encoding="utf-8") as out_f:
        total_sa = add_saexam_docs(out_f)
        total_stanmore = add_stanmore_docs(out_f)

    print(f"[DONE] Merged exam papers written to: {OUT_PATH}")
    print(f"       SAExam docs   : {total_sa}")
    print(f"       Stanmore docs : {total_stanmore}")
    print(f"       TOTAL         : {total_sa + total_stanmore}")


if __name__ == "__main__":
    main()
