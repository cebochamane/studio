import re
import csv
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

BASE_PAGE = "https://stanmorephysics.com/physical-science-grade-12/"
OUT_DIR = Path("downloads/stanmore_physical_science_grade12")

SESSION = requests.Session()
SESSION.headers.update({
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    )
})

FILE_EXTS = (".pdf",)  # Stanmore mostly uses PDF; extend if needed


def fetch_html(url: str) -> str:
    resp = SESSION.get(url, timeout=30)
    resp.raise_for_status()
    return resp.text


def is_pdf_link(href: str) -> bool:
    """True if href looks like a PDF link from Stanmore."""
    if not href:
        return False
    href_low = href.lower()
    if href_low.endswith(".pdf"):
        return True
    # Sometimes query params etc, but still PDF
    if ".pdf?" in href_low:
        return True
    return False


def parse_metadata_from_filename(filename: str) -> dict:
    """
    Try to extract things like:
      province, year, session, paper, type
    from filenames like:
      KZN-Physical-Sciences-Grade-12-September-2025-P1-and-Memo.pdf
      FS-Physical-Sciences-Grade-12-June-2025-P1-and-Memo.pdf
    """
    base = filename.rsplit("/", 1)[-1]          # strip path
    base = base.rsplit("\\", 1)[-1]             # Windows safety
    name = re.sub(r"\.pdf$", "", base, flags=re.IGNORECASE)

    meta = {
        "province": None,
        "year": None,
        "session": None,
        "paper": None,
        "type": None,
        "raw_name": name,
    }

    upper = name.upper()
    tokens = re.split(r"[-_ ]+", upper)

    # Province codes
    province_codes = {"KZN", "FS", "EC", "WC", "GP", "MP", "NW", "NC", "LP"}
    # Sometimes full names appear, but many Stanmore files have province code at start
    if tokens and tokens[0] in province_codes:
        meta["province"] = tokens[0]

    # Year
    m_year = re.search(r"(20\d{2})", upper)
    if m_year:
        meta["year"] = m_year.group(1)

    # Session (rough)
    if "SEPTEMBER" in upper or "SEPT" in upper:
        meta["session"] = "September"
    elif "JUNE" in upper:
        meta["session"] = "June"
    elif "MARCH" in upper:
        meta["session"] = "March"
    elif "NOVEMBER" in upper or "NOV" in upper:
        meta["session"] = "November"
    elif "TRIAL" in upper:
        meta["session"] = "Trial"

    # Paper P1/P2
    m_paper = re.search(r"\bP\s*([12])\b", upper)
    if m_paper:
        meta["paper"] = f"P{m_paper.group(1)}"
    else:
        # Some filenames have P1-and-Memo, etc.
        m_paper2 = re.search(r"\bP([12])\b", upper)
        if m_paper2:
            meta["paper"] = f"P{m_paper2.group(1)}"

    # Type: QP / MEMO / BOTH
    # Many files are "P1-and-Memo" (both qp+memo)
    if "AND MEMO" in upper or "QP AND MEMO" in upper:
        meta["type"] = "BOTH"
    elif "MEMO" in upper or "MARKING" in upper:
        meta["type"] = "MEMO"
    else:
        # If it's not clearly memo and it's an exam file, assume question paper
        meta["type"] = "QP"

    return meta


def safe_filename(meta: dict, url: str) -> str:
    """
    Construct a clean filename like:
      FS_September_2025_P1_BOTH.pdf
    """
    # Extension from URL
    parsed = urlparse(url)
    url_name = parsed.path.rsplit("/", 1)[-1]
    ext = ".pdf"
    if "." in url_name:
        ext = "." + url_name.split(".")[-1]

    parts = []
    if meta.get("province"):
        parts.append(meta["province"])
    if meta.get("session"):
        parts.append(meta["session"])
    if meta.get("year"):
        parts.append(meta["year"])
    if meta.get("paper"):
        parts.append(meta["paper"])
    if meta.get("type"):
        parts.append(meta["type"])

    if not parts:
        # fallback: slugify the raw name
        base = re.sub(r"[^A-Za-z0-9]+", "_", meta.get("raw_name", ""))[:80].strip("_")
    else:
        base = "_".join(parts)

    if not base:
        base = url_name or "file"

    return f"{base}{ext}"


def download_file(url: str, out_path: Path):
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if out_path.exists():
        print(f"[SKIP] {out_path.name} (already exists)")
        return

    print(f"[DL] {url} -> {out_path}")
    with SESSION.get(url, stream=True, timeout=60) as r:
        r.raise_for_status()
        with open(out_path, "wb") as f:
            for chunk in r.iter_content(chunk_size=8192):
                if chunk:
                    f.write(chunk)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print(f"Fetching page: {BASE_PAGE}")
    html = fetch_html(BASE_PAGE)
    soup = BeautifulSoup(html, "html.parser")

    links = []
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if not is_pdf_link(href):
            continue
        full_url = urljoin(BASE_PAGE, href)
        links.append(full_url)

    # Deduplicate URLs
    links = sorted(set(links))
    print(f"Found {len(links)} PDF links")

    # Prepare metadata CSV
    csv_path = OUT_DIR / "metadata_stanmore_physical_science_g12.csv"
    fieldnames = [
        "filename",
        "url",
        "province",
        "year",
        "session",
        "paper",
        "type",
        "raw_name",
    ]

    with csv_path.open("w", newline="", encoding="utf-8") as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()

        for url in links:
            # Use last part of URL path as "filename" basis
            filename_in_url = urlparse(url).path.rsplit("/", 1)[-1]
            meta = parse_metadata_from_filename(filename_in_url)
            filename = safe_filename(meta, url)
            out_path = OUT_DIR / filename

            try:
                download_file(url, out_path)
                time.sleep(1.0)  # be nice to their server

                row = {
                    "filename": filename,
                    "url": url,
                    "province": meta.get("province"),
                    "year": meta.get("year"),
                    "session": meta.get("session"),
                    "paper": meta.get("paper"),
                    "type": meta.get("type"),
                    "raw_name": meta.get("raw_name"),
                }
                writer.writerow(row)
            except Exception as e:
                print(f"[ERR] Failed {url}: {e}")

    print(f"Done. Files in: {OUT_DIR}")
    print(f"Metadata CSV: {csv_path}")


if __name__ == "__main__":
    main()
