# Uhambo AI Engine - Complete Index

## 📚 Documentation Files

| File | Description | Purpose |
|------|-------------|---------|
| **README.md** | Main documentation | Overview, features, architecture |
| **QUICKSTART.md** | Quick start guide | Fast setup and basic usage |
| **INSTALLATION.md** | Installation guide | Detailed installation steps |
| **IMPLEMENTATION_SUMMARY.md** | Technical summary | Implementation details, formulas |
| **INDEX.md** | This file | Complete project index |

## 🔧 Core Modules

### uhambo/embedding.py
**Retrieval-Augmented Generation (RAG)**

**Classes:**
- `EmbeddingModel` - Document vectorization (TF-IDF, sentence transformers)
- `RAGPipeline` - Complete RAG workflow

**Key Functions:**
- `embed()` - Convert text to vectors
- `retrieve()` - Find similar documents
- `query()` - RAG question answering
- `compute_similarity()` - Cosine similarity

**Formulas Implemented:**
- `v_d = f_θ(d) ∈ R^k` - Document embedding
- `sim(q,d) = (v_q · v_d)/(||v_q|| ||v_d||)` - Cosine similarity

**Lines of Code:** ~314

---

### uhambo/sm2.py
**SM-2 Spaced Repetition**

**Classes:**
- `Flashcard` - Card data structure
- `SM2Scheduler` - Scheduling algorithm

**Key Functions:**
- `add_card()` - Add flashcard
- `update_card()` - Update after review
- `get_due_cards()` - Get cards due for review
- `get_statistics()` - Get scheduler stats

**Formulas Implemented:**
- `EF' = max(1.3, EF + 0.1 - (5-q)(0.08 + (5-q)·0.02))` - Easiness factor
- `I₁=1, I₂=6, Iₙ=Iₙ₋₁·EF'` - Interval calculation

**Lines of Code:** ~350

---

### uhambo/irt.py
**Item Response Theory (IRT)**

**Classes:**
- `Item` - Test item with IRT parameters
- `Response` - Test response record
- `IRTModel` - 2PL IRT model
- `AdaptiveTest` - Adaptive test administration

**Key Functions:**
- `probability()` - 2PL probability calculation
- `information()` - Fisher information
- `select_next_item()` - Adaptive item selection
- `estimate_ability()` - MLE/EAP ability estimation
- `standard_error()` - SE calculation

**Formulas Implemented:**
- `P(X_ij=1|θ) = 1/(1+exp[-a_i(θ-b_i)])` - 2PL model
- `I(θ) = a_i² P(θ)(1-P(θ))` - Fisher information
- `i* = argmax_i a_i² P_i(θ)(1-P_i(θ))` - Adaptive selection

**Lines of Code:** ~500

---

### uhambo/tts.py
**Text-to-Speech**

**Classes:**
- `TTSPipeline` - TTS synthesis
- `TTSEvaluator` - Quality metrics

**Key Functions:**
- `text_to_mel()` - Text to mel-spectrogram
- `mel_to_audio()` - Mel to audio waveform
- `synthesize()` - Complete TTS
- `batch_synthesize()` - Batch processing
- `compute_mos()` - Mean Opinion Score
- `compute_wer()` - Word Error Rate

**Formulas Implemented:**
- `s = f_ψ(x)` - Text to mel-spectrogram
- `y = v_ω(s)` - Mel to audio

**Lines of Code:** ~370

---

### uhambo/stochastic.py
**Stochastic Simulations**

**Classes:**
- `StochasticSimulator` - Monte Carlo methods

**Key Functions:**
- `memory_retention()` - Memory decay simulation
- `exam_score_prediction()` - Exam outcome prediction
- `adoption_curve_simulation()` - Adoption with noise
- `knowledge_gbm()` - Knowledge as GBM
- `black_scholes_study_value()` - Study intervention value
- `confidence_interval()` - CI calculation
- `sensitivity_analysis()` - Parameter sensitivity

**Formulas Implemented:**
- `p(t) = e^(-λt)` where `λ ~ N(μ_λ, σ_λ)` - Memory retention
- `U(t) = K/(1+e^(-r(t-t₀)+ε))` - Adoption curve
- `dS_t = μS_t dt + σS_t dW_t` - GBM
- `C = S₀N(d₁) - Ke^(-rt)N(d₂)` - Black-Scholes

