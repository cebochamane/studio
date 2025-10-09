"""
Comprehensive demonstration of the Uhambo AI Engine.

This script showcases all major features of the AI engine.
"""

import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import numpy as np
from datetime import datetime, timedelta

from uhambo.embedding import EmbeddingModel, RAGPipeline
from uhambo.sm2 import SM2Scheduler, Flashcard
from uhambo.irt import IRTModel, AdaptiveTest, Item
from uhambo.tts import TTSPipeline
from uhambo.stochastic import StochasticSimulator
from uhambo.growth import GrowthModels
from uhambo.metrics import Metrics


def demo_rag():
    """Demonstrate RAG functionality."""
    print("=" * 70)
    print("RETRIEVAL-AUGMENTED GENERATION (RAG) DEMO")
    print("=" * 70)
    
    # Sample educational documents
    documents = [
        "Python is a high-level, interpreted programming language known for its simplicity and readability.",
        "Machine learning is a subset of artificial intelligence that enables systems to learn from data.",
        "Neural networks are computing systems inspired by biological neural networks in animal brains.",
        "Deep learning uses multiple layers of neural networks to extract features from raw data.",
        "Natural language processing helps computers understand, interpret and generate human language.",
        "The NBT (National Benchmark Test) assesses academic readiness for university in South Africa.",
        "Spaced repetition is a learning technique that involves reviewing information at increasing intervals.",
        "Item Response Theory models the relationship between test-taker ability and item characteristics.",
    ]
    
    # Initialize RAG pipeline
    rag = RAGPipeline()
    rag.index_documents(documents)
    
    # Query examples
    queries = [
        "What is machine learning?",
        "Tell me about neural networks",
        "What is the NBT?",
    ]
    
    for query in queries:
        print(f"\nQuery: {query}")
        answer, context = rag.query(query, top_k=3, return_context=True)
        print(f"Answer: {answer[:200]}...")
        print(f"Top 3 relevant documents:")
        for idx, score, doc in context:
            print(f"  [{idx}] (score: {score:.3f}) {doc[:60]}...")
    
    print()


def demo_sm2():
    """Demonstrate SM-2 spaced repetition."""
    print("=" * 70)
    print("SM-2 SPACED REPETITION DEMO")
    print("=" * 70)
    
    # Create scheduler
    scheduler = SM2Scheduler()
    
    # Add flashcards
    cards_data = [
        ("1", "What is Python?", "A high-level programming language"),
        ("2", "What is ML?", "Machine Learning - a subset of AI"),
        ("3", "What is IRT?", "Item Response Theory"),
        ("4", "What is NBT?", "National Benchmark Test"),
    ]
    
    for card_id, front, back in cards_data:
        card = Flashcard(id=card_id, front=front, back=back)
        scheduler.add_card(card)
    
    print(f"\nAdded {len(cards_data)} flashcards")
    print(f"Due cards: {len(scheduler.get_due_cards())}")
    
    # Simulate study session
    print("\n--- Study Session ---")
    due_cards = scheduler.get_due_cards(limit=3)
    
    # Simulate different quality ratings
    quality_ratings = [5, 4, 2]  # Perfect, good, failed
    
    for card, quality in zip(due_cards, quality_ratings):
        print(f"\nCard: {card.front}")
        print(f"Quality rating: {quality}/5")
        
        updated = scheduler.update_card(card.id, quality)
        
        print(f"  EF: {updated.easiness_factor:.2f}")
        print(f"  Interval: {updated.interval} days")
        print(f"  Next review: {updated.next_review.strftime('%Y-%m-%d')}")
    
    # Statistics
    stats = scheduler.get_statistics()
    print(f"\n--- Statistics ---")
    print(f"Total cards: {stats['total_cards']}")
    print(f"Due cards: {stats['due_cards']}")
    print(f"Average EF: {stats['avg_easiness_factor']:.2f}")
    print(f"Average interval: {stats['avg_interval']:.1f} days")
    print()


