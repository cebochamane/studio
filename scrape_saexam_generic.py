import re
import csv
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup


SESSION = requests.Session()
SESSION.headers.update({
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    )
})

# File extensions we care about
FILE_EXTS = (".pdf", ".zip", ".rar", ".7z", ".doc", ".docx")


def fetch_html(url: str) -> str:
    resp = SESSION.get(url, timeout=30)
    resp.raise_for_status()
    return resp.text


def is_download_link(href: str) -> bool:
    """Return True if href looks like a downloadable file."""
    if not href:
        return False
    href_low = href.lower()

    # Direct known extensions
    if href_low.endswith(FILE_EXTS):
        return True

    # Many SAExam files live under wp-content (PDF/etc)
    if "/wp-content/" in href_low:
        return True

    return False


def parse_metadata(text: str) -> dict:
    """
    Best-effort metadata parser from link text.

    Typical patterns:
      'Accounting Grade 12 NSC P1 QP Sept 2024 - Eng - Western Cape'
      'Accounting NSC P2 MEMO Nov 2023 - Afr'
      'ACC P1 DATA May-June 2022 Eng'
    """
    meta = {
        "year": None,
        "session": None,
        "paper": None,      # P1 / P2 / etc
        "type": None,       # QP / MEMO / DATA
        "language": None,   # Eng / Afr
        "province": None,   # EC / WC / KZN / etc
        "raw_text": text.strip()
    }

    t = text.upper()

    # Year
    m = re.search(r"(20\d{2})", t)
    if m:
        meta["year"] = m.group(1)

    # Session
    if "SEPTEMBER" in t or "SEPT " in t:
        meta["session"] = "September"
    elif any(s in t for s in ["MAY-JUNE", "MAY - JUNE", "MAY/JUNE", "JUNE "]):
        meta["session"] = "May-June"
    elif "NOVEMBER" in t or "NOV " in t:
        meta["session"] = "November"
    elif any(s in t for s in ["FEB-MARCH", "FEB - MARCH", "MARCH "]):
        meta["session"] = "Feb-March"

    # Paper P1/P2
    m = re.search(r"\bP\s*([12])\b", t)
    if m:
        meta["paper"] = f"P{m.group(1)}"

    # Type: QP, MEMO, DATA
    if "MEMO" in t or "MG" in t:
        meta["type"] = "MEMO"
    elif "QP" in t or "QUESTION PAPER" in t or "Q/P" in t or "PAPER" in t:
        meta["type"] = "QP"
    elif "DATA" in t or "LEARNER FILE" in t or "FILES" in t:
        meta["type"] = "DATA"

    # Language
    if "ENG" in t or "ENGLISH" in t:
        meta["language"] = "Eng"
    elif "AFR" in t or "AFRIKAANS" in t:
        meta["language"] = "Afr"

    # Province (rough heuristic)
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
    for full, code in provinces.items():
        if full in t or f"({code})" in t:
            meta["province"] = code
            break

    return meta


def slug_from_url(url: str) -> str:
    """Take last non-empty path segment as slug, e.g. grade-12-accounting."""
    path = urlparse(url).path
    parts = [p for p in path.split("/") if p]
    return parts[-1] if parts else "saexampapers"


def safe_filename(meta: dict, url: str) -> str:
    """
    Build a sane filename like:
      2024_September_P1_QP_Eng_WC.pdf
    """
    url_low = url.lower()
    ext = ".pdf"
    for e in FILE_EXTS:
        if url_low.endswith(e):
            ext = e
            break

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

    if not parts:
        # fallback: slugify raw text
        base = re.sub(r"[^A-Za-z0-9]+", "_", meta.get("raw_text", ""))[:80].strip("_")
    else:
        base = "_".join(parts)

    if not base:
        # ultimate fallback: last chunk of URL
        base = url.split("/")[-1].split("?")[0] or "file"

    return f"{base}{ext}"


def download_file(url: str, out_path: Path):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    
    # No need to check for existing files since we're using unique directories

    print(f"[DL] {url} -> {out_path}")
    with SESSION.get(url, stream=True, timeout=60) as r:
        r.raise_for_status()
        with open(out_path, "wb") as f:
            for chunk in r.iter_content(chunk_size=8192):
                if chunk:
                    f.write(chunk)


def get_unique_output_dir(base_page: str, out_root: Path) -> Path:
    """Create a unique output directory with timestamp to prevent conflicts."""
    from datetime import datetime
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    slug = slug_from_url(base_page)
    return out_root / f"{timestamp}_saexampapers_{slug}"

def scrape_page(base_page: str, out_root: Path | None = None):
    if out_root is None:
        out_root = Path("downloads")
    
    # Create a unique output directory for this run
    slug = slug_from_url(base_page)
    out_dir = get_unique_output_dir(base_page, out_root)
    out_dir.mkdir(parents=True, exist_ok=True)
    
    print(f"Output directory: {out_dir.absolute()}")

    print(f"Fetching page: {base_page}")
    html = fetch_html(base_page)
    soup = BeautifulSoup(html, "html.parser")

    links = []
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if not is_download_link(href):
            continue
        full_url = urljoin(base_page, href)
        text = a.get_text(strip=True) or href
        links.append((text, full_url))

    # Deduplicate by URL
    seen = set()
    unique_links = []
    for text, url in links:
        if url in seen:
            continue
        seen.add(url)
        unique_links.append((text, url))

    print(f"Found {len(unique_links)} downloadable links")

    # CSV metadata path
    csv_path = out_dir / f"metadata_{slug}.csv"
    fieldnames = [
        "filename", "url", "year", "session",
        "paper", "type", "language", "province", "raw_text"
    ]

    with open(csv_path, "w", newline="", encoding="utf-8") as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()

        for text, url in unique_links:
            meta = parse_metadata(text)
            filename = safe_filename(meta, url)
            out_path = out_dir / filename

            try:
                download_file(url, out_path)
                time.sleep(1.0)  # be nice to their server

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
            except Exception as e:
                print(f"[ERR] Failed {url}: {e}")

    print(f"Done. Files in: {out_dir}")
    print(f"Metadata CSV: {csv_path}")


def main():
    import argparse

    parser = argparse.ArgumentParser(
        description="Scrape SAExamPapers subject page for downloadable files."
    )
    parser.add_argument(
        "--base-page",
        required=True,
        help="Full URL of the subject page, e.g. https://www.saexampapers.co.za/grade-12-accounting/"
    )
    parser.add_argument(
        "--out-root",
        default="downloads",
        help="Root output directory (default: downloads)",
    )
    args = parser.parse_args()

    scrape_page(args.base_page, Path(args.out_root))


if __name__ == "__main__":
    main()
