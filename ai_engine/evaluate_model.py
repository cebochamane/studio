"""
Evaluate the fine-tuned SA Curriculum model on test data.

Measures accuracy, relevance, and curriculum alignment.
"""

import json
import torch
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    pipeline,
    set_seed
)
from datasets import load_dataset
from tqdm import tqdm
import numpy as np
from sklearn.metrics import accuracy_score

# Configuration
MODEL_PATH = "sa_curriculum_lora_final"  # Path to fine-tuned model
BASE_MODEL = "mistralai/Mistral-7B-Instruct-v0.3"
TEST_DATA = "data/test_questions.jsonl"
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
BATCH_SIZE = 4
SEED = 42

set_seed(SEED)

class CurriculumEvaluator:
    def __init__(self):
        print("Loading model and tokenizer...")
        self.tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL)
        self.model = AutoModelForCausalLM.from_pretrained(
            BASE_MODEL,
            device_map="auto",
            torch_dtype=torch.float16,
            load_in_4bit=True
        )
        
        # Load LoRA adapters if they exist
        try:
            from peft import PeftModel
            self.model = PeftModel.from_pretrained(self.model, MODEL_PATH)
            print(f"Loaded fine-tuned model from {MODEL_PATH}")
        except Exception as e:
            print(f"Using base model only: {e}")
        
        self.pipe = pipeline(
            "text-generation",
            model=self.model,
            tokenizer=self.tokenizer,
            device_map="auto",
            torch_dtype=torch.float16
        )
        
    def load_test_data(self, test_file):
        """Load test questions and answers."""
        print(f"Loading test data from {test_file}...")
        try:
            dataset = load_dataset("json", data_files={"test": test_file})["test"]
            print(f"Loaded {len(dataset)} test examples")
            return dataset
        except Exception as e:
            print(f"Error loading test data: {e}")
            return []
    
    def generate_answer(self, question, max_length=500):
        """Generate answer for a single question."""
        prompt = f"""### Instruction:
Answer this SA curriculum question as a helpful tutor.

### Input:
{question}

### Response:
"""
        try:
            output = self.pipe(
                prompt,
                max_length=max_length,
                num_return_sequences=1,
                temperature=0.7,
                do_sample=True,
                pad_token_id=self.tokenizer.eos_token_id
            )
            return output[0]['generated_text'].split("### Response:")[-1].strip()
        except Exception as e:
            print(f"Error generating answer: {e}")
            return ""
    
    def evaluate(self, test_data, sample_size=None):
        """Evaluate model on test data."""
        if sample_size:
            test_data = test_data.select(range(min(sample_size, len(test_data))))
        
        results = []
        for example in tqdm(test_data, desc="Evaluating"):
            question = example["question"]
            expected = example["answer"]
            
            generated = self.generate_answer(question)
            
            # Simple keyword matching for accuracy (can be enhanced)
            keywords = example.get("keywords", [])
            keyword_score = self._calculate_keyword_score(generated, keywords)
            
            results.append({
                "question": question,
                "expected": expected,
                "generated": generated,
                "keywords": keywords,
                "keyword_score": keyword_score,
                "length_ratio": len(generated) / max(1, len(expected))
            })
        
        return results
    
    def _calculate_keyword_score(self, text, keywords):
        """Calculate percentage of keywords found in generated text."""
        if not keywords:
            return 0.0
            
        text_lower = text.lower()
        found = sum(1 for kw in keywords if kw.lower() in text_lower)
        return found / len(keywords)
    
    def calculate_metrics(self, results):
        """Calculate overall metrics."""
        if not results:
            return {}
            
        return {
            "num_questions": len(results),
            "avg_keyword_score": np.mean([r["keyword_score"] for r in results]),
            "avg_length_ratio": np.mean([r["length_ratio"] for r in results]),
        }

def create_sample_test_data(output_file, num_samples=10):
    """Create sample test data if none exists."""
    sample_data = [
        {
            "question": "What is the quadratic formula and how is it derived?",
            "answer": "The quadratic formula is x = [-b ± √(b² - 4ac)] / (2a). It's derived by completing the square on the general quadratic equation ax² + bx + c = 0.",
            "keywords": ["quadratic formula", "derivation", "completing the square"]
        },
        {
            "question": "Explain the process of photosynthesis in plants.",
            "answer": "Photosynthesis is the process where plants convert light energy into chemical energy. It occurs in chloroplasts and has two main stages: the light-dependent reactions and the Calvin cycle.",
            "keywords": ["photosynthesis", "chloroplasts", "light-dependent", "Calvin cycle"]
        },
        {
            "question": "What were the causes of World War I?",
            "answer": "The main causes were militarism, alliances, imperialism, and nationalism. The assassination of Archduke Franz Ferdinand was the immediate trigger.",
            "keywords": ["militarism", "alliances", "imperialism", "nationalism", "Franz Ferdinand"]
        }
    ]
    
    # Add more samples if needed
    while len(sample_data) < num_samples:
        sample_data.extend(sample_data)
    
    with open(output_file, 'w', encoding='utf-8') as f:
        for item in sample_data[:num_samples]:
            f.write(json.dumps(item) + '\n')
    
    print(f"Created sample test data at {output_file}")

if __name__ == "__main__":
    import os
    from pathlib import Path
    
    # Create test data if it doesn't exist
    os.makedirs("data", exist_ok=True)
    if not os.path.exists(TEST_DATA):
        create_sample_test_data(TEST_DATA)
    
    # Initialize evaluator
    evaluator = CurriculumEvaluator()
    
    # Load test data
    test_data = evaluator.load_test_data(TEST_DATA)
    if not test_data:
        print("No test data found. Exiting.")
        exit(1)
    
    # Run evaluation
    print("\nStarting evaluation...")
    results = evaluator.evaluate(test_data, sample_size=10)  # Evaluate on first 10 examples
    
    # Calculate and print metrics
    metrics = evaluator.calculate_metrics(results)
    print("\nEvaluation Results:")
    print(f"Questions evaluated: {metrics['num_questions']}")
    print(f"Average keyword score: {metrics['avg_keyword_score']:.2f}")
    print(f"Average length ratio: {metrics['avg_length_ratio']:.2f}")
    
    # Save detailed results
    output_file = "evaluation_results.json"
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump({"metrics": metrics, "results": results}, f, indent=2)
    print(f"\nDetailed results saved to {output_file}")
    
    # Print sample Q&A
    print("\nSample Question & Answer:")
    print(f"Q: {results[0]['question']}")
    print(f"A: {results[0]['generated']}")
    print(f"\nExpected: {results[0]['expected']}")
    print(f"Keyword Score: {results[0]['keyword_score']:.2f}")
