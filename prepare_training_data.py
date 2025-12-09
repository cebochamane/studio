import json
from pathlib import Path
from tqdm import tqdm

# Configuration
DATA_DIR = Path("data/processed_with_math")
OUTPUT_FILE = "data/training_data.jsonl"

def main():
    """Convert processed data into a format suitable for training."""
    # Ensure output directory exists
    Path("data").mkdir(exist_ok=True)
    
    # Find all JSON files in the processed directory
    json_files = list(DATA_DIR.glob("**/*.json"))
    
    print(f"Found {len(json_files)} JSON files to process...")
    
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as outfile:
        for json_file in tqdm(json_files, desc="Processing files"):
            try:
                with open(json_file, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                
                # Extract relevant information
                if isinstance(data, dict):
                    # Handle single document
                    if 'text' in data:
                        # Simple document with text
                        doc = {
                            'text': data['text'],
                            'metadata': {
                                'source': str(json_file.relative_to(DATA_DIR)),
                                'subject': data.get('subject', 'unknown'),
                                'grade': data.get('grade', 'unknown'),
                                'year': data.get('year', 'unknown')
                            }
                        }
                        outfile.write(json.dumps(doc, ensure_ascii=False) + '\n')
                    
                    # Handle multiple pages
                    elif 'pages' in data:
                        for i, page in enumerate(data['pages']):
                            if 'text' in page:
                                doc = {
                                    'text': page['text'],
                                    'metadata': {
                                        'source': f"{json_file.relative_to(DATA_DIR)}#page={i+1}",
                                        'subject': data.get('subject', 'unknown'),
                                        'grade': data.get('grade', 'unknown'),
                                        'year': data.get('year', 'unknown'),
                                        'page': i + 1
                                    }
                                }
                                outfile.write(json.dumps(doc, ensure_ascii=False) + '\n')
                
            except (json.JSONDecodeError, KeyError) as e:
                print(f"Error processing {json_file}: {str(e)}")
                continue
    
    print(f"\nTraining data prepared and saved to {OUTPUT_FILE}")

if __name__ == "__main__":
    main()
