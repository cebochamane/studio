# Uhambo AI Engine - Quick Start Guide

## Installation

```bash
# Install dependencies
pip install -r requirements.txt

# Or install as a package
pip install -e .
```

## Basic Usage

### Option 1: Unified API (Recommended)

```python
from uhambo import UhamboAI

# Initialize the AI engine
ai = UhamboAI()

# 1. RAG - Question Answering
documents = [
    "Python is a high-level programming language.",
    "Machine learning is a subset of AI.",
    "The NBT assesses university readiness."
]
ai.initialize_rag(documents)
answer = ai.query_rag("What is Python?")
print(answer)

# 2. Spaced Repetition
ai.add_flashcard("card1", "What is ML?", "Machine Learning")
due_cards = ai.get_due_flashcards()
ai.review_flashcard("card1", quality=5)

# 3. Adaptive Testing
items = [
    {"id": "q1", "content": "Easy question", "discrimination": 1.2, "difficulty": -1.0},
    {"id": "q2", "content": "Hard question", "discrimination": 1.5, "difficulty": 1.0},
]
ai.initialize_irt(items)
first_item = ai.start_adaptive_test("test1")
next_item = ai.submit_test_response("test1", first_item['item_id'], correct=True)

# 4. Analytics
exam_pred = ai.predict_exam_score(n_questions=50, success_probability=0.7, passing_score=35)
print(f"Pass probability: {exam_pred['pass_probability']:.1%}")

growth_forecast = ai.forecast_user_growth(
    months=np.array([0, 6, 12, 18, 24]),
    max_users=100000,
    growth_rate=0.4,
    inflection_point=12
)
```

### Option 2: Individual Modules

```python
from uhambo.embedding import RAGPipeline
from uhambo.sm2 import SM2Scheduler, Flashcard
from uhambo.irt import IRTModel, Item, AdaptiveTest
from uhambo.stochastic import StochasticSimulator
from uhambo.growth import GrowthModels

# Use individual modules as needed
rag = RAGPipeline()
scheduler = SM2Scheduler()
simulator = StochasticSimulator()
growth = GrowthModels()
```

## Module Overview

### 1. RAG (Retrieval-Augmented Generation)

```python
from uhambo.embedding import RAGPipeline

rag = RAGPipeline()
rag.index_documents(["doc1", "doc2", "doc3"])
answer, context = rag.query("question", top_k=3, return_context=True)
```

**Use cases:**
- Study material search
- Question answering
- Context-aware tutoring

### 2. SM-2 Spaced Repetition

```python
from uhambo.sm2 import SM2Scheduler, Flashcard

scheduler = SM2Scheduler()
card = Flashcard(id="1", front="Question", back="Answer")
scheduler.add_card(card)
scheduler.update_card("1", quality=5)  # quality: 0-5
due_cards = scheduler.get_due_cards()
```

**Use cases:**
- Flashcard scheduling
- Optimal review timing
- Learning retention optimization

### 3. IRT Adaptive Testing

```python
from uhambo.irt import IRTModel, Item, AdaptiveTest

items = [Item("q1", "Question", discrimination=1.5, difficulty=0.5)]
irt = IRTModel(items)
test = AdaptiveTest(irt, min_items=5, max_items=30)

item = test.start()
test.submit_response(item.id, correct=True)
results = test.get_results()
```

**Use cases:**
- NBT preparation
- Adaptive assessments
- Ability estimation

### 4. Stochastic Simulations

```python
from uhambo.stochastic import StochasticSimulator
import numpy as np

sim = StochasticSimulator()

# Memory retention
t = np.linspace(0, 30, 100)
mean, lower, upper = sim.memory_retention(t, lambda_mean=0.1)

# Exam prediction
results = sim.exam_score_prediction(
    n_questions=50,
    success_probability=0.7,
    passing_score=35
)

# Black-Scholes study value
bs = sim.black_scholes_study_value(S0=60, K=80, r=0.1, sigma=0.3, T=0.5)
```

**Use cases:**
- Learning outcome prediction
- Study intervention valuation
- Risk assessment

### 5. Growth Models

```python
from uhambo.growth import GrowthModels
import numpy as np

growth = GrowthModels()

# User growth forecast
t = np.linspace(0, 24, 100)
users = growth.logistic_growth(t, K=100000, r=0.5, t0=12)

# Viral coefficient
K = growth.viral_coefficient(invitations_per_user=5, conversion_rate=0.3)

# Retention analysis
retention = growth.power_law_retention(t, R0=1.0, alpha=0.05, beta=0.6)

# SIR adoption model
S, I, R = growth.sir_model(t, N=10000, beta=0.5, gamma=0.1)
```

