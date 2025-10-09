# 🚀 Getting Started with Uhambo AI Engine

## Welcome!

This guide will get you up and running with the Uhambo AI Engine in **5 minutes**.

---

## Step 1: Install (1 minute)

```bash
cd c:\Uhambo\studio\ai_engine
pip install -r requirements.txt
```

---

## Step 2: Verify (1 minute)

```bash
python verify_installation.py
```

You should see: ✅ **SUCCESS! All components are working correctly!**

---

## Step 3: Try It Out (3 minutes)

### Option A: Interactive Demo

```bash
python examples/demo.py
```

This runs an interactive demonstration of all features.

### Option B: Quick Code Test

Create a file `test_ai.py`:

```python
from uhambo import UhamboAI
import numpy as np

# Initialize
ai = UhamboAI()

# 1. RAG - Question Answering
print("1. Testing RAG...")
documents = [
    "Python is a high-level programming language.",
    "Machine learning is a subset of AI.",
    "The NBT assesses university readiness in South Africa."
]
ai.initialize_rag(documents)
answer = ai.query_rag("What is the NBT?")
print(f"Answer: {answer}\n")

# 2. Spaced Repetition
print("2. Testing Spaced Repetition...")
ai.add_flashcard("card1", "What is ML?", "Machine Learning")
result = ai.review_flashcard("card1", quality=5)
print(f"Flashcard reviewed! Next review in {result['interval']} days\n")

# 3. Adaptive Testing
print("3. Testing Adaptive Testing...")
items = [
    {"id": "q1", "content": "Easy question", "discrimination": 1.2, "difficulty": -1.0},
    {"id": "q2", "content": "Medium question", "discrimination": 1.5, "difficulty": 0.0},
    {"id": "q3", "content": "Hard question", "discrimination": 1.3, "difficulty": 1.0},
]
ai.initialize_irt(items)
first_item = ai.start_adaptive_test("test1", min_items=2, max_items=3)
print(f"First test item: {first_item['content']}\n")

# 4. Exam Prediction
print("4. Testing Exam Prediction...")
exam_pred = ai.predict_exam_score(
    n_questions=50,
    success_probability=0.7,
    passing_score=35
)
print(f"Predicted pass probability: {exam_pred['pass_probability']:.1%}")
print(f"Expected score: {exam_pred['mean_score']:.1f} ± {exam_pred['std_score']:.1f}\n")

# 5. Growth Forecast
print("5. Testing Growth Forecast...")
growth = ai.forecast_user_growth(
    months=np.array([0, 6, 12, 18, 24]),
    max_users=100000,
    growth_rate=0.4,
    inflection_point=12
)
print(f"User forecast:")
for month, users in zip(growth['months'], growth['users']):
    print(f"  Month {month:2d}: {users:8.0f} users")

print("\n✅ All tests completed successfully!")
```

Run it:

```bash
python test_ai.py
```

---

## What You Just Did

You successfully:
- ✅ Installed the AI engine
- ✅ Verified all components work
- ✅ Tested RAG question answering
- ✅ Tested spaced repetition
- ✅ Tested adaptive testing
- ✅ Tested analytics and predictions

---

## Next Steps

### Learn More

1. **Read the Quick Start Guide**
   ```bash
   # Open QUICKSTART.md
   ```
   Learn all features with examples

2. **Explore the API**
   ```bash
   python examples/flask_integration.py
   ```
   Start the REST API server

3. **Run Full Demo**
   ```bash
   python examples/demo.py
   ```
   Interactive demonstration of all modules

4. **Read Documentation**
   - `README.md` - Full overview
   - `INDEX.md` - Complete reference
   - `IMPLEMENTATION_SUMMARY.md` - Technical details

### Integration Patterns

#### Pattern 1: Unified API (Easiest)
```python
from uhambo import UhamboAI
ai = UhamboAI()
# Use ai.* methods
```

#### Pattern 2: Individual Modules
```python
from uhambo.embedding import RAGPipeline
from uhambo.sm2 import SM2Scheduler
from uhambo.irt import IRTModel
# Use modules independently
```

#### Pattern 3: REST API
```bash
python examples/flask_integration.py
# Call HTTP endpoints from any language
```

---

## Common Use Cases

### For Study App Features

**1. Smart Search**
```python
ai.initialize_rag(study_materials)
answer = ai.query_rag(student_question)
```

**2. Flashcard System**
```python
ai.add_flashcard(id, question, answer)
due_cards = ai.get_due_flashcards(limit=10)
ai.review_flashcard(card_id, quality_rating)
```

**3. NBT Practice Tests**
```python
ai.initialize_irt(nbt_questions)
test_item = ai.start_adaptive_test(student_id)
next_item = ai.submit_test_response(student_id, item_id, correct)
results = ai.get_test_results(student_id)
```

**4. Performance Analytics**
```python
# Predict exam outcomes
prediction = ai.predict_exam_score(50, 0.7, 35)

# Forecast user growth
growth = ai.forecast_user_growth(months, 100000, 0.4, 12)

# Analyze retention
retention = ai.analyze_retention(days, model="power_law")
```

---

## Troubleshooting

### Problem: Import errors
**Solution:**
```bash
pip install -r requirements.txt --force-reinstall
```

### Problem: Tests failing
**Solution:**
```bash
cd c:\Uhambo\studio\ai_engine
python verify_installation.py
```

### Problem: Module not found
**Solution:**
```bash
pip install -e .
```

### Still having issues?
See `INSTALLATION.md` for detailed troubleshooting.

---

## Quick Reference

### Key Files
- `uhambo/api.py` - Unified API (start here)
- `examples/demo.py` - Full demonstration
- `examples/flask_integration.py` - REST API
- `tests/test_all_modules.py` - Test suite

### Key Commands
```bash
# Install
pip install -r requirements.txt

# Verify
python verify_installation.py

# Demo
python examples/demo.py

# API
python examples/flask_integration.py

# Tests
pytest tests/test_all_modules.py -v
```

### Key Imports
```python
from uhambo import UhamboAI  # Unified API
from uhambo.embedding import RAGPipeline
from uhambo.sm2 import SM2Scheduler
from uhambo.irt import IRTModel, AdaptiveTest
from uhambo.stochastic import StochasticSimulator
from uhambo.growth import GrowthModels
from uhambo.metrics import Metrics
```

---

## Features at a Glance

| Feature | Module | Use Case |
|---------|--------|----------|
| **Smart Search** | RAG | Answer questions from study materials |
| **Flashcards** | SM-2 | Optimize review scheduling |
| **Adaptive Tests** | IRT | NBT practice with ability tracking |
| **Text-to-Speech** | TTS | Audio for accessibility |
| **Exam Prediction** | Stochastic | Predict test outcomes |
| **Memory Models** | Stochastic | Track learning retention |
| **Growth Forecast** | Growth | Predict user adoption |
| **Viral Metrics** | Growth | Calculate growth potential |
| **Retention Analysis** | Growth | Analyze user engagement |
| **Quality Metrics** | Metrics | Evaluate system performance |

---

## 🎉 You're Ready!

You now have a fully functional AI engine for your study app. Start building amazing features!

### Need Help?
- 📖 Read `QUICKSTART.md` for detailed examples
- 🔍 Check `INDEX.md` for complete reference
- 🧪 Run `python examples/demo.py` for interactive demo
- 🌐 Start `python examples/flask_integration.py` for API

### Happy Coding! 🚀

---

*For complete documentation, see README.md*