def demo_irt():
    """Demonstrate IRT adaptive testing."""
    print("=" * 70)
    print("IRT ADAPTIVE TESTING DEMO")
    print("=" * 70)
    
    # Create item bank for NBT-style questions
    items = [
        Item("q1", "Basic algebra question", discrimination=1.2, difficulty=-1.5),
        Item("q2", "Simple geometry", discrimination=1.3, difficulty=-1.0),
        Item("q3", "Intermediate algebra", discrimination=1.5, difficulty=-0.5),
        Item("q4", "Word problem", discrimination=1.4, difficulty=0.0),
        Item("q5", "Complex geometry", discrimination=1.6, difficulty=0.5),
        Item("q6", "Advanced algebra", discrimination=1.3, difficulty=1.0),
        Item("q7", "Trigonometry", discrimination=1.4, difficulty=1.5),
        Item("q8", "Calculus basics", discrimination=1.2, difficulty=2.0),
    ]
    
    # Initialize IRT model
    irt_model = IRTModel(items)
    
    # Create adaptive test
    test = AdaptiveTest(irt_model, min_items=4, max_items=8, se_threshold=0.4)
    
    print("\nStarting adaptive test for NBT preparation...")
    
    # Start test
    item = test.start()
    
    # Simulate student responses (medium ability student)
    # Correct on easier items, incorrect on harder items
    response_count = 0
    
    while item and not test.is_complete():
        response_count += 1
        
        # Simulate response based on item difficulty
        # Student with ability ~0.5
        true_ability = 0.5
        prob_correct = irt_model.probability(true_ability, item)
        correct = np.random.random() < prob_correct
        
        print(f"\nItem {response_count}: {item.content}")
        print(f"  Difficulty: {item.difficulty:.2f}")
        print(f"  Response: {'Correct' if correct else 'Incorrect'}")
        
        test.submit_response(item.id, correct)
        print(f"  Current ability estimate: {test.current_theta:.2f}")
        
        item = test.get_next_item()
    
    # Final results
    results = test.get_results()
    print(f"\n--- Test Complete ---")
    print(f"Final ability estimate (θ): {results['theta']:.2f}")
    print(f"Standard error: {results['standard_error']:.3f}")
    print(f"Items administered: {results['num_items']}")
    print(f"Correct responses: {results['num_correct']}/{results['num_items']}")
    print(f"Score: {results['num_correct']/results['num_items']*100:.1f}%")
    print()


def demo_stochastic():
    """Demonstrate stochastic simulations."""
    print("=" * 70)
    print("STOCHASTIC SIMULATIONS DEMO")
    print("=" * 70)
    
    sim = StochasticSimulator(random_seed=42)
    
    # 1. Memory retention
    print("\n1. Memory Retention Simulation")
    t = np.array([1, 3, 7, 14, 30])  # Days
    mean_ret, lower, upper = sim.memory_retention(t, lambda_mean=0.1, lambda_std=0.02)
    
    print("Days | Retention | 95% CI")
    print("-" * 40)
    for day, mean, low, high in zip(t, mean_ret, lower, upper):
        print(f"{day:4d} | {mean:8.1%} | [{low:.1%}, {high:.1%}]")
    
    # 2. Exam prediction
    print("\n2. NBT Exam Score Prediction")
    exam_results = sim.exam_score_prediction(
        n_questions=50,
        success_probability=0.65,
        passing_score=30,
        n_simulations=10000
    )
    
    print(f"Mean score: {exam_results['mean_score']:.1f} ± {exam_results['std_score']:.1f}")
    print(f"Pass probability: {exam_results['pass_probability']:.1%}")
    print(f"25th percentile: {exam_results['percentile_25']:.0f}")
    print(f"75th percentile: {exam_results['percentile_75']:.0f}")
    
    # 3. Black-Scholes study value
    print("\n3. Study Intervention Value (Black-Scholes Analogy)")
    bs_result = sim.black_scholes_study_value(
        S0=60,  # Current knowledge level
        K=80,   # Target knowledge level
        r=0.1,  # Learning rate
        sigma=0.3,  # Uncertainty
        T=0.5   # Time to exam (6 months)
    )
    
    print(f"Current knowledge: 60")
    print(f"Target knowledge: 80")
    print(f"Study intervention value: {bs_result['call_value']:.2f}")
    print(f"Delta (sensitivity): {bs_result['delta']:.3f}")
    print(f"Vega (uncertainty impact): {bs_result['vega']:.3f}")
    print()


def demo_growth():
    """Demonstrate growth models."""
    print("=" * 70)
    print("GROWTH MODELS DEMO")
    print("=" * 70)
    
    growth = GrowthModels()
    
    # 1. User adoption forecast
    print("\n1. User Adoption Forecast (Logistic Growth)")
    t_months = np.array([0, 3, 6, 9, 12, 18, 24])
    users = growth.logistic_growth(t_months, K=50000, r=0.4, t0=12)
    
    print("Month | Users")
    print("-" * 25)
    for month, user_count in zip(t_months, users):
        print(f"{month:5d} | {user_count:8.0f}")
    
    # 2. Viral growth
    print("\n2. Viral Growth Analysis")
    K = growth.viral_coefficient(invitations_per_user=4, conversion_rate=0.3)
    print(f"Viral coefficient K = {K:.2f}")
    
    if K > 1:
        print("✓ Viral growth! Each user brings more than 1 new user")
    else:
        print("✗ Sub-viral growth")
    
    viral_users = growth.viral_growth(initial_users=100, K=K, cycles=8)
    print(f"Users after 8 viral cycles: {viral_users[-1]:.0f}")
    
    # 3. Retention analysis
    print("\n3. User Retention Analysis")
    t_days = np.array([1, 7, 14, 30, 60, 90])
    retention = growth.power_law_retention(t_days, R0=1.0, alpha=0.05, beta=0.6)
    
    print("Day | Retention")
    print("-" * 25)
    for day, ret in zip(t_days, retention):
        print(f"{day:3d} | {ret:8.1%}")
    
    # 4. LTV calculation
    ltv = growth.ltv_calculation(arpu=15, retention_curve=retention[:30], discount_rate=0.01)
    print(f"\nLifetime Value (LTV): ${ltv:.2f}")
    print()


