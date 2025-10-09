"""
Comprehensive tests for all Uhambo AI Engine modules.
"""

import pytest
import numpy as np
from datetime import datetime, timedelta

# Import all modules
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from uhambo.embedding import EmbeddingModel, RAGPipeline
from uhambo.sm2 import SM2Scheduler, Flashcard
from uhambo.irt import IRTModel, AdaptiveTest, Item, Response
from uhambo.tts import TTSPipeline, TTSEvaluator
from uhambo.stochastic import StochasticSimulator
from uhambo.growth import GrowthModels
from uhambo.metrics import Metrics


class TestEmbedding:
    """Test RAG and embedding functionality."""
    
    def test_embedding_model_tfidf(self):
        """Test TF-IDF embedding."""
        docs = ["Python programming", "Machine learning", "Deep learning"]
        model = EmbeddingModel(method="tfidf")
        model.fit(docs)
        
        embeddings = model.embed(docs)
        assert embeddings.shape[0] == 3
        assert embeddings.shape[1] > 0
    
    def test_rag_pipeline(self):
        """Test RAG pipeline."""
        documents = [
            "Python is a programming language",
            "Machine learning is a subset of AI",
            "Neural networks are used in deep learning"
        ]
        
        rag = RAGPipeline()
        rag.index_documents(documents)
        
        # Test retrieval
        results = rag.retrieve("What is machine learning?", top_k=2)
        assert len(results) == 2
        assert all(len(r) == 3 for r in results)  # (idx, score, doc)
        
        # Test query
        answer = rag.query("What is Python?", top_k=2)
        assert isinstance(answer, str)
        assert len(answer) > 0


class TestSM2:
    """Test SM-2 spaced repetition."""
    
    def test_flashcard_creation(self):
        """Test flashcard creation."""
        card = Flashcard(
            id="1",
            front="What is Python?",
            back="A programming language"
        )
        assert card.easiness_factor == 2.5
        assert card.interval == 1
        assert card.repetition_count == 0
    
    def test_sm2_scheduler(self):
        """Test SM-2 scheduling algorithm."""
        scheduler = SM2Scheduler()
        card = Flashcard(id="1", front="Test", back="Answer")
        scheduler.add_card(card)
        
        # Perfect recall
        updated = scheduler.update_card("1", quality=5)
        assert updated.easiness_factor >= 2.5
        assert updated.interval == 1
        assert updated.repetition_count == 1
        
        # Second review
        updated = scheduler.update_card("1", quality=5)
        assert updated.interval == 6
        assert updated.repetition_count == 2
        
        # Failed recall
        updated = scheduler.update_card("1", quality=2)
        assert updated.repetition_count == 0
        assert updated.interval == 1
    
    def test_due_cards(self):
        """Test getting due cards."""
        scheduler = SM2Scheduler()
        
        # Add cards
        for i in range(3):
            card = Flashcard(id=str(i), front=f"Q{i}", back=f"A{i}")
            scheduler.add_card(card)
        
        # All cards should be due initially
        due = scheduler.get_due_cards()
        assert len(due) == 3
        
        # Review one card
        scheduler.update_card("0", quality=5)
        
        # Check due cards in the future
        future_date = datetime.now() + timedelta(days=2)
        due = scheduler.get_due_cards(current_date=future_date)
        assert len(due) >= 1


class TestIRT:
    """Test IRT adaptive testing."""
    
    def test_item_creation(self):
        """Test item creation."""
        item = Item("q1", "Test question", discrimination=1.5, difficulty=0.5)
        assert item.discrimination == 1.5
        assert item.difficulty == 0.5
    
    def test_probability_calculation(self):
        """Test 2PL probability calculation."""
        item = Item("q1", "Test", discrimination=1.0, difficulty=0.0)
        irt = IRTModel([item])
        
        # At theta = difficulty, probability should be 0.5
        p = irt.probability(theta=0.0, item=item)
        assert abs(p - 0.5) < 0.01
        
        # Higher ability should give higher probability
        p_high = irt.probability(theta=1.0, item=item)
        assert p_high > 0.5
    
    def test_information_calculation(self):
        """Test Fisher information."""
        item = Item("q1", "Test", discrimination=1.5, difficulty=0.0)
        irt = IRTModel([item])
        
        # Information should be maximum at theta = difficulty
        info = irt.information(theta=0.0, item=item)
        assert info > 0
    
    def test_ability_estimation(self):
        """Test ability estimation."""
        items = [
            Item("q1", "Easy", discrimination=1.0, difficulty=-1.0),
            Item("q2", "Medium", discrimination=1.0, difficulty=0.0),
            Item("q3", "Hard", discrimination=1.0, difficulty=1.0),
        ]
        irt = IRTModel(items)
        
        # All correct responses should give high ability
        responses = [
            Response("q1", True),
            Response("q2", True),
            Response("q3", True),
        ]
        theta = irt.estimate_ability(responses)
        assert theta > 0
        
        # All incorrect should give low ability
        responses_fail = [
            Response("q1", False),
            Response("q2", False),
            Response("q3", False),
        ]
        theta_low = irt.estimate_ability(responses_fail)
        assert theta_low < 0
    
    def test_adaptive_test(self):
        """Test adaptive test administration."""
        items = [
            Item(f"q{i}", f"Question {i}", 
                 discrimination=1.0 + i*0.1, 
                 difficulty=-2.0 + i*0.5)
            for i in range(10)
        ]
        irt = IRTModel(items)
        
        test = AdaptiveTest(irt, min_items=3, max_items=10, se_threshold=0.5)
        
        # Start test
        item = test.start()
        assert item is not None
        
        # Simulate responses
        for _ in range(5):
            if item is None:
                break
            test.submit_response(item.id, correct=True)
            item = test.get_next_item()
        
        # Get results
        results = test.get_results()
        assert 'theta' in results
        assert 'standard_error' in results
        assert results['num_items'] >= 3


