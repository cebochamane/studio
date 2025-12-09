"""
Setup RAG for South African Curriculum

This script sets up a RAG system using:
- Open-source embeddings (BAAI/bge-small-en-v1.5)
- Local vector store (FAISS)
- No API keys needed
- Zero licensing costs

Works immediately - no training required!
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from pathlib import Path
import json
from typing import List
from uhambo import RAGPipeline


def setup_sa_curriculum_rag():
    """Setup RAG system for SA curriculum."""
    print("="*70)
    print("SETUP SA CURRICULUM RAG")
    print("="*70)
    print()
    print("Using open-source components:")
    print("  - Embeddings: BAAI/bge-small-en-v1.5 (free)")
    print("  - Vector Store: FAISS (free)")
    print("  - No API keys needed!")
    print()
    
    # Check if scraped materials exist
    materials_dir = Path("scraped_materials")
    
    if not materials_dir.exists():
        print("ERROR: No scraped materials found!")
        print("Run this first: python scrape_dbe_nbt_v2.py")
        return None
    
    # Initialize RAG
    print("Initializing RAG pipeline...")
    rag = RAGPipeline()
    
    # Load curriculum documents
    print("\nLoading curriculum documents...")
    documents = []
    
    # Load DBE papers
    dbe_dir = materials_dir / "dbe_papers"
    if dbe_dir.exists():
        pdfs = list(dbe_dir.glob("*.pdf"))
        print(f"Found {len(pdfs)} DBE papers")
        
        # Extract text from PDFs
        try:
            import PyPDF2
            
            for pdf in pdfs[:10]:  # Start with first 10
                print(f"  Processing: {pdf.name}")
                try:
                    with open(pdf, 'rb') as f:
                        reader = PyPDF2.PdfReader(f)
                        text = ""
                        for page in reader.pages:
                            text += page.extract_text() + "\n"
                        
                        if text.strip():
                            documents.append({
                                'text': text,
                                'source': pdf.name,
                                'type': 'dbe_paper'
                            })
                except Exception as e:
                    print(f"    Error: {e}")
        
        except ImportError:
            print("  PyPDF2 not installed. Run: pip install PyPDF2")
    
    # For demo, add some sample curriculum content
    sample_curriculum = [
        {
            'text': """
            Mathematics Grade 12 - Calculus
            
            Differentiation:
            The derivative of a function f(x) represents the rate of change.
            
            Basic rules:
            - Power rule: d/dx(x^n) = nx^(n-1)
            - Sum rule: d/dx(f+g) = f' + g'
            - Product rule: d/dx(fg) = f'g + fg'
            - Chain rule: d/dx(f(g(x))) = f'(g(x)) * g'(x)
            
            Example: Find f'(x) if f(x) = 3x^2 + 2x - 5
            Solution: f'(x) = 6x + 2
            """,
            'source': 'CAPS Mathematics Grade 12',
            'type': 'curriculum'
        },
        {
            'text': """
            Physical Sciences Grade 12 - Electricity
            
            Ohm's Law: V = IR
            Where:
            - V = Voltage (Volts)
            - I = Current (Amperes)
            - R = Resistance (Ohms)
            
            Power: P = VI = I^2R = V^2/R
            
            Series circuits:
            - Current is the same throughout
            - Voltage divides across components
            - Total resistance: R_total = R1 + R2 + R3
            
            Parallel circuits:
            - Voltage is the same across components
            - Current divides
            - 1/R_total = 1/R1 + 1/R2 + 1/R3
            """,
            'source': 'CAPS Physical Sciences Grade 12',
            'type': 'curriculum'
        },
        {
            'text': """
            Life Sciences Grade 12 - Genetics
            
            DNA Structure:
            - Double helix
            - Complementary base pairing: A-T, G-C
            - Sugar-phosphate backbone
            
            DNA Replication:
            1. Helix unwinds
            2. DNA polymerase adds nucleotides
            3. Semi-conservative replication
            
            Protein Synthesis:
            1. Transcription: DNA → mRNA
            2. Translation: mRNA → Protein
            3. Ribosomes read codons
            4. tRNA brings amino acids
            """,
            'source': 'CAPS Life Sciences Grade 12',
            'type': 'curriculum'
        }
    ]
    
    documents.extend(sample_curriculum)
    
    # Index documents
    print(f"\nIndexing {len(documents)} documents...")
    
    doc_texts = [doc['text'] for doc in documents]
    rag.index_documents(doc_texts)
    
    print("Indexing complete!")
    
    # Save metadata
    metadata = {
        'total_documents': len(documents),
        'sources': list(set(doc['source'] for doc in documents)),
        'types': list(set(doc['type'] for doc in documents))
    }
    
    with open("rag_metadata.json", "w") as f:
        json.dump(metadata, f, indent=2)
    
    # Test queries
    print("\n" + "="*70)
    print("TESTING RAG SYSTEM")
    print("="*70)
    
    test_questions = [
        "What is the power rule for differentiation?",
        "Explain Ohm's Law",
        "What is DNA replication?",
        "How do you find the derivative of x^2?"
    ]
    
    for question in test_questions:
        print(f"\nQuestion: {question}")
        answer = rag.query(question)
        print(f"Answer: {answer[:200]}...")
    
    print("\n" + "="*70)
    print("RAG SETUP COMPLETE!")
    print("="*70)
    print()
    print("Your SA Curriculum RAG is ready!")
    print()
    print("Usage:")
    print("  from uhambo import RAGPipeline")
    print("  rag = RAGPipeline()")
    print("  answer = rag.query('Your question here')")
    print()
    print("Cost: $0 (runs locally, no API keys)")
    print()
    
    return rag


if __name__ == "__main__":
    try:
        setup_sa_curriculum_rag()
    except KeyboardInterrupt:
        print("\n\nInterrupted by user.")
    except Exception as e:
        print(f"\n\nError: {e}")
        import traceback
        traceback.print_exc()
