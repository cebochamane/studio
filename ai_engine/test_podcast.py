"""
Test script for AI Podcast Generator (NotebookLM-style)
"""

from uhambo import PodcastGenerator

print("🎙️  Uhambo AI Podcast Generator Test\n")
print("="*70)

# Sample study content
content = """
The Pythagorean theorem is a fundamental principle in geometry. It states that 
in a right-angled triangle, the square of the length of the hypotenuse (the side 
opposite the right angle) is equal to the sum of the squares of the lengths of 
the other two sides.

Mathematically: a² + b² = c²

This theorem has numerous practical applications:
1. Construction and Architecture - ensuring buildings are square and level
2. Navigation - calculating distances and routes
3. Computer Graphics - rendering 3D objects and calculating distances
4. Physics - analyzing forces and motion

The theorem was known to ancient civilizations, but it's named after the Greek 
mathematician Pythagoras who provided one of the first known proofs around 500 BCE.
"""

topic = "The Pythagorean Theorem"

print(f"Topic: {topic}")
print(f"Content length: {len(content)} characters\n")

# Test with different providers
providers_to_test = [
    ("gemini", "Google Gemini (NotebookLM's engine)"),
    ("openai", "OpenAI GPT-4"),
    ("claude", "Anthropic Claude"),
    ("ollama", "Ollama (Local)")
]

for provider, description in providers_to_test:
    print(f"\n{'='*70}")
    print(f"Testing: {description}")
    print('='*70)
    
    try:
        # Initialize generator
        gen = PodcastGenerator(
            provider=provider,
            host1_name="Alex",
            host2_name="Jordan"
        )
        
        print(f"✓ Generator initialized with {provider}")
        
        # Generate podcast
        print("  Generating podcast script...")
        script = gen.generate(
            content=content,
            topic=topic,
            duration_target=180,  # 3 minutes
            style="educational"
        )
        
        print(f"✓ Script generated!")
        print(f"  Title: {script.title}")
        print(f"  Duration: {script.total_duration:.1f} seconds")
        print(f"  Segments: {len(script.segments)}")
        print(f"  Provider: {script.metadata.get('provider', 'unknown')}")
        
        # Show first 2 segments
        print(f"\n  Preview (first 2 segments):")
        for i, seg in enumerate(script.segments[:2]):
            print(f"\n  [{seg.speaker}] ({seg.emotion}):")
            print(f"    {seg.text[:100]}{'...' if len(seg.text) > 100 else ''}")
        
        if len(script.segments) > 2:
            print(f"\n  ... and {len(script.segments) - 2} more segments")
        
        # Export options
        print(f"\n  Export options:")
        print(f"    - JSON: gen.export_script(script, 'podcast.json')")
        print(f"    - Text: gen.export_text(script)")
        print(f"    - SSML: gen.to_ssml(script)")
        
    except Exception as e:
        print(f"✗ Error with {provider}: {e}")
        print(f"  Note: Make sure API key is set or service is running")

print(f"\n{'='*70}")
print("Test Complete!")
print('='*70)

print("""
To use a specific provider, set the appropriate API key:

  Gemini:  export GEMINI_API_KEY='your-key'
  OpenAI:  export OPENAI_API_KEY='your-key'
  Claude:  export ANTHROPIC_API_KEY='your-key'
  Ollama:  ollama serve (run locally)

Get API keys:
  - Gemini: https://makersuite.google.com/app/apikey
  - OpenAI: https://platform.openai.com/api-keys
  - Claude: https://console.anthropic.com/
  - Ollama: https://ollama.com (free, local)

For full documentation, see: PODCAST_GUIDE.md
""")

# Example: Generate and save
print("\n" + "="*70)
print("Example: Generate and Save")
print("="*70)

try:
    gen = PodcastGenerator(provider="gemini")  # or "openai", "claude", "ollama"
    script = gen.generate(content, topic, duration_target=180)
    
    # Save as JSON
    gen.export_script(script, "example_podcast.json")
    print("✓ Saved to: example_podcast.json")
    
    # Save as text
    text_output = gen.export_text(script)
    with open("example_podcast.md", "w", encoding="utf-8") as f:
        f.write(text_output)
    print("✓ Saved to: example_podcast.md")
    
    # Generate SSML
    ssml_output = gen.to_ssml(script)
    with open("example_podcast.ssml", "w", encoding="utf-8") as f:
        f.write(ssml_output)
    print("✓ Saved to: example_podcast.ssml")
    
    print("\nFiles generated successfully!")
    
except Exception as e:
    print(f"Note: To generate files, configure an API key first")
    print(f"Error: {e}")
