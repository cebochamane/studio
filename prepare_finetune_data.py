import json
import re
from pathlib import Path
from tqdm import tqdm
import random

# Configuration
DATA_DIR = Path("data/processed_with_math")  # Using our processed data
OUTPUT_FILE = "data/finetune_data.jsonl"

def clean_text(text):
    """Clean text by removing null bytes and other problematic characters."""
    if not isinstance(text, str):
        text = str(text)
    # Remove null bytes and other control characters except newlines and tabs
    text = re.sub(r'[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]', '', text)
    # Remove other non-printable characters
    text = ''.join(char for char in text if char.isprintable() or char in '\n\t')
    return text.strip()

def load_and_format_data(data_dir):
    """Load processed data and format for fine-tuning."""
    data = []
    
    # Find all JSON files in the processed directory
    json_files = list(data_dir.glob("**/*.json"))
    
    print(f"Found {len(json_files)} JSON files to process...")
    
    for json_file in tqdm(json_files, desc="Processing files"):
        try:
            # Read file with error handling for encoding issues
            try:
                with open(json_file, 'r', encoding='utf-8') as f:
                    content = json.load(f)
            except UnicodeDecodeError:
                print(f"Warning: Encoding issue with {json_file}, trying with error handling...")
                with open(json_file, 'r', encoding='utf-8', errors='replace') as f:
                    content = json.load(f)
            
            # Clean the content
            if isinstance(content, dict):
                content = {k: clean_text(v) if isinstance(v, str) else v 
                         for k, v in content.items()}
                
            # Format depends on the content structure
            if 'text' in content:
                # Clean the text
                cleaned_text = clean_text(content['text'])
                if not cleaned_text.strip():
                    continue
                    
                data.append({
                    "text": cleaned_text,
                    "metadata": {
                        "source": str(json_file.relative_to(data_dir)),
                        "subject": content.get('subject', 'unknown'),
                        "grade": content.get('grade', 'unknown')
                    }
                })
            elif 'pages' in content:
                # Document with multiple pages
                for i, page in enumerate(content.get('pages', [])):
                    if 'text' in page:
                        cleaned_text = clean_text(page['text'])
                        if not cleaned_text.strip():
                            continue
                            
                        data.append({
                            "text": cleaned_text,
                            "metadata": {
                                "source": f"{json_file.relative_to(data_dir)}#page={i+1}",
                                "subject": content.get('subject', 'unknown'),
                                "grade": content.get('grade', 'unknown')
                            }
                        })
                        
        except (json.JSONDecodeError, KeyError, TypeError) as e:
            print(f"Error processing {json_file}: {str(e)}")
            continue
            
    return data

def create_qa_pairs(texts, num_questions_per_chunk=2):
    """Generate simple Q&A pairs from text chunks with improved robustness."""
    qa_pairs = []
    
    for text in texts:
        try:
            # Ensure text is clean and is a string
            if not isinstance(text, dict) or 'text' not in text:
                continue
                
            if not isinstance(text['text'], str):
                text['text'] = str(text['text'])
                
            # Clean the text
            text['text'] = clean_text(text['text'])
            
            # Skip if text is empty after cleaning
            if not text['text'].strip():
                continue
            
            # Simple way to split into sentences for Q&A generation
            sentences = [s.strip() for s in text['text'].split('.') if len(s.strip()) > 20]
            
            # Skip if not enough content
            if len(sentences) < 3:
                continue
                
            # Create Q&A pairs
            for _ in range(min(num_questions_per_chunk, len(sentences) - 1)):
                if len(sentences) < 2:
                    break
                    
                try:
                    # Ensure we have valid strings
                    if not sentences[0] or not sentences[1]:
                        continue
                        
                    # Simple Q&A generation (can be improved)
                    answer = sentences[0] + "."
                    first_word = sentences[1].split()[0] if sentences[1].split() else "this"
                    question = f"What is {first_word}?"  # Simple question
                    
                    # Clean the question and answer
                    question = clean_text(question)
                    answer = clean_text(answer)
                    
                    if not question or not answer:
                        continue
                        
                    qa_pairs.append({
                        "question": question,
                        "answer": answer,
                        "metadata": text.get('metadata', {})
                    })
                except Exception as e:
                    print(f"Error creating QA pair: {str(e)}")
                    continue
                    
                # Remove used sentences
                sentences = sentences[2:]
                
        except Exception as e:
            print(f"Error processing text for QA pairs: {str(e)}")
            continue
            
    return qa_pairs

def save_to_jsonl(data, output_file):
    """Save data in JSONL format with proper error handling."""
    # Create parent directories if they don't exist
    output_path = Path(output_file)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    
    saved_count = 0
    with open(output_file, 'w', encoding='utf-8', errors='replace') as f:
        for item in data:
            try:
                # Ensure all strings are properly encoded
                if isinstance(item, dict):
                    # Clean all string values in the item
                    cleaned_item = {}
                    for k, v in item.items():
                        if isinstance(v, str):
                            cleaned_item[k] = clean_text(v)
                        elif isinstance(v, dict):
                            cleaned_item[k] = {sk: clean_text(sv) if isinstance(sv, str) else sv 
                                            for sk, sv in v.items()}
                        else:
                            cleaned_item[k] = v
                    
                    # Skip empty text
                    if 'text' in cleaned_item and not cleaned_item['text'].strip():
                        continue
                        
                    f.write(json.dumps(cleaned_item, ensure_ascii=False) + '\n')
                    saved_count += 1
            except Exception as e:
                print(f"Error writing item: {str(e)}")
                continue
    
    print(f"\n✅ Successfully saved {saved_count} items to {output_file}")
    if saved_count < len(data):
        print(f"⚠️  Skipped {len(data) - saved_count} items due to errors")

def main():
    print("🚀 Preparing fine-tuning data...")
    print(f"Source directory: {DATA_DIR.absolute()}")
    print(f"Output file: {OUTPUT_FILE}")
    
    # Ensure data directory exists
    if not DATA_DIR.exists() or not any(DATA_DIR.glob('**/*.json')):
        print(f"❌ Error: No JSON files found in {DATA_DIR.absolute()}")
        print("Please ensure the directory exists and contains JSON files for processing.")
        return
    
    try:
        # Load and format data
        print("\n📂 Loading and formatting data...")
        formatted_data = load_and_format_data(DATA_DIR)
        
        if not formatted_data:
            print("❌ No valid data found to process. Exiting.")
            return
            
        print(f"✅ Loaded {len(formatted_data)} text chunks")
        
        # Create Q&A pairs
        print("\n❓ Generating Q&A pairs...")
        qa_pairs = create_qa_pairs(formatted_data)
        
        if not qa_pairs:
            print("❌ No valid Q&A pairs were generated. Check your input data.")
            return
            
        print(f"✅ Generated {len(qa_pairs)} Q&A pairs")
        
        # Save to JSONL
        print(f"\n💾 Saving to {OUTPUT_FILE}...")
        save_to_jsonl(qa_pairs, OUTPUT_FILE)
        
        print("\n🎉 Data preparation completed successfully!")
        print("\nNext steps:")
        print(f"1. Review the generated data in {OUTPUT_FILE}")
        print("2. Run the fine-tuning script with:")
        print(f"   python finetune_ollama.py --model llama3 --data {OUTPUT_FILE}")
        
    except Exception as e:
        print(f"\n❌ An error occurred: {str(e)}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    main()
