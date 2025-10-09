"""
Flask REST API integration example for Uhambo AI Engine.

This demonstrates how to expose the AI engine as a REST API.
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from uhambo import UhamboAI

# Initialize Flask app
app = Flask(__name__)
CORS(app)  # Enable CORS for frontend integration

# Initialize AI engine
ai = UhamboAI()

# Sample data initialization
SAMPLE_DOCUMENTS = [
    "Python is a high-level, interpreted programming language known for its simplicity.",
    "Machine learning is a subset of artificial intelligence that enables systems to learn from data.",
    "The National Benchmark Test (NBT) assesses academic readiness for university in South Africa.",
    "Spaced repetition is a learning technique that involves reviewing information at increasing intervals.",
    "Item Response Theory models the relationship between test-taker ability and item characteristics.",
]

SAMPLE_ITEMS = [
    {"id": "q1", "content": "Basic algebra question", "discrimination": 1.2, "difficulty": -1.5},
    {"id": "q2", "content": "Intermediate problem", "discrimination": 1.5, "difficulty": 0.0},
    {"id": "q3", "content": "Advanced question", "discrimination": 1.3, "difficulty": 1.5},
]


@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint."""
    return jsonify({'status': 'healthy', 'version': '1.0.0'})


# ==================== RAG Endpoints ====================

