# 📚 DBE & NBT Scraping Guide

Complete guide to scraping South African educational materials for Uhambo.

---

## 🎯 What You Can Scrape

### ✅ **DBE/NSC Past Papers** (Legal & Free)
- **Source**: education.gov.za
- **Content**: National Senior Certificate exam papers
- **Subjects**: Mathematics, Physical Sciences, Life Sciences, English, etc.
- **Years**: 2019-2023 (and earlier)
- **Includes**: Question papers + Memoranda (answers)
- **Legal**: Publicly available, free to download and use

### ✅ **NBT Exemplar Materials** (Legal & Free)
- **Source**: nbt.ac.za
- **Content**: Sample questions only (NOT actual past papers)
- **Tests**: AQL (Academic Literacy) and MAT (Mathematics)
- **Note**: NBT does NOT release actual past papers
- **Legal**: Exemplar booklets are publicly available

---

## 🚀 Quick Start

### **Step 1: Install Dependencies**

```bash
pip install requests beautifulsoup4
```

### **Step 2: Run the Scraper**

```bash
cd c:\Uhambo\studio\ai_engine
python scrape_dbe_nbt.py
```

This will download:
- DBE papers for Mathematics, Physical Sciences, Life Sciences, English, Accounting
- Years: 2023, 2022, 2021
- NBT exemplar booklets (AQL and MAT)

### **Step 3: Check the Results**

```
scraped_materials/
├── dbe_papers/
│   ├── Mathematics_2023_P1.pdf
│   ├── Mathematics_2023_P1_Memo.pdf
│   ├── Physical_Sciences_2023_P1.pdf
│   └── ...
└── nbt_exemplars/
    ├── NBT_AQL_Exemplar.pdf
    └── NBT_MAT_Exemplar.pdf
```

---

## 🔧 Customization

### **Scrape Specific Subjects**

Edit `scrape_dbe_nbt.py`:

```python
subjects_to_scrape = [
    'Mathematics',
    'Physical Sciences',
    'Life Sciences',
    'English',
    'Afrikaans',
    'Accounting',
    'Business Studies',
    'Economics',
    'Geography',
    'History'
]
```

### **Scrape Specific Years**

```python
years_to_scrape = [2023, 2022, 2021, 2020, 2019]
```

### **Change Output Directory**

```python
dbe_scraper = DBEPaperScraper(output_dir="my_custom_folder")
```

---

## 📊 Available DBE Subjects

### **Core Subjects**
- Mathematics (Paper 1 & 2)
- Physical Sciences (Paper 1 & 2)
- Life Sciences (Paper 1 & 2)
- English Home Language (Paper 1, 2 & 3)
- Afrikaans Home Language (Paper 1, 2 & 3)

### **Commercial Subjects**
- Accounting
- Business Studies
- Economics

### **Humanities**
- Geography
- History

### **Other Subjects**
- Agricultural Sciences
- Computer Applications Technology
- Information Technology
- Visual Arts
- Music
- Dramatic Arts

---

## 🎓 NBT Information

### **What NBT Releases**
✅ **Exemplar booklets** (AQL and MAT)
✅ **Sample questions** with answers
✅ **Test format information**

### **What NBT Does NOT Release**
❌ Actual past papers
❌ Full practice tests
❌ Question banks

### **Why?**
NBT reuses questions across years to maintain test integrity. Releasing past papers would compromise future tests.

---

## 💻 Integration with Uhambo AI Engine

### **Option 1: RAG Integration**

```python
from uhambo import RAGPipeline
import PyPDF2

# Extract text from PDFs
def extract_pdf_text(pdf_path):
    with open(pdf_path, 'rb') as f:
        reader = PyPDF2.PdfReader(f)
        text = ""
        for page in reader.pages:
            text += page.extract_text()
    return text

# Index all papers
rag = RAGPipeline()

papers = [
    "scraped_materials/dbe_papers/Mathematics_2023_P1.pdf",
    "scraped_materials/dbe_papers/Physical_Sciences_2023_P1.pdf",
    # ... more papers
]

documents = [extract_pdf_text(paper) for paper in papers]
rag.index_documents(documents)

# Query
answer = rag.query("What topics are covered in Mathematics Paper 1?")
```

### **Option 2: Generate Study Podcasts**

```python
from uhambo import PodcastGenerator
from config import GEMINI_API_KEY

# Extract content from a paper
content = extract_pdf_text("scraped_materials/dbe_papers/Mathematics_2023_P1.pdf")

# Generate podcast
gen = PodcastGenerator(provider="gemini", api_key=GEMINI_API_KEY)

script = gen.generate(
    content=content[:5000],  # First 5000 chars
    topic="Mathematics 2023 Paper 1 Review",
    duration_target=600  # 10 minutes
)

# Export
gen.export_script(script, "math_2023_podcast.json")
```

### **Option 3: Create Flashcards**

```python
from uhambo import SM2Scheduler, Flashcard

# Parse questions from memo
scheduler = SM2Scheduler()

# Example: Create flashcards from exam questions
questions = [
    ("What is the quadratic formula?", "x = (-b ± √(b²-4ac)) / 2a"),
    ("Define photosynthesis", "Process by which plants convert light to energy"),
    # ... extract from PDFs
]

for i, (front, back) in enumerate(questions):
    card = Flashcard(id=str(i), front=front, back=back)
    scheduler.add_card(card)
```