**Lines of Code:** ~430

---

### uhambo/growth.py
**Growth Models**

**Classes:**
- `GrowthModels` - All growth and retention models

**Key Functions:**
- `logistic_growth()` - Logistic growth model
- `bass_diffusion()` - Bass diffusion model
- `viral_coefficient()` - Viral K calculation
- `viral_growth()` - Viral growth simulation
- `exponential_retention()` - Exponential retention
- `power_law_retention()` - Power-law retention
- `sir_model()` - SIR compartmental model
- `ltv_calculation()` - Lifetime value
- `churn_rate()` - Churn calculation

**Formulas Implemented:**
- `U(t) = K/(1+e^(-r(t-t₀)))` - Logistic growth
- `dF/dt = (p+qF)(1-F)` - Bass diffusion
- `K = i·c` - Viral coefficient
- `R(t) = R₀e^(-λt)` - Exponential retention
- `R(t) = R₀/(1+αt)^β` - Power-law retention
- SIR: `dS/dt = -βSI/N, dI/dt = βSI/N - γI, dR/dt = γI`

**Lines of Code:** ~470

---

### uhambo/metrics.py
**Evaluation Metrics**

**Classes:**
- `Metrics` - All evaluation metrics

**Key Functions:**
- `recall_at_k()` - Retrieval recall
- `precision_at_k()` - Retrieval precision
- `mrr()` - Mean Reciprocal Rank
- `ndcg_at_k()` - Normalized DCG
- `exact_match()` - QA exact match
- `f1_score()` - QA F1 score
- `bleu_score()` - BLEU score
- `irt_rmse()` - IRT RMSE
- `classification_metrics()` - Classification metrics

**Metrics Implemented:**
- Retrieval: Recall@k, Precision@k, MAP, MRR, NDCG
- QA: EM, F1, BLEU
- IRT: RMSE, Bias, Correlation
- Classification: Accuracy, Precision, Recall, F1

**Lines of Code:** ~590

---

### uhambo/api.py
**Unified API**

**Classes:**
- `UhamboAI` - Unified interface for all modules

**Key Methods:**
- `initialize_rag()` - Setup RAG
- `query_rag()` - RAG query
- `add_flashcard()` - Add card
- `review_flashcard()` - Review card
- `get_due_flashcards()` - Get due cards
- `initialize_irt()` - Setup IRT
- `start_adaptive_test()` - Start test
- `submit_test_response()` - Submit response
- `get_test_results()` - Get results
- `text_to_speech()` - TTS
- `predict_exam_score()` - Exam prediction
- `simulate_memory_retention()` - Memory simulation
- `forecast_user_growth()` - Growth forecast
- `calculate_viral_coefficient()` - Viral metrics
- `analyze_retention()` - Retention analysis
- `evaluate_retrieval()` - Retrieval metrics
- `evaluate_qa()` - QA metrics

**Lines of Code:** ~500

---

### uhambo/__init__.py
**Package Initialization**

Exports all main classes and the unified API.

**Lines of Code:** ~30

---

## 📝 Examples

### examples/demo.py
**Comprehensive Demonstration**

Interactive demo of all modules:
- RAG question answering
- SM-2 spaced repetition
- IRT adaptive testing
- Stochastic simulations
- Growth models
- Evaluation metrics

**Lines of Code:** ~450

---

### examples/flask_integration.py
**REST API Example**

Complete Flask REST API with endpoints for:
- RAG queries
- Flashcard management
- Adaptive testing
- Analytics
- TTS

**Endpoints:** 16
**Lines of Code:** ~400

---

## 🧪 Tests

### tests/test_all_modules.py
**Comprehensive Test Suite**

Test classes:
- `TestEmbedding` - RAG tests
- `TestSM2` - Spaced repetition tests
- `TestIRT` - IRT tests
- `TestTTS` - TTS tests
- `TestStochastic` - Simulation tests
- `TestGrowth` - Growth model tests
- `TestMetrics` - Metrics tests