@app.route('/api/rag/initialize', methods=['POST'])
def initialize_rag():
    """Initialize RAG with documents."""
    try:
        data = request.json
        documents = data.get('documents', SAMPLE_DOCUMENTS)
        method = data.get('method', 'tfidf')
        
        ai.initialize_rag(documents, method=method)
        
        return jsonify({
            'success': True,
            'message': f'RAG initialized with {len(documents)} documents',
            'method': method
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 400


@app.route('/api/rag/query', methods=['POST'])
def rag_query():
    """Query the RAG system."""
    try:
        data = request.json
        query = data['query']
        top_k = data.get('top_k', 5)
        return_context = data.get('return_context', False)
        
        result = ai.query_rag(query, top_k=top_k, return_context=return_context)
        
        if return_context:
            answer, context = result
            return jsonify({
                'answer': answer,
                'context': [
                    {'index': idx, 'score': float(score), 'document': doc}
                    for idx, score, doc in context
                ]
            })
        else:
            return jsonify({'answer': result})
    
    except Exception as e:
        return jsonify({'error': str(e)}), 400


# ==================== Flashcard Endpoints ====================

@app.route('/api/flashcards', methods=['POST'])
def add_flashcard():
    """Add a new flashcard."""
    try:
        data = request.json
        ai.add_flashcard(
            card_id=data['id'],
            front=data['front'],
            back=data['back'],
            metadata=data.get('metadata', {})
        )
        return jsonify({'success': True, 'message': 'Flashcard added'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/flashcards/due', methods=['GET'])
def get_due_flashcards():
    """Get flashcards due for review."""
    try:
        limit = request.args.get('limit', type=int, default=10)
        cards = ai.get_due_flashcards(limit=limit)
        return jsonify({'cards': cards, 'count': len(cards)})
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/flashcards/<card_id>/review', methods=['POST'])
def review_flashcard(card_id):
    """Review a flashcard."""
    try:
        data = request.json
        quality = data['quality']
        
        if not 0 <= quality <= 5:
            return jsonify({'error': 'Quality must be between 0 and 5'}), 400
        
        result = ai.review_flashcard(card_id, quality)
        return jsonify({'success': True, 'card': result})
    except Exception as e:
        return jsonify({'error': str(e)}), 400


# ==================== IRT/Adaptive Testing Endpoints ====================

@app.route('/api/irt/initialize', methods=['POST'])
def initialize_irt():
    """Initialize IRT with item bank."""
    try:
        data = request.json
        items = data.get('items', SAMPLE_ITEMS)
        
        ai.initialize_irt(items)
        
        return jsonify({
            'success': True,
            'message': f'IRT initialized with {len(items)} items'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/tests', methods=['POST'])
def start_test():
    """Start a new adaptive test."""
    try:
        data = request.json
        test_id = data['test_id']
        min_items = data.get('min_items', 5)
        max_items = data.get('max_items', 30)
        se_threshold = data.get('se_threshold', 0.3)
        
        first_item = ai.start_adaptive_test(
            test_id=test_id,
            min_items=min_items,
            max_items=max_items,
            se_threshold=se_threshold
        )
        
        return jsonify({
            'success': True,
            'test_id': test_id,
            'first_item': first_item
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/tests/<test_id>/respond', methods=['POST'])
def submit_response(test_id):
    """Submit a response to a test item."""
    try:
        data = request.json
        item_id = data['item_id']
        correct = data['correct']
        
        next_item = ai.submit_test_response(test_id, item_id, correct)
        
        if next_item is None:
            # Test complete
            results = ai.get_test_results(test_id)
            return jsonify({
                'complete': True,
                'results': results
            })
        else:
            return jsonify({
                'complete': False,
                'next_item': next_item
            })
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/tests/<test_id>/results', methods=['GET'])
def get_test_results(test_id):
    """Get results for a completed test."""
    try:
        results = ai.get_test_results(test_id)
        return jsonify(results)
    except Exception as e:
        return jsonify({'error': str(e)}), 400


# ==================== Analytics Endpoints ====================

@app.route('/api/analytics/exam-prediction', methods=['POST'])
def exam_prediction():
    """Predict exam outcomes."""
    try:
        data = request.json
        
        result = ai.predict_exam_score(
            n_questions=data['n_questions'],
            success_probability=data['success_probability'],
            passing_score=data['passing_score'],
            n_simulations=data.get('n_simulations', 10000)
        )
        
        # Convert numpy types to Python types for JSON serialization
        return jsonify({
            'mean_score': float(result['mean_score']),
            'std_score': float(result['std_score']),
            'median_score': float(result['median_score']),
            'pass_probability': float(result['pass_probability']),
            'percentile_25': float(result['percentile_25']),
            'percentile_75': float(result['percentile_75']),
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/analytics/memory-retention', methods=['POST'])
def memory_retention():
    """Simulate memory retention."""
    try:
        data = request.json
        days = np.array(data['days'])
        decay_rate = data.get('decay_rate', 0.1)
        decay_std = data.get('decay_std', 0.02)
        
        result = ai.simulate_memory_retention(days, decay_rate, decay_std)
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/analytics/growth-forecast', methods=['POST'])
def growth_forecast():
    """Forecast user growth."""
    try:
        data = request.json
        months = np.array(data['months'])
        
        result = ai.forecast_user_growth(
            months=months,
            max_users=data['max_users'],
            growth_rate=data['growth_rate'],
            inflection_point=data['inflection_point']
        )
        
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/analytics/viral-coefficient', methods=['POST'])
def viral_coefficient():
    """Calculate viral coefficient."""
    try:
        data = request.json
        
        result = ai.calculate_viral_coefficient(
            invitations_per_user=data['invitations_per_user'],
            conversion_rate=data['conversion_rate']
        )
        
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 400


@app.route('/api/analytics/retention', methods=['POST'])
def retention_analysis():
    """Analyze user retention."""
    try:
        data = request.json
        days = np.array(data['days'])
        model = data.get('model', 'power_law')
        
        result = ai.analyze_retention(days, model=model)
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 400


# ==================== TTS Endpoints ====================

@app.route('/api/tts/synthesize', methods=['POST'])
def text_to_speech():
    """Convert text to speech."""
    try:
        data = request.json
        text = data['text']
        output_path = data.get('output_path')
        
        audio, path = ai.text_to_speech(text, output_path)
        
        return jsonify({
            'success': True,
            'output_path': path,
            'audio_length': len(audio) if audio is not None else None
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400


# ==================== Main ====================

if __name__ == '__main__':
    print("=" * 70)
    print("Uhambo AI Engine - Flask REST API")
    print("=" * 70)
    print("\nInitializing with sample data...")
    
    # Initialize with sample data
    try:
        ai.initialize_rag(SAMPLE_DOCUMENTS)
        print("✓ RAG initialized")
    except Exception as e:
        print(f"✗ RAG initialization failed: {e}")
    
    try:
        ai.initialize_irt(SAMPLE_ITEMS)
        print("✓ IRT initialized")
    except Exception as e:
        print(f"✗ IRT initialization failed: {e}")
    
    print("\nAPI Endpoints:")
    print("  GET  /api/health")
    print("  POST /api/rag/initialize")
    print("  POST /api/rag/query")
    print("  POST /api/flashcards")
    print("  GET  /api/flashcards/due")
    print("  POST /api/flashcards/<id>/review")
    print("  POST /api/irt/initialize")
    print("  POST /api/tests")
    print("  POST /api/tests/<id>/respond")
    print("  GET  /api/tests/<id>/results")
    print("  POST /api/analytics/exam-prediction")
    print("  POST /api/analytics/memory-retention")
    print("  POST /api/analytics/growth-forecast")
    print("  POST /api/analytics/viral-coefficient")
    print("  POST /api/analytics/retention")
    print("  POST /api/tts/synthesize")
    
    print("\nStarting server on http://localhost:5000")
    print("=" * 70)
    print()
    
    app.run(debug=True, host='0.0.0.0', port=5000)
