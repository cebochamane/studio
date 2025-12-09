"""
Hugging Face Provider for Uhambo AI Engine

Supports:
- Transformers (local models)
- Inference API (cloud)
- Sentence Transformers (embeddings)
"""

from typing import Optional, List
import os


class HuggingFaceTransformersProvider:
    """
    Use Hugging Face Transformers locally.
    
    Supports models like:
    - meta-llama/Llama-3.1-8B-Instruct
    - mistralai/Mistral-7B-Instruct-v0.3
    - microsoft/Phi-3-mini-4k-instruct
    - google/gemma-2-9b-it
    """
    
    def __init__(self, model: str = "meta-llama/Llama-3.1-8B-Instruct", device: str = "auto"):
        self.model_name = model
        self.device = device
        self.pipeline = None
        self._initialize()
    
    def _initialize(self):
        """Initialize the model pipeline."""
        try:
            from transformers import pipeline
            import torch
            
            # Determine device
            if self.device == "auto":
                device = "cuda" if torch.cuda.is_available() else "cpu"
            else:
                device = self.device
            
            print(f"Loading {self.model_name} on {device}...")
            
            self.pipeline = pipeline(
                "text-generation",
                model=self.model_name,
                device=device,
                torch_dtype=torch.float16 if device == "cuda" else torch.float32
            )
            
            print(f"Model loaded successfully!")
            
        except ImportError:
            print("Error: transformers not installed")
            print("Install with: pip install transformers torch")
        except Exception as e:
            print(f"Error loading model: {e}")
    
    def generate(self, prompt: str, **kwargs) -> str:
        """Generate text from prompt."""
        if not self.pipeline:
            return "Error: Model not loaded. Install transformers and torch."
        
        try:
            max_length = kwargs.get("max_tokens", 2000)
            temperature = kwargs.get("temperature", 0.7)
            
            result = self.pipeline(
                prompt,
                max_length=max_length,
                temperature=temperature,
                do_sample=True,
                top_p=0.9,
                num_return_sequences=1
            )
            
            return result[0]["generated_text"]
            
        except Exception as e:
            return f"Error generating text: {e}"


class HuggingFaceInferenceProvider:
    """
    Use Hugging Face Inference API (cloud).
    
    Requires API token from: https://huggingface.co/settings/tokens
    """
    
    def __init__(
        self,
        model: str = "meta-llama/Llama-3.1-8B-Instruct",
        api_token: Optional[str] = None
    ):
        self.model = model
        self.api_token = api_token or os.getenv("HUGGINGFACE_TOKEN")
        self.client = None
        self._initialize()
    
    def _initialize(self):
        """Initialize the inference client."""
        if not self.api_token:
            print("Warning: No Hugging Face token provided")
            print("Get one at: https://huggingface.co/settings/tokens")
            print("Set with: export HUGGINGFACE_TOKEN='your-token'")
            return
        
        try:
            from huggingface_hub import InferenceClient
            
            self.client = InferenceClient(token=self.api_token)
            print(f"Hugging Face Inference API initialized for {self.model}")
            
        except ImportError:
            print("Error: huggingface_hub not installed")
            print("Install with: pip install huggingface_hub")
    
    def generate(self, prompt: str, **kwargs) -> str:
        """Generate text using Inference API."""
        if not self.client:
            return "Error: Inference client not initialized"
        
        try:
            max_tokens = kwargs.get("max_tokens", 2000)
            temperature = kwargs.get("temperature", 0.7)
            
            response = self.client.text_generation(
                prompt,
                model=self.model,
                max_new_tokens=max_tokens,
                temperature=temperature,
                return_full_text=False
            )
            
            return response
            
        except Exception as e:
            return f"Error: {e}"


class HuggingFaceEmbeddings:
    """
    Sentence Transformers for embeddings.
    
    Popular models:
    - sentence-transformers/all-MiniLM-L6-v2 (fast, small)
    - BAAI/bge-small-en-v1.5 (balanced)
    - sentence-transformers/all-mpnet-base-v2 (best quality)
    """
    
    def __init__(self, model: str = "sentence-transformers/all-MiniLM-L6-v2"):
        self.model_name = model
        self.model = None
        self._initialize()
    
    def _initialize(self):
        """Load the embedding model."""
        try:
            from sentence_transformers import SentenceTransformer
            
            print(f"Loading embedding model: {self.model_name}...")
            self.model = SentenceTransformer(self.model_name)
            print("Embedding model loaded!")
            
        except ImportError:
            print("Error: sentence-transformers not installed")
            print("Install with: pip install sentence-transformers")
    
    def encode(self, texts: List[str]) -> List[List[float]]:
        """Encode texts to embeddings."""
        if not self.model:
            return []
        
        try:
            embeddings = self.model.encode(texts, convert_to_numpy=True)
            return embeddings.tolist()
        except Exception as e:
            print(f"Error encoding: {e}")
            return []
    
    def similarity(self, text1: str, text2: str) -> float:
        """Calculate similarity between two texts."""
        if not self.model:
            return 0.0
        
        try:
            from sentence_transformers import util
            
            emb1 = self.model.encode(text1, convert_to_tensor=True)
            emb2 = self.model.encode(text2, convert_to_tensor=True)
            
            similarity = util.cos_sim(emb1, emb2)
            return float(similarity[0][0])
            
        except Exception as e:
            print(f"Error calculating similarity: {e}")
            return 0.0


# ==================== Example Usage ====================

if __name__ == "__main__":
    print("Hugging Face Providers Test\n")
    print("="*70)
    
    # Test 1: Transformers (Local)
    print("\n1. Testing Transformers Provider (Local)")
    print("-"*70)
    
    try:
        # Use a small model for testing
        provider = HuggingFaceTransformersProvider(
            model="microsoft/Phi-3-mini-4k-instruct"
        )
        
        prompt = "Explain Python in one sentence:"
        response = provider.generate(prompt, max_tokens=100)
        
        print(f"Prompt: {prompt}")
        print(f"Response: {response[:200]}...")
        
    except Exception as e:
        print(f"Error: {e}")
    
    # Test 2: Inference API (Cloud)
    print("\n\n2. Testing Inference API Provider (Cloud)")
    print("-"*70)
    
    try:
        provider = HuggingFaceInferenceProvider(
            model="mistralai/Mistral-7B-Instruct-v0.3"
        )
        
        if provider.client:
            prompt = "What is machine learning?"
            response = provider.generate(prompt, max_tokens=100)
            
            print(f"Prompt: {prompt}")
            print(f"Response: {response[:200]}...")
        else:
            print("Skipped: No API token configured")
        
    except Exception as e:
        print(f"Error: {e}")
    
    # Test 3: Embeddings
    print("\n\n3. Testing Embeddings")
    print("-"*70)
    
    try:
        embedder = HuggingFaceEmbeddings()
        
        texts = ["Python is a programming language", "I love coding in Python"]
        embeddings = embedder.encode(texts)
        
        print(f"Text 1: {texts[0]}")
        print(f"Embedding shape: {len(embeddings[0])} dimensions")
        
        similarity = embedder.similarity(texts[0], texts[1])
        print(f"\nSimilarity between texts: {similarity:.3f}")
        
    except Exception as e:
        print(f"Error: {e}")
    
    print("\n" + "="*70)
    print("Test Complete!")
    print("="*70)
    print("\nTo use these providers:")
    print("  1. Install: pip install transformers torch sentence-transformers")
    print("  2. Or use via Ollama for easier setup")
    print("  3. See HUGGINGFACE_MODELS.md for more info")
