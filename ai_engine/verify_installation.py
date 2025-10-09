"""
Verification script for Uhambo AI Engine installation.

Run this script to verify that all components are working correctly.
"""

import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

def print_header(text):
    """Print a formatted header."""
    print("\n" + "=" * 70)
    print(f"  {text}")
    print("=" * 70)

def print_success(text):
    """Print success message."""
    print(f"✓ {text}")

def print_error(text):
    """Print error message."""
    print(f"✗ {text}")

def test_imports():
    """Test that all modules can be imported."""
    print_header("Testing Imports")
    
    try:
        from uhambo import (
            UhamboAI,
            EmbeddingModel,
            RAGPipeline,
            SM2Scheduler,
            Flashcard,
            IRTModel,
            AdaptiveTest,
            TTSPipeline,
            StochasticSimulator,
            GrowthModels,
            Metrics
        )
        print_success("All modules imported successfully")
        return True
    except Exception as e:
        print_error(f"Import failed: {e}")
        return False

def test_rag():
    """Test RAG functionality."""
    print_header("Testing RAG")
    
    try:
        from uhambo import UhamboAI
        
        ai = UhamboAI()
        documents = [
            "Python is a programming language",
            "Machine learning is AI",
            "NBT tests university readiness"
        ]
        
        ai.initialize_rag(documents)
        answer = ai.query_rag("What is Python?")
        
        assert isinstance(answer, str)
        assert len(answer) > 0
        
        print_success(f"RAG working: {answer[:50]}...")
        return True
    except Exception as e:
        print_error(f"RAG test failed: {e}")
        return False

def test_sm2():
    """Test SM-2 spaced repetition."""
    print_header("Testing SM-2 Spaced Repetition")
    
    try:
        from uhambo import UhamboAI
        
        ai = UhamboAI()
        ai.add_flashcard("test1", "What is ML?", "Machine Learning")
        
        result = ai.review_flashcard("test1", quality=5)
        
        assert result['easiness_factor'] >= 2.5
        assert result['interval'] == 1
        
        print_success(f"SM-2 working: EF={result['easiness_factor']:.2f}, Interval={result['interval']}")
        return True
    except Exception as e:
        print_error(f"SM-2 test failed: {e}")
        return False

def test_irt():
    """Test IRT adaptive testing."""
    print_header("Testing IRT Adaptive Testing")
    
    try:
        from uhambo import UhamboAI
        
        ai = UhamboAI()
        items = [
            {"id": "q1", "content": "Easy", "discrimination": 1.2, "difficulty": -1.0},
            {"id": "q2", "content": "Medium", "discrimination": 1.5, "difficulty": 0.0},
            {"id": "q3", "content": "Hard", "discrimination": 1.3, "difficulty": 1.0},
        ]
        
        ai.initialize_irt(items)
        first_item = ai.start_adaptive_test("test1", min_items=2, max_items=3)
        
        assert 'item_id' in first_item
        assert 'content' in first_item
        
        next_item = ai.submit_test_response("test1", first_item['item_id'], correct=True)
        
        print_success(f"IRT working: First item={first_item['item_id']}")
        return True
    except Exception as e:
        print_error(f"IRT test failed: {e}")
        return False

def test_stochastic():
    """Test stochastic simulations."""
    print_header("Testing Stochastic Simulations")
    
    try:
        from uhambo import UhamboAI
        
        ai = UhamboAI()
        
        # Test exam prediction
        result = ai.predict_exam_score(
            n_questions=50,
            success_probability=0.7,
            passing_score=35,
            n_simulations=1000
        )
        
        assert 'mean_score' in result
        assert 'pass_probability' in result
        assert 0 <= result['pass_probability'] <= 1
        
        print_success(f"Stochastic working: Pass prob={result['pass_probability']:.1%}")
        return True
    except Exception as e:
        print_error(f"Stochastic test failed: {e}")
        return False

def test_growth():
    """Test growth models."""
    print_header("Testing Growth Models")
    
    try:
        from uhambo import UhamboAI
        import numpy as np
        
        ai = UhamboAI()
        
        # Test growth forecast
        result = ai.forecast_user_growth(
            months=np.array([0, 6, 12]),
            max_users=10000,
            growth_rate=0.5,
            inflection_point=6
        )
        
        assert 'months' in result
        assert 'users' in result
        assert len(result['users']) == 3
        
        print_success(f"Growth working: Users at month 12={result['users'][-1]:.0f}")
        return True
    except Exception as e:
        print_error(f"Growth test failed: {e}")
        return False