class TestTTS:
    """Test TTS pipeline."""
    
    def test_tts_initialization(self):
        """Test TTS initialization."""
        tts = TTSPipeline(backend="stub")
        assert tts.backend == "stub"
        assert tts.sample_rate == 22050
    
    def test_text_to_mel(self):
        """Test mel-spectrogram generation."""
        tts = TTSPipeline(backend="stub")
        text = "Hello world"
        mel = tts.text_to_mel(text)
        
        assert mel.shape[0] == 80  # n_mels
        assert mel.shape[1] > 0     # time_steps
    
    def test_mel_to_audio(self):
        """Test audio generation from mel."""
        tts = TTSPipeline(backend="stub")
        mel = np.random.randn(80, 100)
        audio = tts.mel_to_audio(mel)
        
        assert len(audio) > 0
    
    def test_synthesis(self):
        """Test complete synthesis."""
        tts = TTSPipeline(backend="stub")
        text = "This is a test"
        audio, path = tts.synthesize(text)
        
        assert audio is not None
        assert len(audio) > 0


class TestStochastic:
    """Test stochastic simulations."""
    
    def test_memory_retention(self):
        """Test memory retention simulation."""
        sim = StochasticSimulator(random_seed=42)
        t = np.linspace(0, 30, 50)
        
        mean, lower, upper = sim.memory_retention(t, lambda_mean=0.1, lambda_std=0.02)
        
        assert len(mean) == len(t)
        assert all(lower <= mean)
        assert all(mean <= upper)
        assert mean[0] > mean[-1]  # Retention decreases
    
    def test_exam_prediction(self):
        """Test exam score prediction."""
        sim = StochasticSimulator(random_seed=42)
        
        results = sim.exam_score_prediction(
            n_questions=50,
            success_probability=0.7,
            passing_score=35,
            n_simulations=1000
        )
        
        assert 'mean_score' in results
        assert 'pass_probability' in results
        assert 0 <= results['pass_probability'] <= 1
        assert results['mean_score'] > 0
    
    def test_adoption_curve(self):
        """Test adoption curve simulation."""
        sim = StochasticSimulator(random_seed=42)
        t = np.linspace(0, 24, 100)
        
        mean, lower, upper = sim.adoption_curve_simulation(
            t, K=10000, r=0.5, t0=12, epsilon_std=0.1
        )
        
        assert len(mean) == len(t)
        assert mean[0] < mean[-1]  # Adoption increases
    
    def test_knowledge_gbm(self):
        """Test knowledge GBM simulation."""
        sim = StochasticSimulator(random_seed=42)
        
        t, paths = sim.knowledge_gbm(
            S0=50, mu=0.05, sigma=0.2, T=1.0, n_steps=100, n_simulations=100
        )
        
        assert len(t) == 100
        assert paths.shape == (100, 100)
        assert all(paths[:, 0] == 50)  # Initial value
    
    def test_black_scholes(self):
        """Test Black-Scholes calculation."""
        sim = StochasticSimulator()
        
        result = sim.black_scholes_study_value(
            S0=60, K=80, r=0.1, sigma=0.3, T=0.5
        )
        
        assert 'call_value' in result
        assert 'delta' in result
        assert result['call_value'] >= 0
        assert 0 <= result['delta'] <= 1


