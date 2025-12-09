"""
study_pipeline.py
One-file pipeline to turn scraped NSC PDFs (past papers + textbooks) into:
- JSONL corpus with metadata
- FAISS vector index
- Simple RAG Q&A, quiz, and flashcard generation

Usage examples:
  python study_pipeline.py index --in data/scraped_enhanced --out data/corpus --ocr
  python study_pipeline.py ask --out data/corpus --query "Grade 12 Physics: explain photoelectric effect threshold frequency" --topk 6
  python study_pipeline.py quiz --out data/corpus --subject physics --grade 12 --n 15 --level hard > quiz_physics_g12.txt
  python study_pipeline.py cards --out data/corpus --subject mathematics --grade 11 --n 120 > maths_g11_flashcards.csv

Assumptions:
- Your PDFs are organized in folders like: subject/grade/year/filename.pdf
- Filenames help (but we also try to auto-infer subject/grade/year from folder names + filename).
- Memos and questions are both fine; everything becomes searchable text.
"""

import os, re, sys, json, math, argparse, shutil, tempfile, subprocess
from pathlib import Path
from dataclasses import dataclass, asdict
from typing import List, Dict, Optional, Iterable, Tuple
import hashlib
import regex
import fitz  # PyMuPDF
from tqdm import tqdm
from rapidfuzz import fuzz
import faiss
import numpy as np

# Embeddings (Sentence-Transformers)
from sentence_transformers import SentenceTransformer

# Simple NLP
import nltk
from nltk.tokenize import sent_tokenize

# ----------------------------
# Configuration & Helpers
# ----------------------------

SUBJECT_ALIASES = {
    "maths": "Mathematics",
    "mathematics": "Mathematics",
    "physics": "Physical Sciences",
    "physical-sciences": "Physical Sciences",
    "physical_sciences": "Physical Sciences",
    "life": "Life Sciences",
    "life-sciences": "Life Sciences",
    "accounting": "Accounting",
    "it": "Information Technology",
    "information-technology": "Information Technology",
    "information_technology": "Information Technology",
}

GRADE_PATTERN = re.compile(r"\b(grade)[\s\-_]*([10-12]{2}|10|11|12)\b", re.IGNORECASE)
YEAR_PATTERN  = re.compile(r"\b(20[0-4][0-9])\b")  # 2000-2049 safeguard
EMBED_MODEL   = "sentence-transformers/all-MiniLM-L6-v2"  # fast, solid baseline
CHUNK_TOKENS  = 800
CHUNK_OVERLAP = 150

def norm(text: str) -> str:
    return regex.sub(r"\s+", " ", text).strip()

def sha1_of_bytes(b: bytes) -> str:
    return hashlib.sha1(b).hexdigest()

def guess_subject(parts: List[str]) -> Optional[str]:
    cand = [p.lower() for p in parts]
    for c in cand:
        c = c.replace(" ", "-").replace("_", "-")
        if c in SUBJECT_ALIASES:
            return SUBJECT_ALIASES[c]
        # partial fuzzy
        best = None
        best_score = 0
        for k in SUBJECT_ALIASES:
            s = fuzz.partial_ratio(c, k)
            if s > best_score:
                best, best_score = k, s
        if best_score >= 90:
            return SUBJECT_ALIASES[best]
    return None

def guess_grade(text: str) -> Optional[int]:
    m = GRADE_PATTERN.search(text.replace("/", " ").replace("\\", " "))
    if m:
        try:
            return int(m.group(2))
        except:
            return None
    return None

def guess_year(text: str) -> Optional[int]:
    m = YEAR_PATTERN.search(text)
    if m:
        try:
            y = int(m.group(1))
            return y
        except:
            return None
    return None

def is_image_only_pdf(pdf_path: Path) -> bool:
    try:
        with fitz.open(pdf_path) as doc:
            # Heuristic: if a page has no text blocks, assume image-only
            sample_pages = min(len(doc), 5)
            empty = 0
            for i in range(sample_pages):
                page = doc.load_page(i)
                if not page.get_text("text").strip():
                    empty += 1
            return empty == sample_pages
    except Exception:
        return False

