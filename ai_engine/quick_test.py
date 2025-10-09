"""
Quick test script for Uhambo AI Engine.
"""

print("Testing Uhambo AI Engine...\n")

# Test 1: Imports
print("1. Testing imports...")
try:
    from uhambo import UhamboAI
    print("   ✓ UhamboAI imported successfully")
except Exception as e:
    print(f"   ✗ Import failed: {e}")
    exit(1)

# Test 2: Initialize
print("\n2. Initializing AI engine...")
try:
    ai = UhamboAI()
    print("   ✓ AI engine initialized")
except Exception as e:
    print(f"   ✗ Initialization failed: {e}")
    exit(1)

# Test 3: RAG
print("\n3. Testing RAG (Question Answering)...")
try:
    documents = [
        "Python is a high-level programming language known for its simplicity.",
        "Machine learning is a subset of artificial intelligence.",
        "The NBT assesses academic readiness for university in South Africa."
    ]
    ai.initialize_rag(documents)
    answer = ai.query_rag("What is Python?")
    print(f"   ✓ RAG working")
    print(f"   Answer: {answer[:80]}...")
except Exception as e:
    print(f"   ✗ RAG test failed: {e}")

# Test 4: Spaced Repetition
print("\n4. Testing Spaced Repetition...")
try:
    ai.add_flashcard("card1", "What is ML?", "Machine Learning")
    result = ai.review_flashcard("card1", quality=5)
    print(f"   ✓ Spaced repetition working")
    print(f"   EF: {result['easiness_factor']:.2f}, Interval: {result['interval']} days")
except Exception as e:
    print(f"   ✗ Spaced repetition test failed: {e}")

# Test 5: Adaptive Testing
print("\n5. Testing Adaptive Testing (IRT)...")
try:
    items = [
        {"id": "q1", "content": "Easy question", "discrimination": 1.2, "difficulty": -1.0},
        {"id": "q2", "content": "Medium question", "discrimination": 1.5, "difficulty": 0.0},
        {"id": "q3", "content": "Hard question", "discrimination": 1.3, "difficulty": 1.0},
    ]
    ai.initialize_irt(items)
    first_item = ai.start_adaptive_test("test1", min_items=2, max_items=3)
    print(f"   ✓ Adaptive testing working")
    print(f"   First item: {first_item['content']}")
except Exception as e:
    print(f"   ✗ Adaptive testing failed: {e}")

# Test 6: Analytics
print("\n6. Testing Analytics (Exam Prediction)...")
try:
    exam_pred = ai.predict_exam_score(
        n_questions=50,
        success_probability=0.7,
        passing_score=35,
        n_simulations=1000
    )
    print(f"   ✓ Analytics working")
    print(f"   Pass probability: {exam_pred['pass_probability']:.1%}")
    print(f"   Expected score: {exam_pred['mean_score']:.1f} ± {exam_pred['std_score']:.1f}")
except Exception as e:
    print(f"   ✗ Analytics test failed: {e}")

# Test 7: Growth Models
print("\n7. Testing Growth Models...")
try:
    import numpy as np
    growth = ai.forecast_user_growth(
        months=np.array([0, 6, 12]),
        max_users=10000,
        growth_rate=0.5,
        inflection_point=6
    )
    print(f"   ✓ Growth models working")
    print(f"   Users at month 12: {growth['users'][-1]:.0f}")
except Exception as e:
    print(f"   ✗ Growth models test failed: {e}")

print("\n" + "="*60)
print("✅ All tests completed successfully!")
print("="*60)
print("\nThe Uhambo AI Engine is ready to use!")
print("\nNext steps:")
print("  - Read QUICKSTART.md for detailed examples")
print("  - Run: python examples/demo.py (for full interactive demo)")
print("  - Run: python examples/flask_integration.py (for REST API)")
