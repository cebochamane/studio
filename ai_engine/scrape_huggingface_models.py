"""
Scrape Hugging Face to find alternative models for podcast generation and AI tasks.

This script searches for:
- Text generation models (for podcast scripts)
- Text-to-speech models (for audio generation)
- Embedding models (for RAG)
- Conversational models (for dialogue)
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

import requests
import json
from typing import List, Dict
from datetime import datetime


class HuggingFaceScraper:
    """Scrape Hugging Face for AI models."""
    
    def __init__(self):
        self.base_url = "https://huggingface.co/api"
        self.headers = {"User-Agent": "Uhambo-AI-Engine/1.0"}
    
    def search_models(
        self,
        task: str = None,
        search: str = None,
        sort: str = "downloads",
        limit: int = 20
    ) -> List[Dict]:
        """
        Search for models on Hugging Face.
        
        Args:
            task: Filter by task (e.g., 'text-generation', 'text-to-speech')
            search: Search query
            sort: Sort by 'downloads', 'likes', 'trending'
            limit: Number of results
        """
        url = f"{self.base_url}/models"
        
        params = {
            "sort": sort,
            "limit": limit,
            "full": "true"
        }
        
        if task:
            params["filter"] = task
        if search:
            params["search"] = search
        
        try:
            response = requests.get(url, params=params, headers=self.headers, timeout=10)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            print(f"Error fetching models: {e}")
            return []
    
    def get_model_info(self, model_id: str) -> Dict:
        """Get detailed information about a specific model."""
        url = f"{self.base_url}/models/{model_id}"
        
        try:
            response = requests.get(url, headers=self.headers, timeout=10)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            print(f"Error fetching model {model_id}: {e}")
            return {}
    
    def format_model_info(self, model: Dict) -> str:
        """Format model information for display."""
        lines = []
        lines.append(f"Model: {model.get('id', 'Unknown')}")
        lines.append(f"  Downloads: {model.get('downloads', 0):,}")
        lines.append(f"  Likes: {model.get('likes', 0):,}")
        
        if 'pipeline_tag' in model:
            lines.append(f"  Task: {model['pipeline_tag']}")
        
        if 'library_name' in model:
            lines.append(f"  Library: {model['library_name']}")
        
        if 'tags' in model and model['tags']:
            tags = ', '.join(model['tags'][:5])
            lines.append(f"  Tags: {tags}")
        
        return '\n'.join(lines)


def main():
    print("="*70)
    print("HUGGING FACE MODEL SCRAPER")
    print("Finding Alternative Models for Uhambo AI Engine")
    print("="*70)
    print()
    
    scraper = HuggingFaceScraper()
    
    # ==================== 1. Text Generation Models ====================
    print("1. TEXT GENERATION MODELS (for Podcast Scripts)")
    print("-"*70)
    
    text_gen_models = scraper.search_models(
        task="text-generation",
        sort="downloads",
        limit=10
    )
    
    print(f"Found {len(text_gen_models)} popular text generation models:\n")
    
    for i, model in enumerate(text_gen_models[:5], 1):
        print(f"{i}. {scraper.format_model_info(model)}")
        print()
    
    # ==================== 2. Conversational Models ====================
    print("\n2. CONVERSATIONAL MODELS (for Dialogue)")
    print("-"*70)
    
    conv_models = scraper.search_models(
        task="conversational",
        sort="downloads",
        limit=10
    )
    
    print(f"Found {len(conv_models)} conversational models:\n")
    
    for i, model in enumerate(conv_models[:5], 1):
        print(f"{i}. {scraper.format_model_info(model)}")
        print()
    
    # ==================== 3. Text-to-Speech Models ====================
    print("\n3. TEXT-TO-SPEECH MODELS (for Audio Generation)")
    print("-"*70)
    
    tts_models = scraper.search_models(
        task="text-to-speech",
        sort="downloads",
        limit=10
    )
    
    print(f"Found {len(tts_models)} TTS models:\n")
    
    for i, model in enumerate(tts_models[:5], 1):
        print(f"{i}. {scraper.format_model_info(model)}")
        print()
    
    # ==================== 4. Embedding Models ====================
    print("\n4. EMBEDDING MODELS (for RAG/Semantic Search)")
    print("-"*70)
    
    embedding_models = scraper.search_models(
        task="feature-extraction",
        sort="downloads",
        limit=10
    )
    
    print(f"Found {len(embedding_models)} embedding models:\n")
    
    for i, model in enumerate(embedding_models[:5], 1):
        print(f"{i}. {scraper.format_model_info(model)}")
        print()
    
    # ==================== 5. Specific Searches ====================
    print("\n5. LLAMA MODELS (Open Source Alternative)")
    print("-"*70)
    
    llama_models = scraper.search_models(
        search="llama",
        sort="downloads",
        limit=5
    )
    
    for i, model in enumerate(llama_models, 1):
        print(f"{i}. {scraper.format_model_info(model)}")
        print()
    
    print("\n6. MISTRAL MODELS (Fast & Efficient)")
    print("-"*70)
    
    mistral_models = scraper.search_models(
        search="mistral",
        sort="downloads",
        limit=5
    )
    
    for i, model in enumerate(mistral_models, 1):
        print(f"{i}. {scraper.format_model_info(model)}")
        print()
    
    # ==================== Summary ====================
    print("\n" + "="*70)
    print("RECOMMENDED MODELS FOR UHAMBO AI ENGINE")
    print("="*70)
    print()
    
    print("For Podcast Generation (Text):")
    print("  1. meta-llama/Llama-3.1-8B-Instruct (via Ollama)")
    print("  2. mistralai/Mistral-7B-Instruct-v0.3")
    print("  3. microsoft/Phi-3-mini-4k-instruct")
    print("  4. google/gemma-2-9b-it")
    print()
    
    print("For Text-to-Speech:")
    print("  1. suno/bark (multi-language, expressive)")
    print("  2. microsoft/speecht5_tts")
    print("  3. facebook/mms-tts-eng")
    print("  4. coqui/XTTS-v2 (voice cloning)")
    print()
    
    print("For Embeddings (RAG):")
    print("  1. sentence-transformers/all-MiniLM-L6-v2")
    print("  2. BAAI/bge-small-en-v1.5")
    print("  3. intfloat/e5-small-v2")
    print("  4. sentence-transformers/all-mpnet-base-v2")
    print()
    
    print("="*70)
    print("HOW TO USE THESE MODELS")
    print("="*70)
    print()
    
    print("Option 1: Via Ollama (Local, Free)")
    print("  ollama pull llama3.1")
    print("  ollama pull mistral")
    print("  ollama pull phi3")
    print()
    
    print("Option 2: Via Hugging Face Transformers")
    print("  pip install transformers torch")
    print("  from transformers import pipeline")
    print("  generator = pipeline('text-generation', model='model-name')")
    print()
    
    print("Option 3: Via Hugging Face Inference API")
    print("  pip install huggingface_hub")
    print("  from huggingface_hub import InferenceClient")
    print("  client = InferenceClient(token='your-token')")
    print()
    
    # ==================== Save Results ====================
    print("\n" + "="*70)
    print("SAVING RESULTS")
    print("="*70)
    
    results = {
        "timestamp": datetime.now().isoformat(),
        "text_generation": [
            {
                "id": m.get("id"),
                "downloads": m.get("downloads"),
                "likes": m.get("likes"),
                "task": m.get("pipeline_tag")
            }
            for m in text_gen_models[:10]
        ],
        "conversational": [
            {
                "id": m.get("id"),
                "downloads": m.get("downloads"),
                "likes": m.get("likes")
            }
            for m in conv_models[:10]
        ],
        "tts": [
            {
                "id": m.get("id"),
                "downloads": m.get("downloads"),
                "likes": m.get("likes")
            }
            for m in tts_models[:10]
        ],
        "embeddings": [
            {
                "id": m.get("id"),
                "downloads": m.get("downloads"),
                "likes": m.get("likes")
            }
            for m in embedding_models[:10]
        ]
    }
    
    with open("huggingface_models.json", "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    
    print("\nResults saved to: huggingface_models.json")
    print()
    
    print("="*70)
    print("SCRAPING COMPLETE!")
    print("="*70)
    print()
    print("Next steps:")
    print("  1. Review huggingface_models.json")
    print("  2. Choose models that fit your needs")
    print("  3. Install via Ollama or Hugging Face")
    print("  4. Integrate into Uhambo AI Engine")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\nScraping interrupted by user.")
    except Exception as e:
        print(f"\n\nError: {e}")
        import traceback
        traceback.print_exc()
