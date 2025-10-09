# Uhambo AI Engine - Installation & Verification Guide

## ✅ Complete Implementation Checklist

### Core Modules (All Implemented ✓)

- [x] **embedding.py** - RAG with TF-IDF and sentence transformers
- [x] **sm2.py** - SM-2 spaced repetition algorithm
- [x] **irt.py** - IRT adaptive testing with 2PL model
- [x] **tts.py** - Text-to-speech pipeline
- [x] **stochastic.py** - Monte Carlo simulations
- [x] **growth.py** - Growth models and viral metrics
- [x] **metrics.py** - Evaluation metrics
- [x] **api.py** - Unified API wrapper

### Supporting Files (All Implemented ✓)

- [x] **__init__.py** - Package initialization
- [x] **requirements.txt** - Dependencies
- [x] **setup.py** - Package setup
- [x] **README.md** - Full documentation
- [x] **QUICKSTART.md** - Quick start guide
- [x] **IMPLEMENTATION_SUMMARY.md** - Implementation details
- [x] **.gitignore** - Git ignore rules

### Examples (All Implemented ✓)

- [x] **demo.py** - Comprehensive demonstration
- [x] **flask_integration.py** - REST API example

### Tests (All Implemented ✓)

- [x] **test_all_modules.py** - Comprehensive test suite

## Installation Steps

### Step 1: Navigate to AI Engine Directory

```bash
cd c:\Uhambo\studio\ai_engine
```

### Step 2: Create Virtual Environment (Recommended)

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# Linux/Mac
python3 -m venv venv
source venv/bin/activate
```

### Step 3: Install Dependencies

```bash
pip install -r requirements.txt
```

This will install:
- numpy>=1.24.0
- scipy>=1.10.0
- scikit-learn>=1.3.0
- sentence-transformers>=2.2.0
- gtts>=2.3.0
- pytest>=7.4.0

### Step 4: Install Package (Optional)

```bash
# Development mode (editable)
pip install -e .

# Or production mode
pip install .
```

### Step 5: Verify Installation

```bash
python -c "from uhambo import UhamboAI; print('✓ Installation successful!')"
```

## Quick Verification Tests

### Test 1: Import All Modules

```python
from uhambo import (
    UhamboAI,
    EmbeddingModel,
    RAGPipeline,
    SM2Scheduler,
    Flashcard,
    IRTModel,
    AdaptiveTest,
    TTSPipeline,
    StochasticSimulator,
    GrowthModels,
    Metrics
)
print("✓ All modules imported successfully")
```

### Test 2: Run Unit Tests

```bash
pytest tests/test_all_modules.py -v
```

Expected output: All tests should pass.

### Test 3: Run Demo

```bash
python examples/demo.py
```

This will run interactive demonstrations of all modules.

### Test 4: Test Unified API

```python
from uhambo import UhamboAI
import numpy as np

ai = UhamboAI()

# Test RAG
docs = ["Python is a programming language", "ML is AI"]
ai.initialize_rag(docs)
answer = ai.query_rag("What is Python?")
print(f"✓ RAG: {answer[:50]}...")

# Test SM-2
ai.add_flashcard("1", "Test Q", "Test A")
result = ai.review_flashcard("1", quality=5)
print(f"✓ SM-2: EF={result['easiness_factor']:.2f}")

# Test Analytics
exam = ai.predict_exam_score(50, 0.7, 35)
print(f"✓ Analytics: Pass prob={exam['pass_probability']:.1%}")

print("\n✓ All API tests passed!")
```

### Test 5: Test REST API (Optional)

```bash
# Install Flask first
pip install flask flask-cors

# Run API server
python examples/flask_integration.py
```

Then test endpoints:

```bash
# Health check
curl http://localhost:5000/api/health

# RAG query
curl -X POST http://localhost:5000/api/rag/query \
  -H "Content-Type: application/json" \
  -d '{"query": "What is Python?"}'
```

## Troubleshooting

### Issue: Import Errors

**Solution:**
```bash
# Make sure you're in the right directory
cd c:\Uhambo\studio\ai_engine

# Reinstall dependencies
pip install -r requirements.txt --force-reinstall
```

### Issue: sentence-transformers Installation Fails

**Solution:**
```bash
# The package will fall back to TF-IDF
# Or install manually:
pip install sentence-transformers --no-cache-dir
```

### Issue: scipy/numpy Errors

**Solution:**
```bash
# Update pip first
pip install --upgrade pip

