"""Configuration settings for NSC Tutor project."""
from pathlib import Path

# Base directories
BASE_DIR = Path(__file__).parent.parent
DATA_DIR = BASE_DIR / 'data'
CORPUS_DIR = BASE_DIR / 'corpus'
SCRIPTS_DIR = BASE_DIR / 'scripts'

# Subject configuration
SUBJECTS = {
    'mathematics': {
        'name': 'Mathematics',
        'grades': [10, 11, 12],
        'papers': ['P1', 'P2'],
        'topics': [
            'algebra', 'functions', 'trigonometry', 'geometry',
            'calculus', 'series', 'probability', 'statistics', 'vectors'
        ]
    },
    'physical_sciences': {
        'name': 'Physical Sciences',
        'grades': [10, 11, 12],
        'papers': ['P1', 'P2'],
        'topics': [
            'mechanics', 'energy', 'waves', 'electricity',
            'magnetism', 'matter', 'chemical_change', 'organic_chemistry'
        ]
    },
    'accounting': {
        'name': 'Accounting',
        'grades': [10, 11, 12],
        'papers': ['P1', 'P2'],
        'topics': [
            'journals', 'trial_balance', 'adjustments', 'financial_statements',
            'cash_flow', 'cost_accounting', 'analysis', 'ethics'
        ]
    },
    'life_sciences': {
        'name': 'Life Sciences',
        'grades': [10, 11, 12],
        'papers': ['P1', 'P2'],
        'topics': [
            'dna', 'genetics', 'evolution', 'human_biology',
            'homeostasis', 'photosynthesis', 'ecology', 'biodiversity'
        ]
    },
    'it': {
        'name': 'Information Technology',
        'grades': [10, 11, 12],
        'papers': ['P1', 'P2'],
        'topics': [
            'programming', 'databases', 'networking', 'web_development',
            'system_analysis', 'data_structures', 'algorithms'
        ]
    }
}

# RAG Configuration
RAG_CONFIG = {
    'chunk_size': 500,
    'chunk_overlap': 50,
    'embedding_model': 'BAAI/bge-small-en-v1.5',
    'top_k': 5
}

# Model Configuration
MODEL_CONFIG = {
    'base_model': 'mistralai/Mistral-7B-Instruct-v0.3',
    'lora_rank': 8,
    'lora_alpha': 16,
    'lora_dropout': 0.05,
    'batch_size': 4,
    'learning_rate': 2e-5,
    'num_train_epochs': 3,
    'max_seq_length': 4096
}

# Evaluation
EVAL_CONFIG = {
    'test_years': [2024],  # Hold out these years for testing
    'metrics': ['accuracy', 'bleu', 'rouge', 'exact_match'],
    'passing_threshold': 0.8
}

# Create necessary directories
for path in [DATA_DIR, CORPUS_DIR, SCRIPTS_DIR]:
    path.mkdir(parents=True, exist_ok=True)

# Create subject directories
for subject in SUBJECTS.values():
    for grade in subject['grades']:
        for paper in subject['papers']:
            path = CORPUS_DIR / subject['name'].lower().replace(' ', '_') / f'grade_{grade}' / paper
            path.mkdir(parents=True, exist_ok=True)

# Create data subdirectories
for subdir in ['raw', 'processed', 'chunks', 'embeddings', 'models']:
    (DATA_DIR / subdir).mkdir(exist_ok=True)

# Create evaluation directories
for subdir in ['results', 'predictions', 'metrics']:
    (DATA_DIR / 'eval' / subdir).mkdir(parents=True, exist_ok=True)
