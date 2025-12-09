# 🤗 Hugging Face Models for Uhambo AI Engine

Alternative open-source models you can use instead of Gemini/OpenAI.

---

## 🎯 Best Models by Category

### 1. **Text Generation (Podcast Scripts)**

#### **Llama 3.1** ⭐ (Recommended)
- **Model**: `meta-llama/Llama-3.1-8B-Instruct`
- **Size**: 8B parameters
- **Best for**: High-quality conversational text
- **How to use**: Via Ollama (easiest) or Transformers

```bash
# Via Ollama (recommended)
ollama pull llama3.1
```

```python
# Via Hugging Face
from transformers import pipeline

generator = pipeline(
    "text-generation",
    model="meta-llama/Llama-3.1-8B-Instruct",
    device="cuda"  # or "cpu"
)
```

#### **Mistral 7B** ⭐
- **Model**: `mistralai/Mistral-7B-Instruct-v0.3`
- **Size**: 7B parameters
- **Best for**: Fast, efficient generation
- **Pros**: Smaller, faster than Llama

```bash
ollama pull mistral
```

#### **Phi-3 Mini**
- **Model**: `microsoft/Phi-3-mini-4k-instruct`
- **Size**: 3.8B parameters
- **Best for**: Low-resource environments
- **Pros**: Very small, runs on CPU

#### **Gemma 2**
- **Model**: `google/gemma-2-9b-it`
- **Size**: 9B parameters
- **Best for**: Google ecosystem integration
- **Pros**: From Google, good quality

---

### 2. **Text-to-Speech (Audio Generation)**

#### **Bark** ⭐ (Most Expressive)
- **Model**: `suno/bark`
- **Best for**: Realistic, expressive speech
- **Features**: Multiple languages, emotions, sound effects
- **Size**: ~1GB

```python
from transformers import AutoProcessor, BarkModel

processor = AutoProcessor.from_pretrained("suno/bark")
model = BarkModel.from_pretrained("suno/bark")

inputs = processor("Hello, this is a podcast!", voice_preset="v2/en_speaker_6")
audio = model.generate(**inputs)
```

#### **SpeechT5** (Microsoft)
- **Model**: `microsoft/speecht5_tts`
- **Best for**: Clear, natural speech
- **Pros**: Good quality, moderate size

```python
from transformers import SpeechT5Processor, SpeechT5ForTextToSpeech

processor = SpeechT5Processor.from_pretrained("microsoft/speecht5_tts")
model = SpeechT5ForTextToSpeech.from_pretrained("microsoft/speecht5_tts")
```

#### **XTTS v2** (Coqui)
- **Model**: `coqui/XTTS-v2`
- **Best for**: Voice cloning
- **Features**: Clone any voice with 6 seconds of audio

#### **MMS-TTS** (Meta)
- **Model**: `facebook/mms-tts-eng`
- **Best for**: Multi-language support
- **Features**: 1100+ languages

---

### 3. **Embeddings (RAG/Semantic Search)**

#### **all-MiniLM-L6-v2** ⭐ (Fastest)
- **Model**: `sentence-transformers/all-MiniLM-L6-v2`
- **Size**: 80MB
- **Best for**: Fast semantic search
- **Pros**: Very small, very fast

```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer('all-MiniLM-L6-v2')
embeddings = model.encode(["Python is great", "I love coding"])
```

#### **BGE Small** (Best Quality/Size)
- **Model**: `BAAI/bge-small-en-v1.5`
- **Size**: 133MB
- **Best for**: Balanced performance
- **Pros**: Better quality than MiniLM, still small

#### **E5 Small**
- **Model**: `intfloat/e5-small-v2`
- **Size**: 133MB
- **Best for**: General-purpose embeddings

#### **all-mpnet-base-v2** (Best Quality)
- **Model**: `sentence-transformers/all-mpnet-base-v2`
- **Size**: 420MB
- **Best for**: Highest quality embeddings
- **Pros**: Best performance

---

### 4. **Conversational Models**

#### **DialoGPT** (Microsoft)
- **Model**: `microsoft/DialoGPT-medium`
- **Best for**: Chatbot-style conversations
- **Use case**: Interactive dialogue

#### **Blenderbot** (Meta)
- **Model**: `facebook/blenderbot-400M-distill`
- **Best for**: Engaging conversations
- **Features**: Personality, empathy

---

## 🚀 Integration Guide

### Option 1: Ollama (Easiest, Local)

**Install Ollama:**
```bash
# Windows: Download from https://ollama.com
# Mac: brew install ollama
# Linux: curl https://ollama.ai/install.sh | sh
```

**Pull models:**
```bash
ollama pull llama3.1      # 8B model
ollama pull mistral       # 7B model
ollama pull phi3          # 3.8B model
ollama pull gemma2        # 9B model
```

**Use in Uhambo:**
```python
from uhambo import PodcastGenerator

gen = PodcastGenerator(
    provider="ollama",
    model="llama3.1"
)

script = gen.generate(content, topic)
```

---

### Option 2: Hugging Face Transformers

**Install:**
```bash
pip install transformers torch
```

**Use for text generation:**
```python
from transformers import pipeline

generator = pipeline(
    "text-generation",
    model="meta-llama/Llama-3.1-8B-Instruct"
)

result = generator(
    "Create a podcast about Python",
    max_length=500,
    temperature=0.7
)
```

---

### Option 3: Hugging Face Inference API

**Install:**
```bash
pip install huggingface_hub
```

