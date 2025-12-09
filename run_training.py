# run_training.py
import subprocess
import sys

def main():
    # Run the dataset creation
    print("[*] Creating clean dataset...")
    result = subprocess.run(
        [sys.executable, "create_clean_dataset.py"], 
        capture_output=True, 
        text=True
    )
    print(result.stdout)
    if result.stderr:
        print("Error:", result.stderr)
        return

    # Run the fine-tuning
    print("\n[*] Starting fine-tuning with clean data...")
    result = subprocess.run(
        [sys.executable, "finetune_ollama.py", 
         "--model", "llama3", 
         "--data", "data/finetune_clean.jsonl",
         "--max_examples", "5"],
        capture_output=True,
        text=True
    )
    
    print(result.stdout)
    if result.stderr:
        print("Error:", result.stderr)

    print("\n[+] Fine-tuning process completed!")
    print("You can now test your model with:")
    print("ollama run sa-tutor")

if __name__ == "__main__":
    main()