import os
import json
import torch
from pathlib import Path
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    TrainingArguments,
    pipeline,
    logging
)
from peft import LoraConfig, get_peft_model
from trl import SFTTrainer
from datasets import Dataset

# Configuration
MODEL_NAME = "mistralai/Mistral-7B-v0.1"  # Efficient 7B parameter model
OUTPUT_DIR = "trained_models/mistral7b-sa-curriculum"
DATA_DIR = Path("data/processed_with_math")

# Disable unnecessary logging
logging.set_verbosity_error()
os.environ["WANDB_DISABLED"] = "true"

# Ensure output directory exists
os.makedirs(OUTPUT_DIR, exist_ok=True)

def load_training_data(data_dir):
    """Load and prepare training data from the processed JSONL files."""
    data = []
    for jsonl_file in data_dir.glob("**/*.jsonl"):
        with open(jsonl_file, 'r', encoding='utf-8') as f:
            for line in f:
                try:
                    data.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
    
    # Create a dataset with text and metadata
    texts = [f"### Subject: {d.get('subject', 'N/A')}\n"
             f"### Grade: {d.get('grade', 'N/A')}\n"
             f"### Content:\n{d['text']}"
             for d in data]
    
    return Dataset.from_dict({"text": texts})

def train():
    # Local training - no wandb
    
    # Load tokenizer and model with 4-bit quantization
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, trust_remote_code=True)
    tokenizer.pad_token = tokenizer.eos_token
    
    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16,
        bnb_4bit_use_double_quant=True,
    )
    
    model = AutoModelForCausalLM.from_pretrained(
        MODEL_NAME,
        quantization_config=bnb_config,
        device_map="auto",
        trust_remote_code=True,
    )
    
    # Set up LoRA configuration
    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
    )
    
    model = get_peft_model(model, lora_config)
    
    # Load training data
    print("Loading training data...")
    train_dataset = load_training_data(DATA_DIR)
    
    # Set up training arguments
    training_args = TrainingArguments(
        output_dir=OUTPUT_DIR,
        per_device_train_batch_size=2,  # Reduced batch size to fit in memory
        gradient_accumulation_steps=4,
        learning_rate=1e-5,  # Lower learning rate for more stable training
        logging_steps=10,
        max_steps=500,  # Fewer steps to reduce training time
        save_steps=100,
        save_total_limit=2,
        fp16=True,
        optim="paged_adamw_32bit",
        report_to=None,  # Disable all logging
        ddp_find_unused_parameters=False,
    )
    
    # Initialize trainer
    trainer = SFTTrainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        dataset_text_field="text",
        max_seq_length=2048,
        tokenizer=tokenizer,
    )
    
    # Start training
    print("Starting training...")
    trainer.train()
    
    # Save the final model
    trainer.save_model(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    
    print(f"Training complete! Model saved to {OUTPUT_DIR}")

if __name__ == "__main__":
    train()
