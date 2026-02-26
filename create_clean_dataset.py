import json
import re
import html
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple
import unicodedata
from dataclasses import dataclass, asdict
import random

@dataclass
class CurriculumItem:
    """Structured representation of a curriculum question-answer pair."""
    subject: str
    grade: int
    topic: str
    subtopic: str = ""
    question: str = ""
    answer: str = ""
    source: str = "generated"  # 'generated', 'caps', 'past_paper', 'textbook'
    difficulty: str = "medium"  # 'easy', 'medium', 'hard'
    cognitive_level: str = "application"  # 'knowledge', 'comprehension', 'application', 'analysis', 'evaluation'
    language: str = "en"
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization."""
        return asdict(self)

class CurriculumDatasetGenerator:
    """Generates and processes curriculum-aligned Q&A pairs."""
    
    def __init__(self, output_dir: str = "data"):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.examples: List[Dict[str, Any]] = []
        
    def clean_text(self, text: str) -> str:
        """Clean and normalize text."""
        if not text:
            return ""
            
        # Convert to unicode and normalize
        text = str(text)
        text = unicodedata.normalize('NFKC', text)
        
        # Replace common OCR/formatting artifacts
        replacements = {
            'â€™': "'", 'â€“': '-', 'â€œ': '"', 'â€': '"', 'â€˜': "'",
            'â€"': '-', 'â€”': '-', 'â€¢': '-', 'â€¦': '...', 'â€': "'"
        }
        
        for old, new in replacements.items():
            text = text.replace(old, new)
            
        # Remove non-printable characters except basic punctuation
        text = ''.join(char for char in text if char.isprintable() or char in '.,;:!?()[]{}<>/\"\'')
        
        # Normalize whitespace
        text = ' '.join(text.split())
        
        return text.strip()
    
    def generate_math_examples(self) -> List[CurriculumItem]:
        """Generate mathematics curriculum examples."""
        examples = []
        
        # Grade 10-12 Algebra
        examples.append(CurriculumItem(
            subject="Mathematics",
            grade=10,
            topic="Algebra",
            question="Solve for x: 2x + 5 = 15",
            answer=("To solve 2x + 5 = 15:\n"
                   "1. Subtract 5 from both sides: 2x = 10\n"
                   "2. Divide both sides by 2: x = 5\n\n"
                   "Answer: x = 5"),
            source="generated",
            difficulty="easy",
            cognitive_level="application"
        ))
        
        # Grade 11-12 Calculus
        examples.append(CurriculumItem(
            subject="Mathematics",
            grade=12,
            topic="Calculus",
            subtopic="Differentiation",
            question="Find the derivative of f(x) = 3x² + 4x - 5",
            answer=("Using the power rule (d/dx[x^n] = n*x^(n-1)):\n\n"
                   "f(x) = 3x² + 4x - 5\n"
                   "f'(x) = 2*3x^(2-1) + 1*4x^(1-1) - 0\n"
                   "f'(x) = 6x + 4\n\n"
                   "The derivative is f'(x) = 6x + 4"),
            source="generated",
            difficulty="medium",
            cognitive_level="application"
        ))
        
        return examples
    
    def generate_science_examples(self) -> List[CurriculumItem]:
        """Generate physical sciences examples."""
        examples = []
        
        # Physics - Newton's Laws
        examples.append(CurriculumItem(
            subject="Physical Sciences",
            grade=11,
            topic="Mechanics",
            subtopic="Newton's Laws",
            question="A 5kg box is pushed with a force of 20N. If the coefficient of kinetic friction is 0.3, what is the acceleration of the box?",
            answer=("Given: m = 5kg, F_applied = 20N, μ_k = 0.3\n\n"
                   "1. Calculate normal force (N) = mg = 5kg * 9.8m/s² = 49N\n"
                   "2. Friction force (F_friction) = μ_k * N = 0.3 * 49N = 14.7N\n"
                   "3. Net force (F_net) = F_applied - F_friction = 20N - 14.7N = 5.3N\n"
                   "4. a = F_net/m = 5.3N / 5kg = 1.06 m/s²\n\n"
                   "The box accelerates at 1.06 m/s²"),
            source="generated",
            difficulty="hard",
            cognitive_level="analysis"
        ))
         
        # Chemistry - Stoichiometry
        examples.append(CurriculumItem(
            subject="Physical Sciences",
            grade=12,
            topic="Chemistry",
            subtopic="Stoichiometry",
            question="How many grams of water are produced from the complete combustion of 16g of methane (CH₄)?",
            answer=("Balanced equation: CH₄ + 2O₂ → CO₂ + 2H₂O\n\n"
                   "1. Molar mass of CH₄ = 12 + (4×1) = 16 g/mol\n"
                   "2. Moles of CH₄ = 16g / 16 g/mol = 1 mole\n"
                   "3. From equation: 1 mole CH₄ → 2 moles H₂O\n"
                   "4. Molar mass of H₂O = (2×1) + 16 = 18 g/mol\n"
                   "5. Mass of H₂O = 2 moles × 18 g/mol = 36g\n\n"
                   "36 grams of water are produced."),
            source="generated",
            difficulty="medium",
            cognitive_level="application"
        ))
        
        return examples
    
    def generate_accounting_examples(self) -> List[CurriculumItem]:
        """Generate accounting examples."""
        examples = []
        
        examples.append(CurriculumItem(
            subject="Accounting",
            grade=11,
            topic="Financial Statements",
            question="Prepare a simple income statement given: Sales R50,000, Cost of Sales R30,000, Wages R8,000, Rent R5,000, and Interest Income R1,000.",
            answer=("Income Statement for the year ended...\n"
                   "--------------------------------------------------\n"
                   "Sales                                      R50,000\n"
                   "Less: Cost of Sales                       (R30,000)\n"
                   "Gross Profit                               R20,000\n"
                   "Add: Other Income\n"
                   "  Interest Income                           R1,000\n"
                   "Less: Expenses\n"
                   "  Wages                                     R8,000\n"
                   "  Rent                                      R5,000\n"
                   "Total Expenses                           (R13,000)\n"
                   "Net Profit                                  R8,000\n"
                   "--------------------------------------------------"),
            source="generated",
            difficulty="medium",
            cognitive_level="application"
        ))
        
        return examples
    
    def generate_it_examples(self) -> List[CurriculumItem]:
        """Generate information technology examples."""
        examples = []
        
        examples.append(CurriculumItem(
            subject="Information Technology",
            grade=12,
            topic="Programming",
            subtopic="Functions vs Procedures",
            question="Explain the difference between a function and a procedure in programming, with examples.",
            answer=("Key differences between functions and procedures:\n\n"
                  "1. Return Value:\n"
                  "   - Function: Must return a value\n"
                  "   - Procedure: Does not return a value\n\n"
                  "2. Usage in expressions:\n"
                  "   - Function: Can be used directly in expressions\n"
                  "   - Procedure: Called as a standalone statement\n\n"
                  "Example in Python:\n"
                  "# Function (returns a value)\n"
                  "def calculate_area(radius):\n"
                  "    return 3.14 * radius ** 2\n\n"
                  "# Procedure (performs action, no return)\n"
                  "def display_greeting(name):\n"
                  "    print(\"Hello, \" + name + \"!\")\n\n"
                  "# Usage:\n"
                  "area = calculate_area(5)  # Function call in expression\n"
                  "display_greeting(\"Learner\")  # Procedure call as statement"),
            source="generated",
            difficulty="medium",
            cognitive_level="comprehension"
        ))
        
        return examples
    
    def generate_life_sciences_examples(self) -> List[CurriculumItem]:
        """Generate life sciences examples."""
        examples = []
        
        examples.append(CurriculumItem(
            subject="Life Sciences",
            grade=12,
            topic="Genetics",
            subtopic="Inheritance",
            question="Explain the difference between genotype and phenotype with examples.",
            answer=("Genotype vs Phenotype:\n\n"
                   "Genotype:\n"
                   "- The genetic makeup of an organism\n"
                   "- Represents the specific alleles an organism has\n"
                   "- Example: TT (homozygous dominant), Tt (heterozygous), tt (homozygous recessive)\n\n"
                   "Phenotype:\n"
                   "- The physical expression or characteristics of an organism\n"
                   "- What you can observe (appearance, behavior, etc.)\n"
                   "- Example: Tall plant (from TT or Tt genotype), short plant (from tt genotype)\n\n"
                   "Key Points:\n"
                   "• The genotype determines the possible phenotypes\n"
                   "• Environment can influence how the phenotype is expressed\n"
                   "• Different genotypes can produce the same phenotype (e.g., TT and Tt both result in tall plants if T is dominant)"),
            source="generated",
            difficulty="medium",
            cognitive_level="comprehension"
        ))
        
        return examples
    
    def generate_all_examples(self) -> List[Dict[str, Any]]:
        """Generate examples for all subjects."""
        all_examples = []
        
        # Generate examples for each subject
        all_examples.extend(self.generate_math_examples())
        all_examples.extend(self.generate_science_examples())
        all_examples.extend(self.generate_accounting_examples())
        all_examples.extend(self.generate_it_examples())
        all_examples.extend(self.generate_life_sciences_examples())
        
        # Convert to dictionaries
        return [item.to_dict() for item in all_examples]
    
    def save_to_jsonl(self, examples: List[Dict[str, Any]], filename: str = "curriculum_data.jsonl") -> Path:
        """Save examples to a JSONL file."""
        output_path = self.output_dir / filename
        with open(output_path, 'w', encoding='utf-8') as f:
            for example in examples:
                f.write(json.dumps(example, ensure_ascii=False) + '\n')
        return output_path
    
    def process_existing_data(self, input_path: str) -> List[Dict[str, Any]]:
        """Process existing data files if available."""
        input_file = Path(input_path)
        processed = []
        
        if not input_file.exists():
            return []
            
        with open(input_file, 'r', encoding='utf-8') as f:
            for line in f:
                try:
                    data = json.loads(line)
                    # Clean and validate the data
                    if 'question' in data and 'answer' in data:
                        data['question'] = self.clean_text(data['question'])
                        data['answer'] = self.clean_text(data['answer'])
                        
                        # Add default values if missing
                        data.setdefault('subject', 'General')
                        data.setdefault('grade', 10)
                        data.setdefault('topic', 'General')
                        data.setdefault('source', 'external')
                        data.setdefault('difficulty', 'medium')
                        data.setdefault('cognitive_level', 'knowledge')
                        
                        processed.append(data)
                except json.JSONDecodeError:
                    continue
                    
        return processed

def main():
    # Initialize the dataset generator
    generator = CurriculumDatasetGenerator("data")
    
    # Generate synthetic curriculum examples
    print("Generating curriculum examples...")
    synthetic_examples = generator.generate_all_examples()
    
    # Process any existing data if available
    existing_data = []
    if (Path("data") / "finetune_explanations.jsonl").exists():
        print("Processing existing data...")
        existing_data = generator.process_existing_data("data/finetune_explanations.jsonl")
    
    # Combine all examples
    all_examples = synthetic_examples + existing_data
    
    # Shuffle the examples
    random.shuffle(all_examples)
    
    # Save the combined dataset
    output_path = generator.save_to_jsonl(all_examples, "curriculum_dataset.jsonl")
    
    print(f"\nDataset generation complete!")
    print(f"Total examples: {len(all_examples)}")
    print(f"Saved to: {output_path}")
    
    # Print some statistics
    subjects = {}
    grades = {}
    
    for example in all_examples:
        subj = example.get('subject', 'Unknown')
        grade = example.get('grade', 'Unknown')
        
        subjects[subj] = subjects.get(subj, 0) + 1
        grades[str(grade)] = grades.get(str(grade), 0) + 1
    
    print("\nDataset Statistics:")
    print("Subjects:", json.dumps(subjects, indent=2))
    print("Grades:", json.dumps(grades, indent=2))

if __name__ == "__main__":
    main()