def demo_metrics():
    """Demonstrate evaluation metrics."""
    print("=" * 70)
    print("EVALUATION METRICS DEMO")
    print("=" * 70)
    
    metrics = Metrics()
    
    # 1. Retrieval metrics
    print("\n1. Retrieval Quality Metrics")
    retrieved = ["doc1", "doc3", "doc5", "doc2", "doc7", "doc9"]
    relevant = {"doc1", "doc2", "doc4", "doc8"}
    
    for k in [1, 3, 5]:
        recall = metrics.recall_at_k(retrieved, relevant, k)
        precision = metrics.precision_at_k(retrieved, relevant, k)
        print(f"k={k}: Recall={recall:.2%}, Precision={precision:.2%}")
    
    ap = metrics.average_precision(retrieved, relevant)
    print(f"Average Precision: {ap:.3f}")
    
    # 2. QA metrics
    print("\n2. Question Answering Metrics")
    prediction = "The National Benchmark Test assesses university readiness"
    ground_truth = "The NBT assesses academic readiness for university"
    
    em = metrics.exact_match(prediction, ground_truth)
    f1 = metrics.f1_score(prediction, ground_truth)
    
    print(f"Exact Match: {em:.0f}")
    print(f"F1 Score: {f1:.3f}")
    
    # 3. IRT metrics
    print("\n3. IRT Ability Estimation Metrics")
    predicted_theta = np.array([0.5, 1.2, -0.3, 0.8, -1.0, 0.2])
    true_theta = np.array([0.6, 1.0, -0.5, 0.9, -0.8, 0.3])
    
    rmse = metrics.irt_rmse(predicted_theta, true_theta)
    bias = metrics.irt_bias(predicted_theta, true_theta)
    corr = metrics.irt_correlation(predicted_theta, true_theta)
    
    print(f"RMSE: {rmse:.3f}")
    print(f"Bias: {bias:.3f}")
    print(f"Correlation: {corr:.3f}")
    
    # 4. Classification metrics
    print("\n4. Classification Performance")
    predictions = [True, True, False, True, False, False, True, True, False, False]
    ground_truth = [True, False, False, True, False, True, True, False, False, True]
    
    class_metrics = metrics.classification_metrics(predictions, ground_truth)
    print(f"Accuracy: {class_metrics['accuracy']:.1%}")
    print(f"Precision: {class_metrics['precision']:.1%}")
    print(f"Recall: {class_metrics['recall']:.1%}")
    print(f"F1 Score: {class_metrics['f1']:.3f}")
    print()


def main():
    """Run all demonstrations."""
    print("\n")
    print("╔" + "═" * 68 + "╗")
    print("║" + " " * 68 + "║")
    print("║" + "  UHAMBO AI ENGINE - COMPREHENSIVE DEMONSTRATION".center(68) + "║")
    print("║" + " " * 68 + "║")
    print("╚" + "═" * 68 + "╝")
    print("\n")
    
    demos = [
        ("RAG", demo_rag),
        ("SM-2 Spaced Repetition", demo_sm2),
        ("IRT Adaptive Testing", demo_irt),
        ("Stochastic Simulations", demo_stochastic),
        ("Growth Models", demo_growth),
        ("Evaluation Metrics", demo_metrics),
    ]
    
    for name, demo_func in demos:
        try:
            demo_func()
            input(f"Press Enter to continue to next demo...")
            print("\n")
        except Exception as e:
            print(f"Error in {name} demo: {e}")
            import traceback
            traceback.print_exc()
    
    print("=" * 70)
    print("DEMONSTRATION COMPLETE")
    print("=" * 70)
    print("\nAll modules demonstrated successfully!")
    print("\nFor more information, see:")
    print("  - README.md for overview")
    print("  - Individual module files for detailed documentation")
    print("  - tests/test_all_modules.py for unit tests")
    print()


if __name__ == "__main__":
    main()