def ocr_pdf(in_path: Path, out_path: Path) -> bool:
    """Run OCRmyPDF; returns True if success."""
    try:
        subprocess.run(
            ["ocrmypdf", "--deskew", "--rotate-pages", "--optimize", "0",
             "--skip-text", str(in_path), str(out_path)],
            check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE
        )
        return True
    except Exception as e:
        return False

def read_pdf_text(pdf_path: Path) -> List[Dict]:
    """Return list of pages: [{page, text}]"""
    pages = []
    with fitz.open(pdf_path) as doc:
        for i in range(len(doc)):
            page = doc.load_page(i)
            t = page.get_text("text")
            pages.append({"page": i+1, "text": t})
    return pages

def soft_paragraphs(text: str) -> List[str]:
    text = regex.sub(r"\r", "\n", text)
    text = regex.sub(r"\n{2,}", "\n\n", text)
    paras = [t.strip() for t in text.split("\n\n") if t.strip()]
    return paras

def token_estimate(s: str) -> int:
    # very rough: ~1 token ~ 4 chars for English
    return max(1, math.ceil(len(s) / 4))

def chunk_paragraphs(paras: List[str], max_tokens=CHUNK_TOKENS, overlap=CHUNK_OVERLAP) -> List[str]:
    chunks = []
    cur = []
    cur_tokens = 0
    for p in paras:
        ptoks = token_estimate(p)
        if cur_tokens + ptoks <= max_tokens:
            cur.append(p)
            cur_tokens += ptoks
        else:
            if cur:
                chunks.append("\n\n".join(cur))
            # start new with overlap from prev
            if overlap > 0 and chunks:
                tail = chunks[-1]
                # simplistic overlap by sentences
                sents = sent_tokenize(tail)
                tail_keep = []
                tks = 0
                for s in reversed(sents):
                    tks += token_estimate(s)
                    tail_keep.insert(0, s)
                    if tks >= overlap: break
                cur = [" ".join(tail_keep), p]
                cur_tokens = token_estimate(cur[0]) + ptoks
            else:
                cur = [p]
                cur_tokens = ptoks
    if cur:
        chunks.append("\n\n".join(cur))
    return chunks

@dataclass
class DocMeta:
    id: str
    path: str
    subject: Optional[str]
    grade: Optional[int]
    year: Optional[int]
    source: str
    title: Optional[str]
    pages: int
    chunk_id: int
    page_span: Tuple[int, int]

# ----------------------------
# Indexer
# ----------------------------

