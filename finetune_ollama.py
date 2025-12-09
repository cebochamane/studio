import json
import subprocess
import time
from pathlib import Path
import argparse
import os
# Configuration
DEFAULT_MODEL = "llama3"  # Default model to fine-tune
TRAINING_DATA = "data/finetune_data.jsonl"
OUTPUT_DIR = "finetuned_models"

def check_ollama_installed():
    """Check if Ollama is installed and accessible."""
    try:
        result = subprocess.run(["ollama", "--version"], 
                              capture_output=True, 
                              text=True)
        if result.returncode == 0:
            print(f"✅ Ollama is installed: {result.stdout.strip()}")
            return True
        else:
            print("❌ Ollama is not properly installed.")
            return False
    except FileNotFoundError:
        print("❌ Ollama is not installed. Please install it from https://ollama.ai/")
        return False

def check_model_available(model_name: str) -> bool:
    """Check if the base model is available in Ollama."""
    try:
        result = subprocess.run(["ollama", "list"], 
                              capture_output=True, 
                              text=True)
        return model_name in result.stdout
    except Exception as e:
        print(f"❌ Error checking for model: {str(e)}")
        return False

def prepare_modelfile(training_data_path: str, base_model: str = DEFAULT_MODEL) -> str:
    """Create a Modelfile for Ollama fine-tuning."""
    modelfile_content = f"""FROM {base_model}
SYSTEM \"\"\"You are a helpful AI tutor specialized in the South African curriculum. 
You provide clear, concise, and accurate explanations for students.\"\"\"

# Training data will be loaded from {training_data_path}
"""
    
    modelfile_path = "Modelfile"
    with open(modelfile_path, 'w', encoding='utf-8') as f:
        f.write(modelfile_content)
    
    return modelfile_path

def start_finetuning(model_name: str, training_data: str, max_examples=100):
    """Start the fine-tuning process with the correct Ollama format."""
    print(f"🚀 Starting fine-tuning of {model_name}...")
    print("This may take a while. Please be patient...")
    
    modelfile_path = "Modelfile"

    try:
        # Create the Modelfile
        with open(modelfile_path, 'w', encoding='utf-8') as f:
            # Base model
            f.write(f"from {model_name}\n\n")

            # System prompt (single line to avoid parsing issues)
            f.write('system "You are a helpful AI tutor specialized in the South African curriculum. ' +
                   'You provide clear, concise, and accurate explanations for students."\n\n')

            # Global parameters (set once, not per-example)
            f.write("parameter temperature 0.7\n")
            f.write("parameter top_p 0.9\n")
            f.write("parameter num_ctx 2048\n\n")

            f.write("# Training data examples\n")

            # Add training examples with proper escaping
            with open(training_data, 'r', encoding='utf-8') as data_file:
                for i, line in enumerate(data_file, 1):
                    if i > max_examples:
                        break
                    try:
                        data = json.loads(line)
                        # Clean and escape the text
                        question = data["question"].replace('"', '\\"').replace('\n', ' ').strip()
                        answer = data["answer"].replace('"', '\\"').replace('\n', ' ').strip()

                        f.write(f"# Example {i}\n")
                        f.write(f'message user "{question}"\n')
                        f.write(f'message assistant "{answer}"\n\n')

                        if i % 10 == 0:
                            print(f"Processed {i} training examples...")

                    except (json.JSONDecodeError, KeyError) as e:
                        print(f"Skipping malformed line {i}: {e}")
                        continue

        print(f"\n🔄 Starting the fine-tuning process with {max_examples} examples...")
        print("This may take a while. Please be patient...")

        cmd = ["ollama", "create", "sa-tutor", "-f", modelfile_path]

        process = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )

        # Stream output
        while True:
            output = process.stdout.readline()
            if output == "" and process.poll() is not None:
                break
            if output:
                print(output.strip())

        _, stderr = process.communicate()
        if process.returncode != 0:
            print(f"❌ Error during fine-tuning: {stderr}")
            return False

        print("\n✅ Fine-tuning completed successfully!")
        print("\nYou can now use your fine-tuned model with:")
        print("  ollama run sa-tutor")

        return True

    except Exception as e:
        print(f"❌ Error during fine-tuning: {str(e)}")
        return False

    finally:
        # Keep the Modelfile for inspection
        if os.path.exists(modelfile_path):
            print(f"\n📝 Modelfile saved to: {os.path.abspath(modelfile_path)}")
            print("You can inspect it and delete it manually when done.")


def main():
    parser = argparse.ArgumentParser(description='Fine-tune an Ollama model with custom data')
    parser.add_argument('--model', type=str, default=DEFAULT_MODEL,
                      help=f'Base model to fine-tune (default: {DEFAULT_MODEL})')
    parser.add_argument('--data', type=str, default=TRAINING_DATA,
                      help=f'Path to training data (default: {TRAINING_DATA})')
    parser.add_argument('--max_examples', type=int, default=100,
                      help='Maximum number of training examples to use (default: 100)')
    
    args = parser.parse_args()
    
    # Call start_finetuning with the parsed arguments
    success = start_finetuning(args.model, args.data, args.max_examples)
    
    print("🔍 Checking system requirements...")
    if not check_ollama_installed():
        return
    
    print(f"\n🔍 Checking if model '{args.model}' is available...")
    if not check_model_available(args.model):
        print(f"\nModel '{args.model}' is not available. Please pull it first:")
        print(f"ollama pull {args.model}")
        return
    
    print("\n📊 Starting fine-tuning process...")
    print(f"- Base model: {args.model}")
    print(f"- Training data: {args.data}")
    
    # Start fine-tuning
    success = start_finetuning(args.model, args.data)
    
    if success:
        print("\n🎉 Fine-tuning completed! You can now use your model with:")
        print("ollama run sa-tutor")
    else:
        print("\n❌ Fine-tuning failed. Please check the error messages above.")

if __name__ == "__main__":
    main()
