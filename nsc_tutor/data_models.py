"""Data models for NSC Tutor project."""
from pydantic import BaseModel, Field, HttpUrl
from typing import List, Optional, Dict, Literal, Union
from enum import Enum
from datetime import date

class SubjectType(str, Enum):
    MATHEMATICS = "Mathematics"
    PHYSICAL_SCIENCES = "Physical Sciences"
    ACCOUNTING = "Accounting"
    LIFE_SCIENCES = "Life Sciences"
    IT = "Information Technology"

class QuestionType(str, Enum):
    MCQ = "multiple_choice"
    SHORT = "short_answer"
    LONG = "long_answer"
    CALCULATION = "calculation"
    ESSAY = "essay"
    PROGRAMMING = "programming"
    DATA_RESPONSE = "data_response"

class CognitiveLevel(str, Enum):
    KNOWLEDGE = "knowledge"
    COMPREHENSION = "comprehension"
    APPLICATION = "application"
    ANALYSIS = "analysis"
    SYNTHESIS = "synthesis"
    EVALUATION = "evaluation"

class Citation(BaseModel):
    type: Literal["caps", "textbook", "past_paper", "memo", "website"]
    reference: str
    page: Optional[int] = None
    url: Optional[HttpUrl] = None
    section: Optional[str] = None

class PaperMetadata(BaseModel):
    year: int
    paper: str  # e.g., "P1", "P2"
    language: str = "en"
    pages: Optional[str] = None
    time_allowed: Optional[str] = None
    total_marks: Optional[int] = None

class Question(BaseModel):
    """Base model for curriculum-aligned questions."""
    id: str  # Format: {subject_code}-{year}-{paper}-q{number}
    subject: SubjectType
    grade: int = Field(..., ge=10, le=12)
    topic: str
    subtopic: Optional[str] = None
    caps_code: Optional[str] = None
    paper_meta: PaperMetadata
    source_type: Literal["past_paper", "memo", "caps", "textbook", "exercise"]
    cognitive_level: CognitiveLevel
    question_type: QuestionType
    question: str
    gold_points: List[str]  # Key points for marking
    answer: str  # Full worked solution
    common_pitfalls: List[str] = []
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    marks: Optional[int] = None
    time_limit: Optional[int] = None  # in minutes
    citations: List[Citation] = []
    metadata: Dict[str, Union[str, int, float, bool]] = {}

class QuestionBank(BaseModel):
    """Collection of questions for a subject/grade."""
    subject: SubjectType
    grade: int
    questions: List[Question]
    version: str = "1.0.0"
    created_at: date = Field(default_factory=date.today)

class Chunk(BaseModel):
    """Text chunk for RAG system."""
    id: str
    text: str
    metadata: Dict[str, str]
    embedding: Optional[List[float]] = None
    source: str
    page_number: Optional[int] = None
    question_ids: List[str] = []

class TrainingExample(BaseModel):
    """Example for fine-tuning the model."""
    instruction: str
    input: str = ""
    output: str
    subject: SubjectType
    topic: str
    difficulty: str
    cognitive_level: CognitiveLevel
    citations: List[Dict] = []

class EvaluationResult(BaseModel):
    """Results of model evaluation."""
    question_id: str
    predicted_answer: str
    correct_answer: str
    is_correct: bool
    confidence: float
    metrics: Dict[str, float]  # accuracy, bleu, rouge, etc.
    feedback: Optional[str] = None

# Example usage
if __name__ == "__main__":
    # Example question
    example = Question(
        id="math-2023-p1-q3.2",
        subject=SubjectType.MATHEMATICS,
        grade=12,
        topic="Calculus",
        subtopic="Differentiation",
        caps_code="Math.Calculus.12.T2",
        paper_meta={"year": 2023, "paper": "P1", "pages": "7-8"},
        source_type="past_paper",
        cognitive_level=CognitiveLevel.APPLICATION,
        question_type=QuestionType.CALCULATION,
        question="Differentiate f(x) = 3x² - 4x + 1 with respect to x.",
        gold_points=[
            "Apply power rule to each term",
            "Derivative of 3x² is 6x",
            "Derivative of -4x is -4",
            "Derivative of constant is 0"
        ],
        answer="f'(x) = 6x - 4",
        common_pitfalls=[
            "Forgetting to reduce the exponent",
            "Mishandling negative coefficients",
            "Dropping the constant term incorrectly"
        ],
        difficulty="easy",
        marks=3,
        citations=[
            {"type": "caps", "reference": "Mathematics CAPS Document p.45", "section": "Differential Calculus"}
        ]
    )
    
    print(example.model_dump_json(indent=2))
