# Uhambo AI Engine

A comprehensive AI backend for the Uhambo study app, combining multiple AI techniques for enhanced learning.

## Features

- **RAG (Retrieval-Augmented Generation)**: Semantic search and context-aware answer generation
- **SM-2 Spaced Repetition**: Intelligent flashcard scheduling based on the SuperMemo 2 algorithm
- **IRT Adaptive Testing**: Item Response Theory for NBT preparation with adaptive question selection
- **Text-to-Speech**: TTS pipeline for audio generation
- **Stochastic Simulations**: Monte Carlo methods for retention modeling and exam predictions
- **Growth Models**: Logistic growth, Bass diffusion, viral metrics, and SIR models

## Installation

```bash
pip install -r requirements.txt
```

## Quick Start

```python
from uhambo.embedding import EmbeddingModel
from uhambo.sm2 import SM2Scheduler
from uhambo.irt import IRTModel
from uhambo.tts import TTSPipeline
from uhambo.stochastic import StochasticSimulator
from uhambo.growth import GrowthModels

# Initialize components
embedding_model = EmbeddingModel()
scheduler = SM2Scheduler()
irt_model = IRTModel()
tts = TTSPipeline()
simulator = StochasticSimulator()
growth = GrowthModels()
```

## Module Overview

### `embedding.py` - RAG Implementation
- Document embedding using sentence transformers or TF-IDF
- Cosine similarity-based retrieval
- Context-aware answer generation

### `sm2.py` - Spaced Repetition
- SM-2 algorithm implementation
- Flashcard scheduling with easiness factors
- Adaptive interval calculation

### `irt.py` - Adaptive Testing
- Two-parameter logistic IRT model
- Fisher information-based item selection
- Maximum likelihood ability estimation

### `tts.py` - Text-to-Speech
- Text to mel-spectrogram conversion
- Vocoder integration
- MOS and WER evaluation stubs

### `stochastic.py` - Simulations
- Memory retention modeling
- Exam score prediction via Monte Carlo
- Adoption curve simulations

### `growth.py` - Growth Analytics
- Logistic growth models
- Bass diffusion model
- Viral coefficient calculations
- SIR compartmental models
- Retention curves (exponential and power-law)

### `metrics.py` - Evaluation
- Retrieval metrics (Recall@k, MRR)
- QA metrics (F1, EM)
- Retention curve analysis
- IRT RMSE calculation

## Testing

```bash
pytest tests/
```

## Architecture

The package is structured as follows:

```
ai_engine/
├── uhambo/
│   ├── __init__.py
│   ├── embedding.py
│   ├── sm2.py
│   ├── irt.py
│   ├── tts.py
│   ├── stochastic.py
│   ├── growth.py
│   └── metrics.py
├── tests/
│   └── test_*.py
├── requirements.txt
└── README.md
```

## License

MIT