class TestGrowth:
    """Test growth models."""
    
    def test_logistic_growth(self):
        """Test logistic growth model."""
        growth = GrowthModels()
        t = np.linspace(0, 24, 100)
        
        users = growth.logistic_growth(t, K=10000, r=0.5, t0=12)
        
        assert len(users) == len(t)
        assert users[0] < users[-1]
        assert users[-1] <= 10000  # Should approach K
    
    def test_bass_diffusion(self):
        """Test Bass diffusion model."""
        growth = GrowthModels()
        t = np.linspace(0, 24, 100)
        
        adopters, cumulative = growth.bass_diffusion(t, m=10000, p=0.03, q=0.38)
        
        assert len(adopters) == len(t)
        assert len(cumulative) == len(t)
        assert cumulative[-1] <= 10000
    
    def test_viral_coefficient(self):
        """Test viral coefficient calculation."""
        growth = GrowthModels()
        
        K = growth.viral_coefficient(invitations_per_user=5, conversion_rate=0.3)
        assert K == 1.5
        
        users = growth.viral_growth(initial_users=100, K=1.5, cycles=5)
        assert len(users) == 6
        assert users[0] == 100
        assert users[-1] > users[0]
    
    def test_retention_models(self):
        """Test retention models."""
        growth = GrowthModels()
        t = np.arange(0, 91)
        
        # Exponential
        exp_ret = growth.exponential_retention(t, R0=1.0, lambda_decay=0.02)
        assert len(exp_ret) == len(t)
        assert exp_ret[0] == 1.0
        assert exp_ret[-1] < exp_ret[0]
        
        # Power law
        power_ret = growth.power_law_retention(t, R0=1.0, alpha=0.1, beta=0.5)
        assert len(power_ret) == len(t)
        assert power_ret[0] == 1.0
    
    def test_sir_model(self):
        """Test SIR model."""
        growth = GrowthModels()
        t = np.linspace(0, 100, 1000)
        
        S, I, R = growth.sir_model(t, N=10000, beta=0.5, gamma=0.1, I0=10)
        
        assert len(S) == len(t)
        assert len(I) == len(t)
        assert len(R) == len(t)
        
        # Conservation: S + I + R ≈ N
        total = S + I + R
        assert all(abs(total - 10000) < 1)
        
        # R_0 calculation
        R0 = growth.basic_reproduction_number(beta=0.5, gamma=0.1)
        assert R0 == 5.0
    
    def test_ltv_calculation(self):
        """Test LTV calculation."""
        growth = GrowthModels()
        retention = np.array([1.0, 0.8, 0.6, 0.5, 0.4])
        
        ltv = growth.ltv_calculation(arpu=10, retention_curve=retention)
        assert ltv > 0
        assert ltv <= 10 * len(retention)


class TestMetrics:
    """Test evaluation metrics."""
    
    def test_recall_at_k(self):
        """Test Recall@k."""
        metrics = Metrics()
        retrieved = ["doc1", "doc2", "doc3", "doc4", "doc5"]
        relevant = {"doc1", "doc3", "doc6"}
        
        recall = metrics.recall_at_k(retrieved, relevant, k=5)
        assert recall == 2/3  # Found 2 out of 3 relevant
    
    def test_precision_at_k(self):
        """Test Precision@k."""
        metrics = Metrics()
        retrieved = ["doc1", "doc2", "doc3", "doc4", "doc5"]
        relevant = {"doc1", "doc3", "doc6"}
        
        precision = metrics.precision_at_k(retrieved, relevant, k=5)
        assert precision == 2/5  # 2 relevant out of 5 retrieved
    
    def test_mrr(self):
        """Test Mean Reciprocal Rank."""
        metrics = Metrics()
        retrieved_lists = [
            ["doc1", "doc2", "doc3"],
            ["doc4", "doc5", "doc6"],
        ]
        relevant_lists = [
            {"doc2"},
            {"doc5"},
        ]
        
        mrr = metrics.mrr(retrieved_lists, relevant_lists)
        assert mrr == (1/2 + 1/2) / 2  # Both at rank 2
    
    def test_exact_match(self):
        """Test Exact Match."""
        metrics = Metrics()
        
        em = metrics.exact_match("Paris", "Paris")
        assert em == 1.0
        
        em = metrics.exact_match("Paris", "London")
        assert em == 0.0
    
    def test_f1_score(self):
        """Test F1 score."""
        metrics = Metrics()
        
        f1 = metrics.f1_score(
            "The capital of France is Paris",
            "Paris is the capital of France"
        )
        assert 0 < f1 <= 1
    
    def test_irt_rmse(self):
        """Test IRT RMSE."""
        metrics = Metrics()
        predicted = np.array([0.5, 1.0, -0.5])
        true = np.array([0.6, 0.9, -0.4])
        
        rmse = metrics.irt_rmse(predicted, true)
        assert rmse > 0
        assert rmse < 1
    
    def test_classification_metrics(self):
        """Test classification metrics."""
        metrics = Metrics()
        predictions = [True, True, False, False]
        ground_truth = [True, False, False, True]
        
        results = metrics.classification_metrics(predictions, ground_truth)
        
        assert 'accuracy' in results
        assert 'precision' in results
        assert 'recall' in results
        assert 'f1' in results
        assert 0 <= results['accuracy'] <= 1


# Run tests
if __name__ == "__main__":
    pytest.main([__file__, "-v"])
