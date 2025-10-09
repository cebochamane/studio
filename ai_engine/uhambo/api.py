"""
API Wrapper for Uhambo AI Engine

Provides a simple, unified interface for all AI engine components.
"""

from typing import List, Dict, Optional, Tuple, Any
import numpy as np
from datetime import datetime

from .embedding import EmbeddingModel, RAGPipeline
from .sm2 import SM2Scheduler, Flashcard
from .irt import IRTModel, AdaptiveTest, Item, Response
from .tts import TTSPipeline
from .stochastic import StochasticSimulator
from .growth import GrowthModels
from .metrics import Metrics


class UhamboAI:
    """
    Unified API for the Uhambo AI Engine.
    
    This class provides a simple interface to all AI engine components,
    making it easy to integrate with the Uhambo application.
    """
    
    def __init__(self, config: Optional[Dict] = None):
        """
        Initialize the Uhambo AI Engine.
        
        Args:
            config: Optional configuration dictionary
        """
        self.config = config or {}
        
        # Initialize components
        self.rag = None
        self.scheduler = SM2Scheduler()
        self.irt_model = None
        self.adaptive_tests: Dict[str, AdaptiveTest] = {}
        self.tts = TTSPipeline(backend=self.config.get('tts_backend', 'stub'))
        self.simulator = StochasticSimulator()
        self.growth = GrowthModels()
        self.metrics = Metrics()
    
    # ==================== RAG Methods ====================
    
    def initialize_rag(
        self,
        documents: List[str],
        method: str = "tfidf"
    ) -> None:
        """
        Initialize RAG system with documents.
        
        Args:
            documents: List of document strings
            method: Embedding method ("tfidf" or "sentence-transformer")
        """
        embedding_model = EmbeddingModel(method=method)
        self.rag = RAGPipeline(embedding_model=embedding_model)
        self.rag.index_documents(documents)
    
    def query_rag(
        self,
        query: str,
        top_k: int = 5,
        return_context: bool = False
    ) -> Any:
        """
        Query the RAG system.
        
        Args:
            query: User query
            top_k: Number of documents to retrieve
            return_context: Whether to return context
            
        Returns:
            Answer string, or (answer, context) if return_context=True
        """
        if self.rag is None:
            raise ValueError("RAG not initialized. Call initialize_rag() first.")
        
        return self.rag.query(query, top_k=top_k, return_context=return_context)
    
    # ==================== Spaced Repetition Methods ====================
    
    def add_flashcard(
        self,
        card_id: str,
        front: str,
        back: str,
        metadata: Optional[Dict] = None
    ) -> None:
        """
        Add a flashcard to the spaced repetition system.
        
        Args:
            card_id: Unique card identifier
            front: Front of card (question)
            back: Back of card (answer)
            metadata: Optional metadata
        """
        card = Flashcard(
            id=card_id,
            front=front,
            back=back,
            metadata=metadata or {}
        )
        self.scheduler.add_card(card)
    
    def review_flashcard(
        self,
        card_id: str,
        quality: int
    ) -> Dict:
        """
        Review a flashcard and update scheduling.
        
        Args:
            card_id: Card identifier
            quality: Quality rating (0-5)
            
        Returns:
            Updated card information
        """
        card = self.scheduler.update_card(card_id, quality)
        
        return {
            'id': card.id,
            'easiness_factor': card.easiness_factor,
            'interval': card.interval,
            'next_review': card.next_review.isoformat() if card.next_review else None,
            'repetition_count': card.repetition_count,
        }
    
    def get_due_flashcards(
        self,
        limit: Optional[int] = None
    ) -> List[Dict]:
        """
        Get flashcards due for review.
        
        Args:
            limit: Maximum number of cards to return
            
        Returns:
            List of card dictionaries
        """
        due_cards = self.scheduler.get_due_cards(limit=limit)
        
        return [
            {
                'id': card.id,
                'front': card.front,
                'back': card.back,
                'metadata': card.metadata,
            }
            for card in due_cards
        ]
    
    # ==================== IRT Methods ====================
    
    def initialize_irt(
        self,
        items: List[Dict]
    ) -> None:
        """
        Initialize IRT model with item bank.
        
        Args:
            items: List of item dictionaries with keys:
                   id, content, discrimination, difficulty
        """
        irt_items = [
            Item(
                id=item['id'],
                content=item['content'],
                discrimination=item['discrimination'],
                difficulty=item['difficulty'],
                metadata=item.get('metadata', {})
            )
            for item in items
        ]
        
        self.irt_model = IRTModel(irt_items)
    
    def start_adaptive_test(
        self,
        test_id: str,
        min_items: int = 5,
        max_items: int = 30,
        se_threshold: float = 0.3
    ) -> Dict:
        """
        Start an adaptive test.
        
        Args:
            test_id: Unique test identifier
            min_items: Minimum items to administer
            max_items: Maximum items to administer
            se_threshold: Standard error threshold for stopping
            
        Returns:
            First item to administer
        """
        if self.irt_model is None:
            raise ValueError("IRT not initialized. Call initialize_irt() first.")
        
        test = AdaptiveTest(
            self.irt_model,
            min_items=min_items,
            max_items=max_items,
            se_threshold=se_threshold
        )
        
        self.adaptive_tests[test_id] = test
        
        item = test.start()
        
        return {
            'item_id': item.id,
            'content': item.content,
            'metadata': item.metadata,
        }
    
    def submit_test_response(
        self,
        test_id: str,
        item_id: str,
        correct: bool
    ) -> Optional[Dict]:
        """
        Submit a response to an adaptive test.
        
        Args:
            test_id: Test identifier
            item_id: Item identifier
            correct: Whether response was correct
            
        Returns:
            Next item, or None if test is complete
        """
        if test_id not in self.adaptive_tests:
            raise ValueError(f"Test {test_id} not found")
        
        test = self.adaptive_tests[test_id]
        test.submit_response(item_id, correct)
        
        if test.is_complete():
            return None
        
        item = test.get_next_item()
        
        if item is None:
            return None
        
        return {
            'item_id': item.id,
            'content': item.content,
            'metadata': item.metadata,
        }
    
    def get_test_results(
        self,
        test_id: str
    ) -> Dict:
        """
        Get results for a completed test.
        
        Args:
            test_id: Test identifier
            
        Returns:
            Test results dictionary
        """
        if test_id not in self.adaptive_tests:
            raise ValueError(f"Test {test_id} not found")
        
        return self.adaptive_tests[test_id].get_results()
    
    # ==================== TTS Methods ====================
    
    def text_to_speech(
        self,
        text: str,
        output_path: Optional[str] = None
    ) -> Tuple[Optional[np.ndarray], Optional[str]]:
        """
        Convert text to speech.
        
        Args:
            text: Text to synthesize
            output_path: Optional output file path
            
        Returns:
            Tuple of (audio_array, output_path)
        """
        return self.tts.synthesize(text, output_path)
    
    # ==================== Analytics Methods ====================
    
    def predict_exam_score(
        self,
        n_questions: int,
        success_probability: float,
        passing_score: float,
        n_simulations: int = 10000
    ) -> Dict:
        """
        Predict exam score distribution.
        
        Args:
            n_questions: Number of questions
            success_probability: Probability of correct answer
            passing_score: Minimum passing score
            n_simulations: Number of simulations
            
        Returns:
            Prediction statistics
        """
        return self.simulator.exam_score_prediction(
            n_questions=n_questions,
            success_probability=success_probability,
            passing_score=passing_score,
            n_simulations=n_simulations
        )
    
    def simulate_memory_retention(
        self,
        days: np.ndarray,
        decay_rate: float = 0.1,
        decay_std: float = 0.02
    ) -> Dict:
        """
        Simulate memory retention over time.
        
        Args:
            days: Array of day values
            decay_rate: Mean decay rate
            decay_std: Standard deviation of decay rate
            
        Returns:
            Dictionary with mean, lower, and upper bounds
        """
        mean, lower, upper = self.simulator.memory_retention(
            days,
            lambda_mean=decay_rate,
            lambda_std=decay_std
        )
        
        return {
            'days': days.tolist(),
            'mean_retention': mean.tolist(),
            'lower_bound': lower.tolist(),
            'upper_bound': upper.tolist(),
        }
    
    def forecast_user_growth(
        self,
        months: np.ndarray,
        max_users: float,
        growth_rate: float,
        inflection_point: float
    ) -> Dict:
        """
        Forecast user growth using logistic model.
        
        Args:
            months: Array of month values
            max_users: Maximum user capacity
            growth_rate: Growth rate parameter
            inflection_point: Inflection point (months)
            
        Returns:
            Dictionary with growth forecast
        """
        users = self.growth.logistic_growth(
            months,
            K=max_users,
            r=growth_rate,
            t0=inflection_point
        )
        
        return {
            'months': months.tolist(),
            'users': users.tolist(),
        }
    
    def calculate_viral_coefficient(
        self,
        invitations_per_user: float,
        conversion_rate: float
    ) -> Dict:
        """
        Calculate viral coefficient and growth potential.
        
        Args:
            invitations_per_user: Average invitations per user
            conversion_rate: Conversion rate
            
        Returns:
            Dictionary with viral metrics
        """
        K = self.growth.viral_coefficient(invitations_per_user, conversion_rate)
        
        return {
            'viral_coefficient': K,
            'is_viral': K > 1,
            'growth_type': 'viral' if K > 1 else 'sub-viral',
        }
    
    def analyze_retention(
        self,
        days: np.ndarray,
        model: str = "power_law"
    ) -> Dict:
        """
        Analyze user retention.
        
        Args:
            days: Array of day values
            model: Retention model ("exponential" or "power_law")
            
        Returns:
            Dictionary with retention curve
        """
        if model == "exponential":
            retention = self.growth.exponential_retention(days, R0=1.0, lambda_decay=0.02)
        else:
            retention = self.growth.power_law_retention(days, R0=1.0, alpha=0.05, beta=0.6)
        
        return {
            'days': days.tolist(),
            'retention': retention.tolist(),
            'model': model,
        }
    
    # ==================== Metrics Methods ====================
    
    def evaluate_retrieval(
        self,
        retrieved: List[str],
        relevant: set,
        k: int = 5
    ) -> Dict:
        """
        Evaluate retrieval quality.
        
        Args:
            retrieved: List of retrieved document IDs
            relevant: Set of relevant document IDs
            k: Cutoff for metrics
            
        Returns:
            Dictionary with retrieval metrics
        """
        return {
            'recall_at_k': self.metrics.recall_at_k(retrieved, relevant, k),
            'precision_at_k': self.metrics.precision_at_k(retrieved, relevant, k),
            'average_precision': self.metrics.average_precision(retrieved, relevant),
        }
    
    def evaluate_qa(
        self,
        prediction: str,
        ground_truth: str
    ) -> Dict:
        """
        Evaluate QA quality.
        
        Args:
            prediction: Predicted answer
            ground_truth: Ground truth answer
            
        Returns:
            Dictionary with QA metrics
        """
        return {
            'exact_match': self.metrics.exact_match(prediction, ground_truth),
            'f1_score': self.metrics.f1_score(prediction, ground_truth),
        }


# Example usage
if __name__ == "__main__":
    # Initialize AI engine
    ai = UhamboAI()
    
    # Example: RAG
    print("Initializing RAG...")
    documents = [
        "Python is a programming language",
        "Machine learning is AI",
        "NBT tests university readiness"
    ]
    ai.initialize_rag(documents)
    
    answer = ai.query_rag("What is Python?")
    print(f"Answer: {answer}")
    
    # Example: Spaced repetition
    print("\nAdding flashcard...")
    ai.add_flashcard("card1", "What is ML?", "Machine Learning")
    
    due_cards = ai.get_due_flashcards(limit=1)
    print(f"Due cards: {len(due_cards)}")
    
    # Example: Analytics
    print("\nExam prediction...")
    exam_pred = ai.predict_exam_score(
        n_questions=50,
        success_probability=0.7,
        passing_score=35
    )
    print(f"Pass probability: {exam_pred['pass_probability']:.1%}")
    
    print("\nAI Engine initialized successfully!")
