import os
import sys
from pathlib import Path
import faiss
import numpy as np
from sentence_transformers import SentenceTransformer

# Test if required packages are installed
try:
    import pdfplumber
    import pytesseract
    from PIL import Image
    import fitz  # pymupdf
    print("✅ All required packages are installed")
except ImportError as e:
    print(f"❌ Missing package: {e.name}")
    print("Please install it using: pip install", e.name)
    sys.exit(1)

# Test FAISS and sentence-transformers
try:
    # Test embedding model
    print("\n🔍 Testing embedding model...")
    model = SentenceTransformer('all-MiniLM-L6-v2')
    test_embeddings = model.encode(["This is a test sentence"])
    print(f"✅ Embedding model works! (Vector size: {test_embeddings.shape[1]})")
    
    # Test FAISS
    print("\n🔍 Testing FAISS...")
    d = test_embeddings.shape[1]
    index = faiss.IndexFlatL2(d)
    index.add(test_embeddings.astype('float32'))
    print("✅ FAISS index created successfully!")
    
except Exception as e:
    print(f"❌ Error during model/FAISS test: {str(e)}")
    sys.exit(1)

# Test Tesseract OCR
print("\n🔍 Testing Tesseract OCR...")
try:
    pytesseract.get_tesseract_version()
    print("✅ Tesseract is installed and accessible")
except Exception as e:
    print("❌ Tesseract not found. Please install it from https://github.com/UB-Mannheim/tesseract/wiki")
    print("Make sure to add it to your system PATH")

# Check directory structure
print("\n📁 Checking directory structure...")
required_dirs = ["data/pdfs", "data/text", "data/index"]
for dir_path in required_dirs:
    path = Path(dir_path)
    if path.exists():
        print(f"✅ Directory exists: {dir_path}")
    else:
        print(f"⚠️  Directory missing: {dir_path}")
        path.mkdir(parents=True, exist_ok=True)
        print(f"   Created: {dir_path}")

print("\n🎉 Setup test completed!")
print("\nNext steps:")
print("1. Place your PDFs in the 'data/pdfs' directory")
print("2. Run 'python build_corpus.py' to extract text")
print("3. Run 'python build_index.py' to create the search index")
