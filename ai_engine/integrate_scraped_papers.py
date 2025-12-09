"""
Integrate scraped DBE/NBT papers with Uhambo AI Engine

Features:
1. Extract text from PDFs
2. Index with RAG for question answering
3. Generate study podcasts
4. Create flashcards
5. Build searchable database
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from pathlib import Path
import json
from typing import List, Dict
from config import GEMINI_API_KEY
from uhambo import RAGPipeline, PodcastGenerator, SM2Scheduler, Flashcard


def extract_pdf_text(pdf_path: str) -> str:
    """Extract text from PDF file."""
    try:
        import PyPDF2
        
        with open(pdf_path, 'rb') as f:
            reader = PyPDF2.PdfReader(f)
            text = ""
            for page in reader.pages:
                text += page.extract_text() + "\n"
        
        return text
    except ImportError:
        print("PyPDF2 not installed. Run: pip install PyPDF2")
        return ""
    except Exception as e:
        print(f"Error extracting {pdf_path}: {e}")
        return ""


def index_papers_with_rag(papers_dir: str = "scraped_materials/dbe_papers"):
    """Index all papers with RAG for question answering."""
    print("="*70)
    print("INDEXING PAPERS WITH RAG")
    print("="*70)
    
    papers_path = Path(papers_dir)
    if not papers_path.exists():
        print(f"Directory not found: {papers_dir}")
        print("Run scrape_dbe_nbt.py first!")
        return None
    
    # Find all PDFs
    pdfs = list(papers_path.glob("*.pdf"))
    print(f"\nFound {len(pdfs)} PDFs")
    
    if len(pdfs) == 0:
        print("No PDFs found. Run the scraper first.")
        return None
    
    # Extract text from PDFs
    print("\nExtracting text from PDFs...")
    documents = []
    metadata = []
    
    for pdf in pdfs[:10]:  # Limit to first 10 for demo
        print(f"  Processing: {pdf.name}")
        text = extract_pdf_text(str(pdf))
        
        if text:
            documents.append(text)
            metadata.append({
                'filename': pdf.name,
                'path': str(pdf)
            })
    
    print(f"\nExtracted text from {len(documents)} papers")
    
    # Index with RAG
    print("\nIndexing with RAG...")
    rag = RAGPipeline()
    rag.index_documents(documents)
    
    print("Indexing complete!")
    
    # Test query
    print("\n" + "-"*70)
    print("Testing RAG with sample query...")
    print("-"*70)
    
    query = "What topics are covered in Mathematics?"
    answer = rag.query(query)
    
    print(f"\nQuery: {query}")
    print(f"Answer: {answer[:300]}...")
    
    return rag


def generate_study_podcast(paper_path: str, output_path: str = "study_podcast.json"):
    """Generate a study podcast from a paper."""
    print("\n" + "="*70)
    print("GENERATING STUDY PODCAST")
    print("="*70)
    
    # Extract content
    print(f"\nExtracting content from: {Path(paper_path).name}")
    content = extract_pdf_text(paper_path)
    
    if not content:
        print("Could not extract content")
        return
    
    # Use first 5000 characters
    content = content[:5000]
    
    # Generate podcast
    print("\nGenerating podcast with Gemini...")
    gen = PodcastGenerator(provider="gemini", api_key=GEMINI_API_KEY)
    
    topic = Path(paper_path).stem.replace('_', ' ')
    
    script = gen.generate(
        content=content,
        topic=f"Study Guide: {topic}",
        duration_target=300,  # 5 minutes
        style="educational"
    )
    
    print(f"\nPodcast generated!")
    print(f"  Title: {script.title}")
    print(f"  Duration: {script.total_duration:.1f}s")
    print(f"  Segments: {len(script.segments)}")
    
    # Export
    gen.export_script(script, output_path)
    print(f"\nSaved to: {output_path}")
    
    # Show preview
    print("\nPreview (first 3 segments):")
    for seg in script.segments[:3]:
        print(f"\n[{seg.speaker}]: {seg.text[:100]}...")
    
    return script


def create_flashcards_from_papers(papers_dir: str = "scraped_materials/dbe_papers"):
    """Create flashcards from exam papers using AI."""
    print("\n" + "="*70)
    print("CREATING FLASHCARDS FROM PAPERS")
    print("="*70)
    
    papers_path = Path(papers_dir)
    pdfs = list(papers_path.glob("*.pdf"))[:3]  # First 3 papers
    
    print(f"\nProcessing {len(pdfs)} papers...")
    
    scheduler = SM2Scheduler()
    card_count = 0
    
    for pdf in pdfs:
        print(f"\n  Processing: {pdf.name}")
        content = extract_pdf_text(str(pdf))
        
        if not content:
            continue
        
        # Use AI to generate questions
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel('gemini-2.5-flash')
            
            prompt = f"""
            Based on this exam paper content, generate 3 study flashcards.
            
            Content:
            {content[:2000]}
            
            Format each flashcard as:
            Q: [question]
            A: [answer]
            ---
            """
            
            response = model.generate_content(prompt)
            flashcards_text = response.text
            
            # Parse flashcards (simple parsing)
            cards = flashcards_text.split('---')
            
            for i, card_text in enumerate(cards):
                if 'Q:' in card_text and 'A:' in card_text:
                    lines = card_text.strip().split('\n')
                    question = ""
                    answer = ""
                    
                    for line in lines:
                        if line.startswith('Q:'):
                            question = line.replace('Q:', '').strip()
                        elif line.startswith('A:'):
                            answer = line.replace('A:', '').strip()
                    
                    if question and answer:
                        card = Flashcard(
                            id=f"{pdf.stem}_{card_count}",
                            front=question,
                            back=answer
                        )
                        scheduler.add_card(card)
                        card_count += 1
                        print(f"    Created flashcard: {question[:50]}...")
            
        except Exception as e:
            print(f"    Error generating flashcards: {e}")
    
    print(f"\n\nCreated {card_count} flashcards total")
    
    # Save flashcards
    flashcards_data = {
        'total': card_count,
        'cards': [
            {
                'id': card.id,
                'front': card.front,
                'back': card.back
            }
            for card in scheduler.cards.values()
        ]
    }
    
    with open("flashcards.json", "w", encoding="utf-8") as f:
        json.dump(flashcards_data, f, indent=2, ensure_ascii=False)
    
    print(f"Saved to: flashcards.json")
    
    return scheduler


def build_papers_database(papers_dir: str = "scraped_materials/dbe_papers"):
    """Build searchable database of all papers."""
    print("\n" + "="*70)
    print("BUILDING PAPERS DATABASE")
    print("="*70)
    
    papers_path = Path(papers_dir)
    pdfs = list(papers_path.glob("*.pdf"))
    
    print(f"\nIndexing {len(pdfs)} papers...")
    
    database = []
    
    for pdf in pdfs:
        # Parse filename
        name = pdf.stem
        parts = name.split('_')
        
        metadata = {
            'filename': pdf.name,
            'path': str(pdf),
            'subject': parts[0].replace('_', ' ') if len(parts) > 0 else 'Unknown',
            'year': int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else None,
            'paper': parts[2] if len(parts) > 2 else None,
            'is_memo': 'Memo' in name,
            'size_kb': pdf.stat().st_size / 1024
        }
        
        database.append(metadata)
        print(f"  Indexed: {metadata['subject']} {metadata['year']} {metadata['paper']}")
    
    # Save database
    with open("papers_database.json", "w", encoding="utf-8") as f:
        json.dump(database, f, indent=2)
    
    print(f"\nDatabase saved to: papers_database.json")
    print(f"Total papers: {len(database)}")
    
    # Statistics
    subjects = set(p['subject'] for p in database)
    years = set(p['year'] for p in database if p['year'])
    
    print(f"\nStatistics:")
    print(f"  Subjects: {len(subjects)}")
    print(f"  Years: {sorted(years, reverse=True)}")
    print(f"  Total size: {sum(p['size_kb'] for p in database):.1f} KB")
    
    return database


def main():
    """Main integration script."""
    print("="*70)
    print("UHAMBO AI ENGINE - PAPER INTEGRATION")
    print("="*70)
    print()
    print("This script integrates scraped DBE/NBT papers with Uhambo AI.")
    print()
    
    # Check if papers exist
    papers_dir = Path("scraped_materials/dbe_papers")
    if not papers_dir.exists():
        print("ERROR: No scraped papers found!")
        print("Run this first: python scrape_dbe_nbt.py")
        return
    
    pdfs = list(papers_dir.glob("*.pdf"))
    print(f"Found {len(pdfs)} papers in {papers_dir}")
    print()
    
    if len(pdfs) == 0:
        print("No PDFs found. Run the scraper first.")
        return
    
    # 1. Build database
    database = build_papers_database()
    
    # 2. Index with RAG
    rag = index_papers_with_rag()
    
    # 3. Generate sample podcast
    if len(pdfs) > 0:
        sample_paper = str(pdfs[0])
        generate_study_podcast(sample_paper, "sample_study_podcast.json")
    
    # 4. Create flashcards
    create_flashcards_from_papers()
    
    # Summary
    print("\n\n" + "="*70)
    print("INTEGRATION COMPLETE!")
    print("="*70)
    print()
    print("Generated files:")
    print("  - papers_database.json (searchable index)")
    print("  - sample_study_podcast.json (AI-generated podcast)")
    print("  - flashcards.json (AI-generated flashcards)")
    print()
    print("You can now:")
    print("  1. Query papers with RAG")
    print("  2. Generate study podcasts")
    print("  3. Create practice flashcards")
    print("  4. Build adaptive tests")
    print()
    print("Next steps:")
    print("  - Integrate into your Uhambo web app")
    print("  - Add to your database")
    print("  - Create student-facing features")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\nInterrupted by user.")
    except Exception as e:
        print(f"\n\nError: {e}")
        import traceback
        traceback.print_exc()