---

## 🤖 Advanced: Auto-Generate Practice Questions

```python
from config import GEMINI_API_KEY
import google.generativeai as genai

genai.configure(api_key=GEMINI_API_KEY)
model = genai.GenerativeModel('gemini-2.5-flash')

# Extract content from past paper
content = extract_pdf_text("scraped_materials/dbe_papers/Mathematics_2023_P1.pdf")

# Generate similar questions
prompt = f"""
Based on this Mathematics exam paper, generate 5 similar practice questions:

{content[:3000]}

Format:
Question 1: [question]
Answer: [answer]
"""

response = model.generate_content(prompt)
print(response.text)
```

---

## 📁 Organize Downloaded Papers

### **By Subject**

```python
import shutil
from pathlib import Path

papers_dir = Path("scraped_materials/dbe_papers")
subjects = ["Mathematics", "Physical_Sciences", "Life_Sciences"]

for subject in subjects:
    subject_dir = papers_dir / subject
    subject_dir.mkdir(exist_ok=True)
    
    # Move papers
    for paper in papers_dir.glob(f"{subject}*.pdf"):
        shutil.move(str(paper), str(subject_dir / paper.name))
```

### **By Year**

```python
years = [2023, 2022, 2021]

for year in years:
    year_dir = papers_dir / str(year)
    year_dir.mkdir(exist_ok=True)
    
    for paper in papers_dir.glob(f"*{year}*.pdf"):
        shutil.move(str(paper), str(year_dir / paper.name))
```

---

## 🔍 Extract Metadata

```python
import re
from pathlib import Path

def parse_paper_filename(filename):
    """Extract metadata from filename."""
    # Example: Mathematics_2023_P1_Memo.pdf
    parts = filename.replace('.pdf', '').split('_')
    
    return {
        'subject': parts[0].replace('_', ' '),
        'year': int(parts[1]) if len(parts) > 1 else None,
        'paper': parts[2] if len(parts) > 2 else None,
        'is_memo': 'Memo' in filename
    }

# Create index
papers_dir = Path("scraped_materials/dbe_papers")
index = []

for pdf in papers_dir.glob("*.pdf"):
    metadata = parse_paper_filename(pdf.name)
    metadata['path'] = str(pdf)
    index.append(metadata)

# Save index
import json
with open("papers_index.json", "w") as f:
    json.dump(index, f, indent=2)
```

---

## 🎯 Use Cases for Uhambo

### **1. Smart Study Assistant**
- Student uploads their syllabus
- AI finds relevant past paper questions
- Generates practice tests

### **2. Adaptive Learning**
- Track which questions student struggles with
- Generate similar questions for practice
- Use IRT to adapt difficulty

### **3. Podcast Study Guides**
- Convert past papers to audio explanations
- Generate NotebookLM-style discussions
- Perfect for commute studying

### **4. Exam Predictions**
- Analyze patterns in past papers
- Predict likely exam topics
- Generate practice questions

---

## ⚖️ Legal & Ethical Considerations

### **✅ Legal to Do**
- Download DBE papers from education.gov.za
- Use NBT exemplar materials
- Create study guides from public materials
- Generate practice questions based on syllabus
- Acknowledge sources

### **❌ NOT Legal**
- Sell DBE papers (they're free)
- Claim NBT past papers exist
- Scrape copyrighted third-party materials
- Violate terms of service

### **Best Practices**
- Always cite sources
- Don't claim materials as your own
- Respect robots.txt
- Be polite to servers (add delays)
- Only scrape public materials

---

## 🚀 Run the Scraper

```bash
# Install dependencies
pip install requests beautifulsoup4 PyPDF2

# Run scraper
python scrape_dbe_nbt.py

# Check results
ls scraped_materials/dbe_papers/
ls scraped_materials/nbt_exemplars/
```

---

## 📞 Troubleshooting

### **Issue: No papers downloaded**
- Check internet connection
- DBE website might be down
- Try the direct link method in the script

### **Issue: PDFs corrupted**
- Re-download specific papers
- Check file sizes
- Verify URLs are still valid

### **Issue: Missing subjects**
- Not all subjects available for all years
- Check DBE website manually
- Update subject codes in script

---

## 📚 Resources

- **DBE Website**: https://www.education.gov.za
- **NBT Website**: https://nbt.ac.za
- **Past Papers**: https://www.education.gov.za/Curriculum/NationalSeniorCertificate(NSC)Examinations/NSCPastExaminationpapers.aspx
- **NBT Exemplars**: https://nbt.ac.za/content/exemplar-test-questions

---

## ✅ Summary

1. **Run the scraper**: `python scrape_dbe_nbt.py`
2. **Papers saved to**: `scraped_materials/`
3. **Integrate with RAG**: Use for question answering
4. **Generate podcasts**: Convert to audio study guides
5. **Create flashcards**: Extract questions automatically

**Your Uhambo app now has access to official South African exam materials!** 🎓🚀