**Get API token:**
- Go to https://huggingface.co/settings/tokens
- Create a new token

**Use:**
```python
from huggingface_hub import InferenceClient

client = InferenceClient(token="hf_...")

response = client.text_generation(
    "Create a podcast about ML",
    model="meta-llama/Llama-3.1-8B-Instruct"
)
```

---

## 📊 Model Comparison

### Text Generation Models

| Model | Size | Speed | Quality | RAM | Best For |
|-------|------|-------|---------|-----|----------|
| **Llama 3.1 8B** | 8B | Medium | Excellent | 16GB | General use |
| **Mistral 7B** | 7B | Fast | Excellent | 14GB | Speed |
| **Phi-3 Mini** | 3.8B | Very Fast | Good | 8GB | Low resources |
| **Gemma 2 9B** | 9B | Medium | Excellent | 18GB | Google ecosystem |

### TTS Models

| Model | Size | Quality | Speed | Features |
|-------|------|---------|-------|----------|
| **Bark** | ~1GB | Excellent | Slow | Emotions, effects |
| **SpeechT5** | ~500MB | Good | Fast | Clear speech |
| **XTTS v2** | ~1.5GB | Excellent | Medium | Voice cloning |
| **MMS-TTS** | ~300MB | Good | Fast | 1100+ languages |

### Embedding Models

| Model | Size | Speed | Quality | Best For |
|-------|------|-------|---------|----------|
| **MiniLM-L6** | 80MB | Very Fast | Good | Speed |
| **BGE Small** | 133MB | Fast | Very Good | Balance |
| **E5 Small** | 133MB | Fast | Very Good | General |
| **MPNet Base** | 420MB | Medium | Excellent | Quality |

---

## 💡 Recommendations by Use Case

### For Students (Limited Resources)
```python
# Text: Phi-3 Mini (3.8B)
ollama pull phi3

# TTS: SpeechT5 (fast, clear)
# Embeddings: MiniLM-L6 (small, fast)
```

### For Production (Best Quality)
```python
# Text: Llama 3.1 8B
ollama pull llama3.1

# TTS: Bark (expressive)
# Embeddings: MPNet Base (best quality)
```

### For Development (Fast Iteration)
```python
# Text: Mistral 7B
ollama pull mistral

# TTS: SpeechT5
# Embeddings: BGE Small
```

---

## 🔧 Add Hugging Face Provider to Uhambo

Create a new provider in `uhambo/podcast.py`:

```python
class HuggingFaceProvider(LLMProvider):
    """Hugging Face Transformers provider."""
    
    def __init__(self, model: str = "meta-llama/Llama-3.1-8B-Instruct"):
        self.model = model
        self.pipeline = None
        
        try:
            from transformers import pipeline
            self.pipeline = pipeline(
                "text-generation",
                model=self.model,
                device="cuda" if torch.cuda.is_available() else "cpu"
            )
        except ImportError:
            print("Install: pip install transformers torch")
    
    def generate(self, prompt: str, **kwargs) -> str:
        if not self.pipeline:
            return "Please install transformers"
        
        result = self.pipeline(
            prompt,
            max_length=kwargs.get("max_tokens", 2000),
            temperature=kwargs.get("temperature", 0.7),
            do_sample=True
        )
        
        return result[0]["generated_text"]
```

**Usage:**
```python
gen = PodcastGenerator(
    provider="huggingface",
    model="meta-llama/Llama-3.1-8B-Instruct"
)
```

---

## 📚 Resources

### Hugging Face Links
- **Models Hub**: https://huggingface.co/models
- **Text Generation**: https://huggingface.co/models?pipeline_tag=text-generation
- **TTS**: https://huggingface.co/models?pipeline_tag=text-to-speech
- **Embeddings**: https://huggingface.co/models?pipeline_tag=feature-extraction

### Documentation
- **Transformers**: https://huggingface.co/docs/transformers
- **Sentence Transformers**: https://www.sbert.net/
- **Ollama**: https://ollama.com/library

### Benchmarks
- **LLM Leaderboard**: https://huggingface.co/spaces/HuggingFaceH4/open_llm_leaderboard
- **MTEB (Embeddings)**: https://huggingface.co/spaces/mteb/leaderboard

---

## 🎯 Quick Start

### 1. Install Ollama (Easiest)
```bash
# Download from https://ollama.com
ollama pull llama3.1
```

### 2. Test with Uhambo
```python
from uhambo import PodcastGenerator

gen = PodcastGenerator(provider="ollama", model="llama3.1")
script = gen.generate("Python basics", "Learn Python")
```

### 3. Compare Results
```python
# Try different models
models = ["llama3.1", "mistral", "phi3", "gemma2"]

for model in models:
    gen = PodcastGenerator(provider="ollama", model=model)
    script = gen.generate(content, topic)
    print(f"{model}: {len(script.segments)} segments")
```

---

## ✅ Summary

**Best Overall**: Llama 3.1 8B (via Ollama)
- Free, local, high quality
- Easy to install and use
- Great for podcast generation

**Best for Speed**: Mistral 7B
- Faster than Llama
- Still excellent quality

**Best for Low Resources**: Phi-3 Mini
- Runs on CPU
- Small memory footprint

**Best TTS**: Bark
- Most expressive
- Natural sounding

**Best Embeddings**: BGE Small
- Good balance of size/quality
- Fast performance

---

**Start with Ollama + Llama 3.1 for the best experience!** 🚀
