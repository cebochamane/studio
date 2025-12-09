"""
Test both Gemini and OpenAI for Podcast Generation
Compare the results side-by-side
"""

import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from config import GEMINI_API_KEY, OPENAI_API_KEY
from uhambo import PodcastGenerator

print("Comparing Gemini vs OpenAI for Podcast Generation\n")
print("="*70)

# Sample study content
content = """
The Pythagorean theorem is one of the most famous theorems in mathematics.
It states that in a right-angled triangle, the square of the hypotenuse 
equals the sum of the squares of the other two sides: a² + b² = c²

This theorem has practical applications in:
- Architecture and construction
- Navigation and GPS systems
- Computer graphics and game development
- Physics and engineering calculations

The theorem is named after the ancient Greek mathematician Pythagoras,
though evidence suggests it was known to earlier civilizations.
"""

topic = "The Pythagorean Theorem"

print(f"Topic: {topic}")
print(f"Content length: {len(content)} characters\n")

# Test both providers
providers = [
    ("gemini", GEMINI_API_KEY, "Google Gemini (NotebookLM's engine)"),
    ("openai", OPENAI_API_KEY, "OpenAI GPT-4")
]

results = {}

for provider, api_key, description in providers:
    print(f"\n{'='*70}")
    print(f"Testing: {description}")
    print('='*70)
    
    try:
        # Initialize generator
        gen = PodcastGenerator(
            provider=provider,
            api_key=api_key,
            host1_name="Alex",
            host2_name="Jordan"
        )
        
        print(f"✓ {provider.upper()} initialized")
        print("  Generating podcast script...")
        
        # Generate podcast
        script = gen.generate(
            content=content,
            topic=topic,
            duration_target=180,  # 3 minutes
            style="educational"
        )
        
        results[provider] = script
        
        print(f"✓ Script generated!\n")
        print(f"  Title: {script.title}")
        print(f"  Duration: {script.total_duration:.1f} seconds")
        print(f"  Segments: {len(script.segments)}")
        print(f"  Provider: {script.metadata['provider']}")
        
        # Show first 2 segments
        print(f"\n  Preview (first 2 segments):")
        for seg in script.segments[:2]:
            print(f"\n  [{seg.speaker}] ({seg.emotion}):")
            print(f"    {seg.text[:100]}{'...' if len(seg.text) > 100 else ''}")
        
        # Export
        filename = f"podcast_{provider}"
        gen.export_script(script, f"{filename}.json")
        
        text_output = gen.export_text(script)
        with open(f"{filename}.md", "w", encoding="utf-8") as f:
            f.write(text_output)
        
        print(f"\n  ✓ Exported to: {filename}.json and {filename}.md")
        
    except Exception as e:
        print(f"  ❌ Error with {provider}: {e}")
        results[provider] = None

# Comparison
print(f"\n\n{'='*70}")
print("📊 COMPARISON")
print('='*70)

if all(results.values()):
    print("\n✅ Both providers working successfully!\n")
    
    for provider, script in results.items():
        if script:
            print(f"{provider.upper()}:")
            print(f"  - Duration: {script.total_duration:.1f}s")
            print(f"  - Segments: {len(script.segments)}")
            print(f"  - Avg segment length: {script.total_duration/len(script.segments):.1f}s")
            print()
    
    print("Files generated:")
    print("  - podcast_gemini.json / .md")
    print("  - podcast_openai.json / .md")
    
    print("\n💡 Tips:")
    print("  - Gemini: Same engine as NotebookLM, great for educational content")
    print("  - OpenAI: Excellent for creative and varied conversational styles")
    print("  - Try different 'style' parameters: 'educational', 'casual', 'deep-dive'")
    
else:
    print("\n⚠️  Some providers failed. Check the errors above.")
    print("\nMake sure you have installed:")
    print("  pip install google-generativeai  # for Gemini")
    print("  pip install openai               # for OpenAI")

print(f"\n{'='*70}")
print("🎉 Test Complete!")
print('='*70)

print("\n📚 Next Steps:")
print("1. Review the generated podcast files")
print("2. Try with your own study content")
print("3. Experiment with different duration_target values")
print("4. Test different styles and host names")
print("5. Convert to audio using TTS (see PODCAST_GUIDE.md)")