def test_metrics():
    """Test evaluation metrics."""
    print_header("Testing Evaluation Metrics")
    
    try:
        from uhambo import Metrics
        
        metrics = Metrics()
        
        # Test retrieval metrics
        retrieved = ["doc1", "doc2", "doc3"]
        relevant = {"doc1", "doc3"}
        
        recall = metrics.recall_at_k(retrieved, relevant, k=3)
        
        assert 0 <= recall <= 1
        
        # Test QA metrics
        f1 = metrics.f1_score("test answer", "test answer")
        
        assert f1 == 1.0
        
        print_success(f"Metrics working: Recall={recall:.2f}, F1={f1:.2f}")
        return True
    except Exception as e:
        print_error(f"Metrics test failed: {e}")
        return False

def test_tts():
    """Test TTS pipeline."""
    print_header("Testing TTS Pipeline")
    
    try:
        from uhambo import TTSPipeline
        
        tts = TTSPipeline(backend="stub")
        audio, path = tts.synthesize("Hello world")
        
        assert audio is not None
        assert len(audio) > 0
        
        print_success(f"TTS working: Audio length={len(audio)}")
        return True
    except Exception as e:
        print_error(f"TTS test failed: {e}")
        return False

def test_file_structure():
    """Test that all required files exist."""
    print_header("Testing File Structure")
    
    required_files = [
        'uhambo/__init__.py',
        'uhambo/api.py',
        'uhambo/embedding.py',
        'uhambo/sm2.py',
        'uhambo/irt.py',
        'uhambo/tts.py',
        'uhambo/stochastic.py',
        'uhambo/growth.py',
        'uhambo/metrics.py',
        'tests/test_all_modules.py',
        'examples/demo.py',
        'examples/flask_integration.py',
        'requirements.txt',
        'setup.py',
        'README.md',
    ]
    
    base_path = os.path.dirname(__file__)
    missing = []
    
    for file in required_files:
        full_path = os.path.join(base_path, file)
        if not os.path.exists(full_path):
            missing.append(file)
    
    if missing:
        print_error(f"Missing files: {', '.join(missing)}")
        return False
    else:
        print_success(f"All {len(required_files)} required files present")
        return True

def main():
    """Run all verification tests."""
    print("\n")
    print("╔" + "═" * 68 + "╗")
    print("║" + " " * 68 + "║")
    print("║" + "  UHAMBO AI ENGINE - INSTALLATION VERIFICATION".center(68) + "║")
    print("║" + " " * 68 + "║")
    print("╚" + "═" * 68 + "╝")
    
    tests = [
        ("File Structure", test_file_structure),
        ("Imports", test_imports),
        ("RAG", test_rag),
        ("SM-2", test_sm2),
        ("IRT", test_irt),
        ("Stochastic", test_stochastic),
        ("Growth", test_growth),
        ("Metrics", test_metrics),
        ("TTS", test_tts),
    ]
    
    results = []
    
    for name, test_func in tests:
        try:
            result = test_func()
            results.append((name, result))
        except Exception as e:
            print_error(f"{name} test crashed: {e}")
            results.append((name, False))
    
    # Summary
    print_header("Verification Summary")
    
    passed = sum(1 for _, result in results if result)
    total = len(results)
    
    for name, result in results:
        status = "✓ PASS" if result else "✗ FAIL"
        print(f"{status:8} - {name}")
    
    print("\n" + "-" * 70)
    print(f"Results: {passed}/{total} tests passed ({passed/total*100:.0f}%)")
    print("-" * 70)
    
    if passed == total:
        print("\n🎉 SUCCESS! All components are working correctly!")
        print("\nNext steps:")
        print("  1. Run full test suite: pytest tests/test_all_modules.py -v")
        print("  2. Try the demo: python examples/demo.py")
        print("  3. Start the API: python examples/flask_integration.py")
        print("  4. Read QUICKSTART.md for usage examples")
        return 0
    else:
        print("\n⚠️  WARNING: Some tests failed!")
        print("\nTroubleshooting:")
        print("  1. Check that all dependencies are installed: pip install -r requirements.txt")
        print("  2. Make sure you're in the ai_engine directory")
        print("  3. Try reinstalling: pip install -e .")
        print("  4. See INSTALLATION.md for detailed troubleshooting")
        return 1

if __name__ == "__main__":
    exit_code = main()
    sys.exit(exit_code)
