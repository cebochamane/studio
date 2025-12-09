"""
List available Gemini models for your API key
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from config import GEMINI_API_KEY
import google.generativeai as genai

print("Listing Available Gemini Models")
print("="*70)
print(f"API Key: {GEMINI_API_KEY[:20]}...\n")

# Configure API
genai.configure(api_key=GEMINI_API_KEY)

print("Available models:\n")

try:
    # List all available models
    for model in genai.list_models():
        if 'generateContent' in model.supported_generation_methods:
            print(f"Model: {model.name}")
            print(f"  Display Name: {model.display_name}")
            print(f"  Description: {model.description}")
            print(f"  Supported methods: {model.supported_generation_methods}")
            print()
    
    print("="*70)
    print("\nRecommended models for podcast generation:")
    print("  - gemini-pro (stable, fast)")
    print("  - gemini-1.5-flash (faster, efficient)")
    print("  - gemini-1.5-pro (most capable)")
    
except Exception as e:
    print(f"Error listing models: {e}")
    print("\nTrying alternative method...")
    
    # Try specific models
    test_models = [
        'gemini-pro',
        'gemini-1.5-pro',
        'gemini-1.5-flash',
        'models/gemini-pro',
        'models/gemini-1.5-pro',
        'models/gemini-1.5-flash'
    ]
    
    print("\nTesting specific models:")
    for model_name in test_models:
        try:
            model = genai.GenerativeModel(model_name)
            response = model.generate_content("Say hello")
            print(f"  ✓ {model_name} - WORKS")
        except Exception as e:
            print(f"  ✗ {model_name} - {str(e)[:50]}...")
