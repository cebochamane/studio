# 🚀 Quick Start - Your API Keys Are Ready!

Your API keys have been configured! Here's how to use them.

---

## ✅ What's Configured

- ✅ **Gemini API Key** - For NotebookLM-style podcasts
- ✅ **OpenAI API Key** - For GPT-4 powered generation
- ✅ **Config file** - `config.py` (protected from git)

---

## 🎯 Quick Test (30 seconds)

### Test Gemini:
```bash
cd c:\Uhambo\studio\ai_engine
python test_gemini_podcast.py
```

### Test Both (Gemini + OpenAI):
```bash
python test_both_llms.py
```

---

## 💻 Basic Usage

```python
from config import GEMINI_API_KEY, OPENAI_API_KEY
from uhambo import PodcastGenerator

# Use Gemini (NotebookLM-style)
gen = PodcastGenerator(provider="gemini", api_key=GEMINI_API_KEY)

# Or use OpenAI
gen = PodcastGenerator(provider="openai", api_key=OPENAI_API_KEY)

# Generate podcast
script = gen.generate(
    content="Your study material here...",
    topic="Topic Name",
    duration_target=300  # 5 minutes
)

# Export
gen.export_script(script, "my_podcast.json")
print(gen.export_text(script))
```

---

## 📝 Example: Generate Study Podcast

```python
from config import GEMINI_API_KEY
from uhambo import PodcastGenerator

# Your study notes
content = """
Photosynthesis is the process by which plants convert light energy into chemical energy.
It occurs in chloroplasts and involves two main stages:
1. Light-dependent reactions (in thylakoids)
2. Light-independent reactions (Calvin cycle in stroma)

The overall equation: 6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂
"""

# Generate podcast
gen = PodcastGenerator(provider="gemini", api_key=GEMINI_API_KEY)

script = gen.generate(
    content=content,
    topic="Photosynthesis Explained",
    duration_target=240,  # 4 minutes
    style="educational"
)

# Save it
gen.export_script(script, "photosynthesis_podcast.json")

# Print the conversation
for segment in script.segments:
    print(f"[{segment.speaker}]: {segment.text}\n")
```

---

## 🎨 Customization Options

### Different Styles:
```python
# Educational (default)
script = gen.generate(content, topic, style="educational")

# Casual conversation
script = gen.generate(content, topic, style="casual")

# Deep dive
script = gen.generate(content, topic, style="deep-dive")
```

### Custom Host Names:
```python
gen = PodcastGenerator(
    provider="gemini",
    api_key=GEMINI_API_KEY,
    host1_name="Professor Smith",
    host2_name="Student Sarah"
)
```

### Different Durations:
```python
# Short (2 min)
script = gen.generate(content, topic, duration_target=120)

# Medium (5 min)
script = gen.generate(content, topic, duration_target=300)

# Long (10 min)
script = gen.generate(content, topic, duration_target=600)
```

---

## 🔊 Convert to Audio

After generating a script, convert it to audio using TTS:

### Using Google Cloud TTS:
```python
from google.cloud import texttospeech

ssml = gen.to_ssml(script)
client = texttospeech.TextToSpeechClient()

synthesis_input = texttospeech.SynthesisInput(ssml=ssml)
voice = texttospeech.VoiceSelectionParams(
    language_code="en-US",
    name="en-US-Neural2-A"
)
audio_config = texttospeech.AudioConfig(
    audio_encoding=texttospeech.AudioEncoding.MP3
)

response = client.synthesize_speech(
    input=synthesis_input,
    voice=voice,
    audio_config=audio_config
)

with open("podcast.mp3", "wb") as out:
    out.write(response.audio_content)
```

---

## 📚 Available Test Scripts

1. **`test_gemini_podcast.py`** - Test Gemini only
2. **`test_both_llms.py`** - Compare Gemini vs OpenAI
3. **`test_podcast.py`** - Test all providers (including Claude, Ollama)

---

## 🛠️ Install Additional Packages (if needed)

```bash
# For Gemini
pip install google-generativeai

# For OpenAI (already installed)
pip install openai

# For Claude (already installed)
pip install anthropic

# For Google Cloud TTS (optional)
pip install google-cloud-texttospeech
```

---

## 📖 Full Documentation

- **`PODCAST_GUIDE.md`** - Complete podcast generation guide
- **`QUICKSTART.md`** - General AI engine quick start
- **`README.md`** - Full documentation

---

## 🎯 Next Steps

1. **Run a test**:
   ```bash
   python test_gemini_podcast.py
   ```

2. **Try with your own content**:
   - Copy `test_gemini_podcast.py`
   - Replace the `content` variable with your study material
   - Run it!

3. **Integrate into your app**:
   - Import: `from uhambo import PodcastGenerator`
   - Use the API shown above
   - See `PODCAST_GUIDE.md` for Flask/React integration

---

## ⚠️ Important Notes

- ✅ Your `config.py` is protected by `.gitignore`
- ✅ API keys won't be committed to git
- ⚠️ Don't share your API keys publicly
- 💡 Gemini is free tier available, OpenAI is pay-per-use

---

## 🎉 You're Ready!

Your Uhambo AI Engine is fully configured with:
- ✅ Gemini API (NotebookLM-style)
- ✅ OpenAI API (GPT-4)
- ✅ Multi-LLM podcast generation
- ✅ All 8 core AI modules

**Start generating podcasts now!** 🎙️

```bash
python test_gemini_podcast.py
```