# Install with specific versions
pip install numpy==1.24.0 scipy==1.10.0
```

### Issue: Module Not Found

**Solution:**
```bash
# Install in development mode
pip install -e .

# Or add to Python path
export PYTHONPATH="${PYTHONPATH}:c:\Uhambo\studio\ai_engine"
```

### Issue: Tests Failing

**Solution:**
```bash
# Install test dependencies
pip install pytest pytest-cov

# Run with verbose output
pytest tests/test_all_modules.py -v -s
```

## File Structure Verification

Run this to verify all files are present:

```python
import os

required_files = [
    'uhambo/__init__.py',
    'uhambo/api.py',
    'uhambo/embedding.py',
    'uhambo/sm2.py',
    'uhambo/irt.py',
    'uhambo/tts.py',
    'uhambo/stochastic.py',
    'uhambo/growth.py',
    'uhambo/metrics.py',
    'tests/test_all_modules.py',
    'examples/demo.py',
    'examples/flask_integration.py',
    'requirements.txt',
    'setup.py',
    'README.md',
    'QUICKSTART.md',
]

base_path = 'c:\\Uhambo\\studio\\ai_engine'
missing = []

for file in required_files:
    full_path = os.path.join(base_path, file)
    if not os.path.exists(full_path):
        missing.append(file)
    else:
        print(f"✓ {file}")

if missing:
    print(f"\n✗ Missing files: {missing}")
else:
    print("\n✓ All required files present!")
```

## Performance Benchmarks

Run these to verify performance:

```python
import time
import numpy as np
from uhambo import UhamboAI

ai = UhamboAI()

# Benchmark RAG
docs = ["Document " + str(i) for i in range(100)]
start = time.time()
ai.initialize_rag(docs)
print(f"RAG indexing (100 docs): {time.time()-start:.2f}s")

start = time.time()
ai.query_rag("test query")
print(f"RAG query: {time.time()-start:.3f}s")

# Benchmark simulations
sim = ai.simulator
start = time.time()
sim.exam_score_prediction(50, 0.7, 35, n_simulations=10000)
print(f"Exam simulation (10k): {time.time()-start:.2f}s")

# Benchmark growth models
growth = ai.growth
t = np.linspace(0, 24, 1000)
start = time.time()
growth.logistic_growth(t, K=100000, r=0.5, t0=12)
print(f"Logistic growth (1k points): {time.time()-start:.3f}s")
```

## Next Steps

After successful installation:

1. **Read Documentation**
   - `README.md` - Overview and architecture
   - `QUICKSTART.md` - Usage examples
   - `IMPLEMENTATION_SUMMARY.md` - Technical details

2. **Run Examples**
   ```bash
   python examples/demo.py
   ```

3. **Explore API**
   ```bash
   python examples/flask_integration.py
   ```

4. **Integrate with Uhambo App**
   - Use the unified `UhamboAI` API
   - Or use individual modules
   - See QUICKSTART.md for integration examples

5. **Customize**
   - Modify configuration in `api.py`
   - Extend modules as needed
   - Add custom generators for RAG

## Support & Documentation

- **Full Documentation**: See `README.md`
- **Quick Start**: See `QUICKSTART.md`
- **API Reference**: See docstrings in each module
- **Examples**: See `examples/` directory
- **Tests**: See `tests/` directory

## Deployment Checklist

Before deploying to production:

- [ ] Run all tests: `pytest tests/ -v`
- [ ] Verify all dependencies installed
- [ ] Configure production settings
- [ ] Set up monitoring/logging
- [ ] Configure API authentication
- [ ] Set up database for persistence
- [ ] Configure caching (Redis)
- [ ] Set up load balancing
- [ ] Configure CORS properly
- [ ] Set up SSL/TLS
- [ ] Configure rate limiting
- [ ] Set up backup strategy

## Success Criteria

✓ All modules import without errors
✓ All tests pass
✓ Demo runs successfully
✓ API server starts
✓ Performance benchmarks acceptable
✓ Documentation complete

## Congratulations!

Your Uhambo AI Engine is now fully installed and ready to use! 🎉

For questions or issues, refer to the documentation or check the inline comments in the code.
