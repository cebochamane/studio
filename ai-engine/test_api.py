"""
Quick API Testing Guide for Uhambo AI Engine
Run locally or in Docker - test each endpoint
"""

import requests
import json
from datetime import datetime

BASE_URL = "http://localhost:8000/api"

# Colors for terminal output
GREEN = '\033[92m'
BLUE = '\033[94m'
YELLOW = '\033[93m'
RED = '\033[91m'
END = '\033[0m'

def print_header(text):
    print(f"\n{BLUE}{'='*60}")
    print(f"  {text}")
    print(f"{'='*60}{END}\n")

def print_success(text):
    print(f"{GREEN}✅ {text}{END}")

def print_error(text):
    print(f"{RED}❌ {text}{END}")

def test_health():
    """Test health check endpoint"""
    print_header("Health Check")
    try:
        response = requests.get(f"{BASE_URL}/health")
        print(f"Status: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        print_success("Health check passed")
    except Exception as e:
        print_error(f"Health check failed: {e}")

def test_podcast_generation():
    """Test podcast generation"""
    print_header("Podcast Generation")
    payload = {
        "lecture_id": 1,
        "title": "Introduction to Machine Learning",
        "transcript": """
        Machine learning is a subset of artificial intelligence that enables 
        systems to learn and improve from experience without being explicitly programmed. 
        There are three main types: supervised learning, unsupervised learning, and 
        reinforcement learning. Each has unique applications and benefits.
        """,
        "speakers": [
            {
                "name": "Professor Smith",
                "voice_id": "21m00Tcm4TlvDq8ikWAM",
                "style": "professional",
                "description": "Computer Science Professor"
            },
            {
                "name": "Student Assistant",
                "voice_id": "EXAVITQu4vr4xnSDxMaL",
                "style": "casual",
                "description": "Asking clarifying questions"
            }
        ],
        "duration_minutes": 15,
        "style": "conversational"
    }
    
    try:
        response = requests.post(
            f"{BASE_URL}/podcasts/generate",
            json=payload,
            timeout=30
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        if response.status_code == 200:
            print_success("Podcast generation initiated")
            return response.json().get("podcast_id")
        else:
            print_error(f"Podcast generation failed")
    except Exception as e:
        print_error(f"Podcast generation error: {e}")

def test_search_vector():
    """Test vector search"""
    print_header("Vector Search")
    payload = {
        "query": "What are the main types of machine learning?",
        "search_type": "vector",
        "user_id": "user123",
        "top_k": 3
    }
    
    try:
        response = requests.post(
            f"{BASE_URL}/search/query",
            json=payload
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        print_success("Vector search completed")
    except Exception as e:
        print_error(f"Vector search error: {e}")

def test_search_fulltext():
    """Test full-text search"""
    print_header("Full-Text Search")
    payload = {
        "query": "neural networks",
        "search_type": "full-text",
        "top_k": 5
    }
    
    try:
        response = requests.post(
            f"{BASE_URL}/search/query",
            json=payload
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        print_success("Full-text search completed")
    except Exception as e:
        print_error(f"Full-text search error: {e}")

def test_chat():
    """Test chat endpoint"""
    print_header("Multi-Model Chat")
    payload = {
        "user_id": "user123",
        "lecture_id": 1,
        "message": "Can you explain neural networks in simpler terms?",
        "ai_provider": "openai",
        "temperature": 0.7,
        "context_lectures": [1, 2, 3]
    }
    
    try:
        response = requests.post(
            f"{BASE_URL}/chat/send",
            json=payload,
            timeout=30
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        print_success("Chat message sent")
    except Exception as e:
        print_error(f"Chat error: {e}")

def test_transformations():
    """Test content transformation"""
    print_header("Content Transformations")
    
    transformations = ["summary", "quiz", "flashcards", "key_concepts", "timeline"]
    
    for transform_type in transformations:
        payload = {
            "lecture_id": 1,
            "transcript": """
            Machine learning fundamentals include supervised learning for labeled data,
            unsupervised learning for pattern discovery, and reinforcement learning for
            decision-making in dynamic environments. Key algorithms include decision trees,
            neural networks, and support vector machines.
            """,
            "transformation_type": transform_type,
            "ai_provider": "openai"
        }
        
        try:
            response = requests.post(
                f"{BASE_URL}/transform/",
                json=payload,
                timeout=30
            )
            print(f"\n{YELLOW}Transform Type: {transform_type}{END}")
            print(f"Status: {response.status_code}")
            if response.status_code == 200:
                result = response.json()
                print(f"Result preview: {json.dumps(result, indent=2)[:200]}...")
                print_success(f"{transform_type.title()} transformation completed")
            else:
                print_error(f"{transform_type} transformation failed")
        except Exception as e:
            print_error(f"{transform_type} transformation error: {e}")

def test_trending():
    """Test trending topics"""
    print_header("Trending Topics")
    try:
        response = requests.get(
            f"{BASE_URL}/search/trending",
            params={"user_id": "user123", "limit": 10}
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        print_success("Trending topics retrieved")
    except Exception as e:
        print_error(f"Trending topics error: {e}")

def run_all_tests():
    """Run all tests"""
    print(f"\n{BLUE}")
    print("""
    ╔═══════════════════════════════════════════════════════════╗
    ║         🎓 Uhambo AI Engine - API Test Suite              ║
    ║            Testing all endpoints and features             ║
    ╚═══════════════════════════════════════════════════════════╝
    """)
    print(f"{END}")
    
    print(f"Testing endpoint: {BLUE}{BASE_URL}{END}\n")
    
    # Run tests in order
    test_health()
    test_podcast_generation()
    test_search_vector()
    test_search_fulltext()
    test_trending()
    test_chat()
    test_transformations()
    
    print_header("Test Suite Complete!")
    print(f"{GREEN}All endpoints tested. Review results above.{END}\n")

if __name__ == "__main__":
    try:
        run_all_tests()
    except KeyboardInterrupt:
        print(f"\n{YELLOW}Tests interrupted by user{END}")
    except Exception as e:
        print_error(f"Test suite error: {e}")