class Indexer:
    def __init__(self, corpus_dir: Path):
        self.corpus_dir = corpus_dir
        self.jsonl_path = corpus_dir / "corpus.jsonl"
        self.index_dir  = corpus_dir / "index"
        self.index_dir.mkdir(parents=True, exist_ok=True)
        self.model = SentenceTransformer(EMBED_MODEL)
        self.index = None
        self.meta  = []  # parallel list of metadata dicts

    def build_corpus(self, input_dir: Path, do_ocr: bool = False) -> None:
        self.corpus_dir.mkdir(parents=True, exist_ok=True)
        tmp_dir = self.corpus_dir / "_ocr_tmp"
        tmp_dir.mkdir(parents=True, exist_ok=True)

        out_f = open(self.jsonl_path, "w", encoding="utf-8")
        try:
            pdfs = [p for p in Path(input_dir).rglob("*.pdf")]
            for pdf in tqdm(pdfs, desc="Scanning PDFs"):
                rel = pdf.relative_to(input_dir)
                parts = list(rel.parts)

                subj = guess_subject(parts) or guess_subject([pdf.stem]) or None
                grade = guess_grade(" ".join(parts)) or guess_grade(pdf.stem)
                year  = guess_year(pdf.stem) or guess_year(" ".join(parts))

                title = pdf.stem.replace("_", " ").replace("-", " ")
                src = str(rel)

                # OCR if needed
                read_path = pdf
                if do_ocr and is_image_only_pdf(pdf):
                    ocr_out = tmp_dir / f"{pdf.stem}.ocr.pdf"
                    ok = ocr_pdf(pdf, ocr_out)
                    read_path = ocr_out if ok else pdf

                pages = read_pdf_text(read_path)
                full_text = "\n".join([p["text"] for p in pages])
                doc_hash = sha1_of_bytes(full_text.encode("utf-8"))

                # Split into chunks
                paras = soft_paragraphs(full_text)
                chunks = chunk_paragraphs(paras)

                # naive page-span estimation by proportional mapping
                total_chars = sum(len(p["text"]) for p in pages) or 1
                acc = 0
                page_boundaries = []
                cumulative = 0
                for i, p in enumerate(pages):
                    cumulative += len(p["text"])
                    page_boundaries.append((i+1, cumulative))

                def approx_span(start_char: int, end_char: int):
                    def char_to_page(c):
                        for (pg, cum) in page_boundaries:
                            if c <= cum: return pg
                        return pages[-1]["page"]
                    return (char_to_page(start_char), char_to_page(end_char))

                # write chunks
                running = 0
                for ci, ch in enumerate(chunks):
                    ch_json = {
                        "id": f"{doc_hash}-{ci}",
                        "text": ch,
                        "meta": {
                            "path": src,
                            "subject": subj,
                            "grade": grade,
                            "year": year,
                            "source": "pdf",
                            "title": title,
                            "pages": len(pages),
                            "chunk_id": ci
                        }
                    }
                    # approximate page span by char proportions
                    start_char = running
                    running += len(ch) + 2
                    end_char = running
                    ch_json["meta"]["page_span"] = approx_span(start_char, end_char)
                    out_f.write(json.dumps(ch_json, ensure_ascii=False) + "\n")
        finally:
            out_f.close()
            # clean temp OCR dir
            if tmp_dir.exists():
                shutil.rmtree(tmp_dir, ignore_errors=True)

    def _load_corpus_stream(self) -> Iterable[Dict]:
        with open(self.jsonl_path, "r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    yield json.loads(line)

    def build_index(self) -> None:
        texts = []
        metas = []
        for rec in self._load_corpus_stream():
            texts.append(rec["text"])
            metas.append(rec["meta"])
        if not texts:
            print("No corpus to index. Run 'index' with --in to build the corpus first.")
            return
        embs = self.model.encode(texts, batch_size=64, show_progress_bar=True, convert_to_numpy=True, normalize_embeddings=True)
        d = embs.shape[1]
        index = faiss.IndexFlatIP(d)
        index.add(embs)
        faiss.write_index(index, str(self.index_dir / "faiss.index"))
        with open(self.index_dir / "meta.jsonl", "w", encoding="utf-8") as f:
            for m in metas:
                f.write(json.dumps(m, ensure_ascii=False) + "\n")
        print(f"Indexed {len(texts)} chunks.")

    def load_index(self):
        self.index = faiss.read_index(str(self.index_dir / "faiss.index"))
        self.meta  = []
        with open(self.index_dir / "meta.jsonl", "r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    self.meta.append(json.loads(line))

    def search(self, query: str, topk: int = 6) -> List[Tuple[int, float]]:
        if self.index is None:
            self.load_index()
        q = self.model.encode([query], convert_to_numpy=True, normalize_embeddings=True)
        D, I = self.index.search(q, topk)
        return list(zip(I[0].tolist(), D[0].tolist()))

    def get_text_by_idx(self, idx: int) -> Tuple[str, Dict]:
        # reconstruct text by reading corpus line with same order
        # for memory, we won't reload full texts; quick pass:
        with open(self.jsonl_path, "r", encoding="utf-8") as f:
            for i, line in enumerate(f):
                if not line.strip(): continue
                if i == idx:
                    rec = json.loads(line)
                    return rec["text"], rec["meta"]
        return "", {}

# ----------------------------
# Lightweight generation (no LLM needed)
# ----------------------------

def make_answer(query: str, hits: List[Tuple[str, Dict]]) -> str:
    # Simple extractive stitched answer: top sentences relevant to query
    # This is a placeholder. If you wire an LLM later, feed it (query + contexts).
    ctx = []
    for text, meta in hits:
        sents = sent_tokenize(text)
        # pick best 3 sentences by fuzzy score
        scored = sorted(sents, key=lambda s: fuzz.token_set_ratio(query, s), reverse=True)[:3]
        tag = f"[{meta.get('subject','?')}, G{meta.get('grade','?')}, {meta.get('year','?')}, {meta.get('title','')}, p{meta.get('page_span',(0,0))[0]}-{meta.get('page_span',(0,0))[1]}]"
        ctx.append(tag + "\n- " + "\n- ".join(scored))
    return "Answer (stitched from corpus):\n\n" + "\n\n".join(ctx)

def make_quiz(chunks: List[Tuple[str, Dict]], n: int = 10, level: str = "mixed") -> str:
    """
    Generates simple Qs from explanatory sentences.
    - easy: definition-style (What is/Define/Explain)
    - hard: why/how/compare/numeric reasoning prompts
    """
    qlist = []
    seed_sents = []
    for text, meta in chunks:
        for s in sent_tokenize(text):
            s_clean = norm(s)
            if 60 <= len(s_clean) <= 300:
                seed_sents.append((s_clean, meta))
    seed_sents = seed_sents[: max(n*6, 60)]  # cap
    i = 0
    for s, meta in seed_sents:
        tag = f"({meta.get('subject','?')} G{meta.get('grade','?')} {meta.get('year','?')} | {meta.get('title','')}, p{meta.get('page_span',(0,0))[0]})"
        if level == "easy":
            q = f"{tag} Explain briefly: {s.split('.')[0]}."
        elif level == "hard":
            q = f"{tag} Why/How: Based on the text, justify or derive implications of: \"{s}\""
        else:
            # mixed
            if i % 2 == 0:
                q = f"{tag} Define/Explain: {s.split('.')[0]}."
            else:
                q = f"{tag} Why/How: \"{s}\" Discuss causes, constraints, and edge cases."
        qlist.append(q)
        i += 1
        if len(qlist) >= n:
            break
    return "\n\n".join(qlist)

def make_flashcards(chunks: List[Tuple[str, Dict]], n: int = 100) -> List[str]:
    """
    Naive card maker: find sentences with 'is/are', turn into Front—Back pairs.
    Output format: 'front;back' (single semicolon separator as requested)
    """
    cards = []
    for text, meta in chunks:
        for s in sent_tokenize(text):
            s = norm(s)
            m = re.search(r"(.+?)\s+(is|are|means|refers to)\s+(.+)", s, re.IGNORECASE)
            if m and 25 <= len(s) <= 220:
                front = norm(m.group(1))
                back  = norm(m.group(3).rstrip(".,;:"))
                subj  = meta.get("subject","?")
                grd   = meta.get("grade","?")
                cards.append(f"{subj} G{grd} — {front};{back}")
                if len(cards) >= n:
                    return cards
    return cards

# ----------------------------
# CLI
# ----------------------------

def main():
    parser = argparse.ArgumentParser(description="Build corpus, index, and study tools from scraped PDFs.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_index = sub.add_parser("index", help="Build corpus + FAISS index from PDFs")
    p_index.add_argument("--in", dest="in_dir", required=True, help="Input root with PDFs")
    p_index.add_argument("--out", dest="out_dir", required=True, help="Output corpus dir")
    p_index.add_argument("--ocr", action="store_true", help="OCR image-only PDFs")

    p_ask = sub.add_parser("ask", help="Ask a question against the index (extractive stitch)")
    p_ask.add_argument("--out", dest="out_dir", required=True, help="Corpus dir with index")
    p_ask.add_argument("--query", required=True, help="Your question")
    p_ask.add_argument("--topk", type=int, default=6)

    p_quiz = sub.add_parser("quiz", help="Generate practice questions")
    p_quiz.add_argument("--out", dest="out_dir", required=True)
    p_quiz.add_argument("--subject", default=None)
    p_quiz.add_argument("--grade", type=int, default=None)
    p_quiz.add_argument("--year", type=int, default=None)
    p_quiz.add_argument("--n", type=int, default=10)
    p_quiz.add_argument("--level", choices=["easy","hard","mixed"], default="mixed")

    p_cards = sub.add_parser("cards", help="Generate flashcards (front;back)")
    p_cards.add_argument("--out", dest="out_dir", required=True)
    p_cards.add_argument("--subject", default=None)
    p_cards.add_argument("--grade", type=int, default=None)
    p_cards.add_argument("--year", type=int, default=None)
    p_cards.add_argument("--n", type=int, default=100)

    args = parser.parse_args()

    if args.cmd == "index":
        in_dir  = Path(args.in_dir)
        out_dir = Path(args.out_dir)
        idx = Indexer(out_dir)
        print(f"[1/2] Building JSONL corpus from: {in_dir}")
        idx.build_corpus(in_dir, do_ocr=args.ocr)
        print(f"[2/2] Building FAISS index at: {out_dir/'index'}")
        idx.build_index()
        print("Done.")

    elif args.cmd in ("ask","quiz","cards"):
        out_dir = Path(args.out_dir)
        idx = Indexer(out_dir)
        idx.load_index()

        # filter helpers
        def collect_filtered(topN=2000):
            # pull topN arbitrary chunks then filter by meta
            # (More precise: we could scan entire jsonl & filter before embedding, but this is quick)
            texts = []
            metas = []
            with open(idx.jsonl_path, "r", encoding="utf-8") as f:
                for line in f:
                    if not line.strip(): continue
                    rec = json.loads(line)
                    m = rec["meta"]
                    ok = True
                    if getattr(args, "subject", None):
                        if not m.get("subject"): ok = False
                        else:
                            ok = fuzz.token_set_ratio(args.subject.lower(), m["subject"].lower()) >= 85
                    if ok and getattr(args, "grade", None) is not None:
                        ok = m.get("grade") == args.grade
                    if ok and getattr(args, "year", None) is not None:
                        ok = m.get("year") == args.year
                    if ok:
                        texts.append(rec["text"])
                        metas.append(m)
                        if len(texts) >= topN:
                            break
            return texts, metas

        if args.cmd == "ask":
            hits = idx.search(args.query, topk=args.topk)
            results = []
            for (i, score) in hits:
                text, meta = idx.get_text_by_idx(i)
                results.append((text, meta))
            print(make_answer(args.query, results))

        elif args.cmd == "quiz":
            # build a small candidate pool then randomize by semantic search on a dummy prompt
            texts, metas = collect_filtered()
            if not texts:
                print("No chunks match your filters. Rebuild or adjust filters.")
                sys.exit(0)
            # rank by general informative-ness: long-ish chunks
            scores = np.array([len(t) for t in texts], dtype=np.float32)
            order = np.argsort(-scores)
            chosen = []
            for k in order[: min(len(order), args.n * 20)]:
                chosen.append((texts[k], metas[k]))
            print(make_quiz(chosen, n=args.n, level=args.level))

        elif args.cmd == "cards":
            texts, metas = collect_filtered()
            if not texts:
                print("No chunks match your filters. Rebuild or adjust filters.")
                sys.exit(0)
            chosen = []
            for t, m in zip(texts, metas):
                chosen.append((t, m))
            cards = make_flashcards(chosen, n=args.n)
            # CSV lines: front;back
            for c in cards:
                print(c)

if __name__ == "__main__":
    main()