**Use cases:**
- User acquisition forecasting
- Viral growth analysis
- Retention modeling
- LTV calculation

### 6. Evaluation Metrics

```python
from uhambo.metrics import Metrics

metrics = Metrics()

# Retrieval metrics
recall = metrics.recall_at_k(retrieved, relevant, k=5)
mrr = metrics.mrr(retrieved_lists, relevant_lists)

# QA metrics
f1 = metrics.f1_score(prediction, ground_truth)
em = metrics.exact_match(prediction, ground_truth)

# IRT metrics
rmse = metrics.irt_rmse(predicted_theta, true_theta)
```

## Running Examples

```bash
# Run comprehensive demo
python examples/demo.py

# Run tests
pytest tests/test_all_modules.py -v
```

## Integration with Uhambo App

### REST API Example (Flask)

```python
from flask import Flask, request, jsonify
from uhambo import UhamboAI

app = Flask(__name__)
ai = UhamboAI()

@app.route('/api/rag/query', methods=['POST'])
def rag_query():
    data = request.json
    answer = ai.query_rag(data['query'], top_k=data.get('top_k', 5))
    return jsonify({'answer': answer})

@app.route('/api/flashcards/due', methods=['GET'])
def get_due_cards():
    cards = ai.get_due_flashcards(limit=10)
    return jsonify({'cards': cards})

@app.route('/api/test/start', methods=['POST'])
def start_test():
    data = request.json
    item = ai.start_adaptive_test(data['test_id'])
    return jsonify(item)

@app.route('/api/analytics/exam-prediction', methods=['POST'])
def exam_prediction():
    data = request.json
    result = ai.predict_exam_score(
        n_questions=data['n_questions'],
        success_probability=data['success_probability'],
        passing_score=data['passing_score']
    )
    return jsonify(result)

if __name__ == '__main__':
    app.run(debug=True)
```

### GraphQL Example (Strawberry)

```python
import strawberry
from uhambo import UhamboAI

ai = UhamboAI()

@strawberry.type
class Query:
    @strawberry.field
    def rag_query(self, query: str, top_k: int = 5) -> str:
        return ai.query_rag(query, top_k=top_k)
    
    @strawberry.field
    def due_flashcards(self, limit: int = 10) -> list[dict]:
        return ai.get_due_flashcards(limit=limit)

@strawberry.type
class Mutation:
    @strawberry.mutation
    def review_flashcard(self, card_id: str, quality: int) -> dict:
        return ai.review_flashcard(card_id, quality)

schema = strawberry.Schema(query=Query, mutation=Mutation)
```

## Configuration

Create a `config.json` file:

```json
{
  "rag": {
    "method": "tfidf",
    "max_features": 5000
  },
  "tts": {
    "backend": "gtts",
    "sample_rate": 22050
  },
  "irt": {
    "min_items": 5,
    "max_items": 30,
    "se_threshold": 0.3
  }
}
```

Load configuration:

```python
import json
from uhambo import UhamboAI

with open('config.json') as f:
    config = json.load(f)

ai = UhamboAI(config=config)
```

## Performance Tips

1. **RAG**: Use sentence-transformers for better semantic search (requires more memory)
2. **IRT**: Pre-calibrate items with real data for better ability estimates
3. **Simulations**: Reduce `n_simulations` for faster results during development
4. **Caching**: Cache RAG embeddings and IRT calculations for repeated queries

## Troubleshooting

### Import Errors
```bash
# Make sure you're in the ai_engine directory
cd ai_engine
pip install -r requirements.txt
```

### Memory Issues
```python
# Use TF-IDF instead of sentence transformers
ai.initialize_rag(documents, method="tfidf")
```

### Slow Performance
```python
# Reduce simulation count
sim.exam_score_prediction(..., n_simulations=1000)  # instead of 10000
```

## Next Steps

- Read the full [README.md](README.md) for detailed documentation
- Explore individual module files for advanced features
- Check [examples/demo.py](examples/demo.py) for comprehensive examples
- Run tests with `pytest tests/`

## Support

For questions or issues, please refer to the module documentation or create an issue in the repository.