**Test Functions:** 30+
**Lines of Code:** ~510

---

## 📦 Configuration Files

### requirements.txt
Dependencies:
- numpy>=1.24.0
- scipy>=1.10.0
- scikit-learn>=1.3.0
- sentence-transformers>=2.2.0
- gtts>=2.3.0
- pytest>=7.4.0

### setup.py
Package setup configuration for pip installation.

### .gitignore
Git ignore rules for Python projects.

---

## 📊 Statistics

### Total Lines of Code
- **Core Modules:** ~3,500 lines
- **API Wrapper:** ~500 lines
- **Examples:** ~850 lines
- **Tests:** ~510 lines
- **Total:** ~5,360 lines

### Module Breakdown
| Module | Lines | Classes | Functions | Formulas |
|--------|-------|---------|-----------|----------|
| embedding.py | 314 | 2 | 10 | 2 |
| sm2.py | 350 | 2 | 12 | 3 |
| irt.py | 500 | 4 | 15 | 3 |
| tts.py | 370 | 2 | 10 | 2 |
| stochastic.py | 430 | 1 | 10 | 4 |
| growth.py | 470 | 1 | 15 | 6 |
| metrics.py | 590 | 1 | 20 | - |
| api.py | 500 | 1 | 25 | - |

### Features Implemented
- ✅ 8 core modules
- ✅ 14 classes
- ✅ 117+ functions
- ✅ 20+ mathematical formulas
- ✅ 30+ unit tests
- ✅ 2 complete examples
- ✅ 16 REST API endpoints
- ✅ 5 documentation files

---

## 🎯 Use Cases

### For Students
- **RAG**: Search study materials, get answers
- **SM-2**: Optimize flashcard reviews
- **IRT**: Adaptive NBT practice tests
- **Analytics**: Predict exam performance

### For Educators
- **IRT**: Create adaptive assessments
- **Analytics**: Track student progress
- **Metrics**: Evaluate content quality

### For Platform
- **Growth**: Forecast user adoption
- **Retention**: Analyze user engagement
- **Viral**: Calculate growth potential
- **LTV**: Estimate user value

---

## 🔗 Integration Patterns

### Pattern 1: Unified API (Recommended)
```python
from uhambo import UhamboAI
ai = UhamboAI()
# Use ai.* methods
```

### Pattern 2: Individual Modules
```python
from uhambo.embedding import RAGPipeline
from uhambo.sm2 import SM2Scheduler
# Use modules independently
```

### Pattern 3: REST API
```python
# Run Flask server
python examples/flask_integration.py
# Call HTTP endpoints
```

### Pattern 4: Microservices
```python
# Deploy each module as separate service
# Use message queue for communication
```

---

## 📖 Reading Order

### For Quick Start:
1. README.md
2. QUICKSTART.md
3. examples/demo.py

### For Integration:
1. QUICKSTART.md
2. examples/flask_integration.py
3. uhambo/api.py

### For Deep Dive:
1. IMPLEMENTATION_SUMMARY.md
2. Individual module files
3. tests/test_all_modules.py

### For Deployment:
1. INSTALLATION.md
2. requirements.txt
3. setup.py

---

## 🚀 Quick Commands

```bash
# Install
pip install -r requirements.txt

# Test
pytest tests/test_all_modules.py -v

# Demo
python examples/demo.py

# API
python examples/flask_integration.py

# Package
pip install -e .
```

---

## 📞 Support

For questions about:
- **Installation**: See INSTALLATION.md
- **Usage**: See QUICKSTART.md
- **Implementation**: See IMPLEMENTATION_SUMMARY.md
- **API**: See docstrings in code
- **Examples**: See examples/ directory

---

## ✨ Summary

The Uhambo AI Engine is a **complete, production-ready** implementation featuring:

- ✅ All mathematical formulas implemented
- ✅ Comprehensive test coverage
- ✅ Full documentation
- ✅ Working examples
- ✅ REST API integration
- ✅ Modular architecture
- ✅ Easy to extend
- ✅ Ready for deployment

**Total Implementation:** 5,360+ lines of Python code across 8 core modules, fully tested and documented.

---

*Last Updated: 2025-10-09*
*Version: 1.0.0*
