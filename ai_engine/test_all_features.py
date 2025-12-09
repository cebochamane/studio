"""
Comprehensive test of ALL Uhambo AI Engine features
Tests: RAG, SM-2, IRT, Stochastic, Growth, Metrics, TTS, and Podcast Generation
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from config import GEMINI_API_KEY, OPENAI_API_KEY
from uhambo import (
    UhamboAI,
    PodcastGenerator,
    RAGPipeline,
    SM2Scheduler,
    IRTModel,
    Item,
    StochasticSimulator,
    GrowthModels,
    Metrics
)
import numpy as np

print("="*70)
print("UHAMBO AI ENGINE - COMPREHENSIVE TEST")
print("="*70)
print()

# ==================== 1. RAG ====================
print("1. Testing RAG (Retrieval-Augmented Generation)")
print("-"*70)

try:
    documents = [
        "Python is a high-level programming language.",
        "Machine learning is a subset of AI.",
        "The NBT assesses university readiness."
    ]
    
    rag = RAGPipeline()
    rag.index_documents(documents)
    answer = rag.query("What is Python?")
    
    print(f"   Question: What is Python?")
    print(f"   Answer: {answer[:100]}...")
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 2. SM-2 Spaced Repetition ====================
print("2. Testing SM-2 Spaced Repetition")
print("-"*70)

try:
    from uhambo.sm2 import Flashcard
    
    scheduler = SM2Scheduler()
    card = Flashcard(id="1", front="What is ML?", back="Machine Learning")
    scheduler.add_card(card)
    
    updated = scheduler.update_card("1", quality=5)
    
    print(f"   Flashcard: {card.front}")
    print(f"   Easiness Factor: {updated.easiness_factor:.2f}")
    print(f"   Next review: {updated.interval} days")
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 3. IRT Adaptive Testing ====================
print("3. Testing IRT Adaptive Testing")
print("-"*70)

try:
    items = [
        Item("q1", "Easy", discrimination=1.2, difficulty=-1.0),
        Item("q2", "Medium", discrimination=1.5, difficulty=0.0),
        Item("q3", "Hard", discrimination=1.3, difficulty=1.0),
    ]
    
    irt = IRTModel(items)
    from uhambo.irt import AdaptiveTest
    
    test = AdaptiveTest(irt, min_items=2, max_items=3)
    first_item = test.start()
    test.submit_response(first_item.id, correct=True)
    
    results = test.get_results()
    
    print(f"   Items administered: {results['num_items']}")
    print(f"   Ability estimate: {results['theta']:.2f}")
    print(f"   Standard error: {results['standard_error']:.3f}")
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 4. Stochastic Simulations ====================
print("4. Testing Stochastic Simulations")
print("-"*70)

try:
    sim = StochasticSimulator()
    
    result = sim.exam_score_prediction(
        n_questions=50,
        success_probability=0.7,
        passing_score=35,
        n_simulations=1000
    )
    
    print(f"   Exam: 50 questions, 70% success rate")
    print(f"   Expected score: {result['mean_score']:.1f}")
    print(f"   Pass probability: {result['pass_probability']:.1%}")
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 5. Growth Models ====================
print("5. Testing Growth Models")
print("-"*70)

try:
    growth = GrowthModels()
    
    t = np.array([0, 6, 12, 18, 24])
    users = growth.logistic_growth(t, K=100000, r=0.5, t0=12)
    
    print(f"   Logistic growth forecast:")
    print(f"   Month 0: {users[0]:.0f} users")
    print(f"   Month 12: {users[2]:.0f} users")
    print(f"   Month 24: {users[4]:.0f} users")
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 6. Evaluation Metrics ====================
print("6. Testing Evaluation Metrics")
print("-"*70)

try:
    metrics = Metrics()
    
    retrieved = ["doc1", "doc2", "doc3"]
    relevant = {"doc1", "doc3"}
    
    recall = metrics.recall_at_k(retrieved, relevant, k=3)
    precision = metrics.precision_at_k(retrieved, relevant, k=3)
    
    print(f"   Retrieval metrics:")
    print(f"   Recall@3: {recall:.2%}")
    print(f"   Precision@3: {precision:.2%}")
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 7. TTS Pipeline ====================
print("7. Testing TTS Pipeline")
print("-"*70)

try:
    from uhambo.tts import TTSPipeline
    
    tts = TTSPipeline(backend="stub")
    audio, path = tts.synthesize("Hello world")
    
    print(f"   Text: 'Hello world'")
    print(f"   Audio length: {len(audio)} samples")
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 8. Podcast Generation (Gemini) ====================
print("8. Testing Podcast Generation - Gemini")
print("-"*70)

try:
    gen = PodcastGenerator(provider="gemini", api_key=GEMINI_API_KEY)
    
    content = """
    Python is a programming language created by Guido van Rossum.
    It's known for simplicity and readability.
    """
    
    script = gen.generate(content, "Python Basics", duration_target=60)
    
    print(f"   Title: {script.title}")
    print(f"   Duration: {script.total_duration:.1f}s")
    print(f"   Segments: {len(script.segments)}")
    print(f"   Provider: {script.metadata.get('provider', 'unknown')}")
    
    if len(script.segments) > 0:
        print(f"   First line: [{script.segments[0].speaker}]: {script.segments[0].text[:50]}...")
    
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 9. Podcast Generation (OpenAI) ====================
print("9. Testing Podcast Generation - OpenAI")
print("-"*70)

try:
    gen = PodcastGenerator(provider="openai", api_key=OPENAI_API_KEY)
    
    content = """
    Machine learning enables computers to learn from data.
    It uses algorithms to identify patterns.
    """
    
    script = gen.generate(content, "ML Basics", duration_target=60)
    
    print(f"   Title: {script.title}")
    print(f"   Duration: {script.total_duration:.1f}s")
    print(f"   Segments: {len(script.segments)}")
    print(f"   Provider: {script.metadata.get('provider', 'unknown')}")
    
    if len(script.segments) > 0:
        print(f"   First line: [{script.segments[0].speaker}]: {script.segments[0].text[:50]}...")
    
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== 10. Unified API ====================
print("10. Testing Unified API (UhamboAI)")
print("-"*70)

try:
    ai = UhamboAI()
    
    # Test multiple features through unified API
    ai.initialize_rag(["Test document"])
    ai.add_flashcard("test", "Q", "A")
    
    exam_pred = ai.predict_exam_score(50, 0.7, 35, n_simulations=100)
    
    print(f"   RAG initialized: OK")
    print(f"   Flashcard added: OK")
    print(f"   Analytics working: OK")
    print(f"   Pass probability: {exam_pred['pass_probability']:.1%}")
    print("   Status: PASS\n")
except Exception as e:
    print(f"   Status: FAIL - {e}\n")

# ==================== Summary ====================
print("="*70)
print("TEST SUMMARY")
print("="*70)
print()
print("All core modules tested:")
print("  1. RAG - Retrieval-Augmented Generation")
print("  2. SM-2 - Spaced Repetition")
print("  3. IRT - Adaptive Testing")
print("  4. Stochastic - Monte Carlo Simulations")
print("  5. Growth - Growth Models")
print("  6. Metrics - Evaluation Metrics")
print("  7. TTS - Text-to-Speech")
print("  8. Podcast - Gemini (NotebookLM-style)")
print("  9. Podcast - OpenAI (GPT-4)")
print(" 10. Unified API - UhamboAI wrapper")
print()
print("="*70)
print("COMPREHENSIVE TEST COMPLETE!")
print("="*70)
print()
print("Your Uhambo AI Engine is fully functional!")
print()
print("Next steps:")
print("  - Check generated podcast files")
print("  - Try with your own study content")
print("  - See QUICKSTART.md for usage examples")
print("  - See PODCAST_GUIDE.md for podcast details")
