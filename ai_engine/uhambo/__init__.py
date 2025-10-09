"""
Uhambo AI Engine - A comprehensive AI backend for intelligent learning.
"""

from .embedding import EmbeddingModel, RAGPipeline
from .sm2 import SM2Scheduler, Flashcard
from .irt import IRTModel, AdaptiveTest
from .tts import TTSPipeline
from .stochastic import StochasticSimulator
from .growth import GrowthModels
from .metrics import Metrics
from .api import UhamboAI

__version__ = "1.0.0"

__all__ = [
    "UhamboAI",
    "EmbeddingModel",
    "RAGPipeline",
    "SM2Scheduler",
    "Flashcard",
    "IRTModel",
    "AdaptiveTest",
    "TTSPipeline",
    "StochasticSimulator",
    "GrowthModels",
    "Metrics",
]
