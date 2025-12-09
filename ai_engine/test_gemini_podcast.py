"""
Test Gemini API with Podcast Generator
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from config import GEMINI_API_KEY
from uhambo import PodcastGenerator

print("Testing Gemini API for Podcast Generation\n")
print("="*70)

# Sample study content
content = """
Python is a high-level, interpreted programming language created by Guido van Rossum.
It emphasizes code readability and simplicity, making it perfect for beginners.

Key features of Python:
- Easy to learn and read
- Extensive standard library
- Great for web development, data science, and AI
- Large community and ecosystem

Python is used by companies like Google, Netflix, and NASA.
"""

topic = "Introduction to Python Programming"

print(f"Content: {topic}")
print(f"API Key: {GEMINI_API_KEY[:20]}...")
print("\nGenerating podcast with Gemini...\n")

try:
    # Initialize generator with Gemini
    gen = PodcastGenerator(
        provider="gemini",
        api_key=GEMINI_API_KEY,
        host1_name="Alex",
        host2_name="Jordan"
    )
    
    print("✓ Generator initialized successfully")
    
    # Generate podcast
    script = gen.generate(
        content=content,
        topic=topic,
        duration_target=120,  # 2 minutes
        style="educational"
    )
    
    print(f"✓ Podcast generated successfully!\n")
    print("="*70)
    print(f"Title: {script.title}")
    print(f"Duration: {script.total_duration:.1f} seconds")
    print(f"Segments: {len(script.segments)}")
    print(f"Provider: {script.metadata['provider']}")
    print("="*70)
    
    # Display the conversation
    print("\n📝 Podcast Script:\n")
    for i, segment in enumerate(script.segments, 1):
        print(f"{i}. [{segment.speaker}] ({segment.emotion}):")
        print(f"   {segment.text}\n")
    
    # Export options
    print("="*70)
    print("Export Options:")
    print("="*70)
    
    # Save as JSON
    gen.export_script(script, "my_podcast.json")
    print("✓ Saved to: my_podcast.json")
    
    # Save as Markdown
    text_output = gen.export_text(script)
    with open("my_podcast.md", "w", encoding="utf-8") as f:
        f.write(text_output)
    print("✓ Saved to: my_podcast.md")
    
    # Generate SSML for TTS
    ssml_output = gen.to_ssml(script)
    with open("my_podcast.ssml", "w", encoding="utf-8") as f:
        f.write(ssml_output)
    print("✓ Saved to: my_podcast.ssml")
    
    print("\n" + "="*70)
    print("🎉 SUCCESS! Your Gemini API key is working perfectly!")
    print("="*70)
    
    print("\nNext steps:")
    print("1. Check the generated files (my_podcast.json, .md, .ssml)")
    print("2. Try different topics and content")
    print("3. Adjust duration_target for longer/shorter podcasts")
    print("4. Experiment with different styles: 'educational', 'casual', 'deep-dive'")
    
except Exception as e:
    print(f"\n❌ Error: {e}")
    print("\nTroubleshooting:")
    print("1. Make sure google-generativeai is installed:")
    print("   pip install google-generativeai")
    print("2. Check your API key is correct")
    print("3. Verify you have internet connection")
