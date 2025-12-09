"""
Uhambo AI Engine - A comprehensive AI backend for intelligent learning.
"""

from .embedding import EmbeddingModel, RAGPipeline
from .sm2 import SM2Scheduler, Flashcard
from .irt import IRTModel, AdaptiveTest, Item
from .tts import TTSPipeline
from .stochastic import StochasticSimulator
from .growth import GrowthModels
from .metrics import Metrics
from .podcast import PodcastGenerator, PodcastScript, PodcastSegment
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
    "Item",
    "TTSPipeline",
    "StochasticSimulator",
    "GrowthModels",
    "Metrics",
    "PodcastGenerator",
    "PodcastScript",
    "PodcastSegment",
]
