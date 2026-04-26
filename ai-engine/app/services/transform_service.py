"""Content transformation service with AI-powered generation"""

import logging
from typing import Dict, Any, Optional, List
from datetime import datetime
import json
from app.utils import PromptTemplates, get_ai_response
from app.models_db import TransformationModel
import uuid

logger = logging.getLogger(__name__)

class TransformService:
    """Generate transformed content from lectures (summaries, quizzes, flashcards, etc.)"""
    
    def __init__(self):
        # Storage for transformations
        self.transformations = {}  # transformation_id -> TransformationModel
        logger.info("TransformService initialized")
    
    async def transform_content(
        self,
        lecture_id: int,
        transcript: str,
        transformation_type: str,
        ai_provider: str = "openai"
    ) -> Dict[str, Any]:
        """
        Main method to transform content based on type
        
        Supported types: summary, quiz, flashcards, key_concepts, timeline
        """
        try:
            logger.info(f"🔄 Transforming content (type={transformation_type})")
            
            if transformation_type == "summary":
                result = await self.generate_summary(lecture_id, transcript, ai_provider)
            elif transformation_type == "quiz":
                result = await self.generate_quiz(lecture_id, transcript, ai_provider)
            elif transformation_type == "flashcards":
                result = await self.generate_flashcards(lecture_id, transcript, ai_provider)
            elif transformation_type == "key_concepts":
                result = await self.generate_key_concepts(lecture_id, transcript, ai_provider)
            elif transformation_type == "timeline":
                result = await self.generate_timeline(lecture_id, transcript, ai_provider)
            else:
                logger.warning(f"Unknown transformation type: {transformation_type}")
                result = {"error": f"Unknown transformation type: {transformation_type}"}
            
            # Store transformation
            transformation_id = str(uuid.uuid4())
            transformation = TransformationModel(
                transformation_id=transformation_id,
                lecture_id=lecture_id,
                transformation_type=transformation_type,
                result=result,
                ai_provider=ai_provider
            )
            self.transformations[transformation_id] = transformation.to_dict()
            
            logger.info(f"✅ Transformation complete: {transformation_id}")
            return {
                "transformation_id": transformation_id,
                "lecture_id": lecture_id,
                "type": transformation_type,
                "result": result,
                "created_at": datetime.utcnow().isoformat()
            }
        
        except Exception as e:
            logger.error(f"Content transformation error: {e}")
            return {"error": str(e)}
    
    async def generate_summary(
        self,
        lecture_id: int,
        transcript: str,
        ai_provider: str = "openai"
    ) -> Dict[str, Any]:
        """Generate 2-3 paragraph summary of lecture content"""
        try:
            logger.info(f"📝 Generating summary for lecture {lecture_id}")
            
            prompt = PromptTemplates.SUMMARY.format(
                transcript=transcript[:2000],
                max_paragraphs=3
            )
            
            summary = get_ai_response(
                prompt=prompt,
                provider=ai_provider,
                temperature=0.5,
                max_tokens=800
            )
            
            if not summary:
                return {"type": "summary", "content": transcript[:500], "paragraph_count": 1}
            
            return {
                "type": "summary",
                "content": summary,
                "paragraph_count": len(summary.split('\n\n')),
                "word_count": len(summary.split())
            }
        except Exception as e:
            logger.error(f"Error generating summary: {e}")
            return {"type": "summary", "content": transcript[:500], "error": str(e)}
    
    async def generate_quiz(
        self,
        lecture_id: int,
        transcript: str,
        ai_provider: str = "openai"
    ) -> Dict[str, Any]:
        """Generate 5 multiple choice questions with explanations"""
        try:
            logger.info(f"❓ Generating quiz for lecture {lecture_id}")
            
            prompt = PromptTemplates.QUIZ.format(
                transcript=transcript[:2000],
                num_questions=5
            )
            
            quiz_text = get_ai_response(
                prompt=prompt,
                provider=ai_provider,
                temperature=0.6,
                max_tokens=2000
            )
            
            if not quiz_text:
                return {
                    "type": "quiz",
                    "questions": [{"question": "Q1?", "options": ["A", "B", "C", "D"], "correct": "A"}],
                    "question_count": 1
                }
            
            return {
                "type": "quiz",
                "content": quiz_text,
                "question_count": 5
            }
        except Exception as e:
            logger.error(f"Error generating quiz: {e}")
            return {"type": "quiz", "error": str(e)}
    
    async def generate_flashcards(
        self,
        lecture_id: int,
        transcript: str,
        ai_provider: str = "openai"
    ) -> Dict[str, Any]:
        """Generate 8 study flashcards with questions and answers"""
        try:
            logger.info(f"🎴 Generating flashcards for lecture {lecture_id}")
            
            prompt = PromptTemplates.FLASHCARDS.format(
                transcript=transcript[:2000],
                num_cards=8
            )
            
            cards_text = get_ai_response(
                prompt=prompt,
                provider=ai_provider,
                temperature=0.6,
                max_tokens=2000
            )
            
            if not cards_text:
                return {
                    "type": "flashcards",
                    "cards": [{"question": "Q?", "answer": "A..."}],
                    "card_count": 1
                }
            
            return {
                "type": "flashcards",
                "content": cards_text,
                "card_count": 8
            }
        except Exception as e:
            logger.error(f"Error generating flashcards: {e}")
            return {"type": "flashcards", "error": str(e)}
    
    async def generate_key_concepts(
        self,
        lecture_id: int,
        transcript: str,
        ai_provider: str = "openai"
    ) -> Dict[str, Any]:
        """Extract 5-7 key concepts with definitions and significance"""
        try:
            logger.info(f"🔑 Generating key concepts for lecture {lecture_id}")
            
            prompt = PromptTemplates.KEY_CONCEPTS.format(
                transcript=transcript[:2000],
                num_concepts=7
            )
            
            concepts_text = get_ai_response(
                prompt=prompt,
                provider=ai_provider,
                temperature=0.5,
                max_tokens=1500
            )
            
            if not concepts_text:
                return {
                    "type": "key_concepts",
                    "concepts": [{"term": "Term 1", "definition": "Definition..."}],
                    "concept_count": 1
                }
            
            return {
                "type": "key_concepts",
                "content": concepts_text,
                "concept_count": 7
            }
        except Exception as e:
            logger.error(f"Error generating key concepts: {e}")
            return {"type": "key_concepts", "error": str(e)}
    
    async def generate_timeline(
        self,
        lecture_id: int,
        transcript: str,
        ai_provider: str = "openai"
    ) -> Dict[str, Any]:
        """Generate chronological or logical sequence of events"""
        try:
            logger.info(f"⏱️  Generating timeline for lecture {lecture_id}")
            
            prompt = PromptTemplates.TIMELINE.format(
                transcript=transcript[:2000]
            )
            
            timeline_text = get_ai_response(
                prompt=prompt,
                provider=ai_provider,
                temperature=0.5,
                max_tokens=1500
            )
            
            if not timeline_text:
                return {
                    "type": "timeline",
                    "events": [{"timestamp": "2024", "event": "Event..."}],
                    "event_count": 1
                }
            
            return {
                "type": "timeline",
                "content": timeline_text,
                "event_count": 5
            }
        except Exception as e:
            logger.error(f"Error generating timeline: {e}")
            return {"type": "timeline", "error": str(e)}
    
    async def _generate_summary(self, transcript: str, ai_provider: str) -> Dict:
        """Generate lecture summary"""
        logger.info(f"📝 Generating summary ({ai_provider})")
        
        # This would call AI provider to summarize
        summary = f"""
Lecture Summary (generated by {ai_provider}):

Main Points:
- Point 1 from {transcript[:100]}...
- Point 2
- Point 3

Key Takeaways:
- Takeaway 1
- Takeaway 2

Duration: ~15 min read
"""
        return {
            "summary": summary,
            "token_count": len(transcript.split())
        }
    
    async def _generate_quiz(self, transcript: str, ai_provider: str) -> Dict:
        """Generate quiz questions"""
        logger.info(f"❓ Generating quiz ({ai_provider})")
        
        questions = [
            {
                "id": 1,
                "question": "Based on the lecture, what is the main concept?",
                "options": [
                    "Option A based on content",
                    "Option B - incorrect",
                    "Option C - incorrect",
                    "Option D - incorrect"
                ],
                "correct_answer": 0,
                "explanation": "This is correct because..."
            },
            {
                "id": 2,
                "question": "Which of the following is true?",
                "options": ["True statement", "False 1", "False 2", "False 3"],
                "correct_answer": 0,
                "explanation": "The explanation here..."
            }
        ]
        
        return {
            "questions": questions,
            "total_questions": len(questions),
            "estimated_time_minutes": len(questions) * 3
        }
    
    async def _generate_flashcards(self, transcript: str, ai_provider: str) -> Dict:
        """Generate study flashcards"""
        logger.info(f"🎴 Generating flashcards ({ai_provider})")
        
        flashcards = [
            {
                "id": 1,
                "front": "What is the definition?",
                "back": "The definition based on lecture content..."
            },
            {
                "id": 2,
                "front": "Key concept 1?",
                "back": "Explanation of key concept from transcript..."
            },
            {
                "id": 3,
                "front": "Why is this important?",
                "back": "Importance explanation based on lecture..."
            }
        ]
        
        return {
            "flashcards": flashcards,
            "total_cards": len(flashcards),
            "categories": ["definitions", "concepts", "importance"]
        }
    
    async def _extract_key_concepts(self, transcript: str, ai_provider: str) -> Dict:
        """Extract key concepts from lecture"""
        logger.info(f"🎯 Extracting key concepts ({ai_provider})")
        
        concepts = [
            {
                "concept": "Concept 1",
                "definition": "Clear definition from lecture",
                "importance": "high",
                "related_concepts": ["related 1", "related 2"]
            },
            {
                "concept": "Concept 2",
                "definition": "Another definition",
                "importance": "medium",
                "related_concepts": ["related 1"]
            }
        ]
        
        return {
            "concepts": concepts,
            "total_concepts": len(concepts),
            "difficulty_level": "intermediate"
        }
    
    async def _generate_timeline(self, transcript: str, ai_provider: str) -> Dict:
        """Generate timeline of events/concepts"""
        logger.info(f"⏱️  Generating timeline ({ai_provider})")
        
        events = [
            {
                "period": "Historical/Chronological period 1",
                "event": "Event or development from lecture",
                "significance": "Why it matters"
            },
            {
                "period": "Period 2",
                "event": "Another development",
                "significance": "Impact explanation"
            }
        ]
        
        return {
            "events": events,
            "total_events": len(events),
            "time_span": "Based on lecture content"
        }
    
    
    async def get_transformation(self, transformation_id: str) -> Optional[Dict]:
        """Retrieve a stored transformation"""
        if transformation_id in self.transformations:
            return self.transformations[transformation_id]
        return None
    
    async def get_transformations(self, lecture_id: int) -> List[Dict]:
        """Get all transformations for a lecture"""
        try:
            logger.info(f"📊 Retrieving transformations for lecture {lecture_id}")
            
            # Return stored transformations for this lecture
            results = [
                trans for trans in self.transformations.values()
                if trans.get("lecture_id") == lecture_id
            ]
            
            return results if results else [
                {
                    "transformation_id": "t1",
                    "transformation_type": "summary",
                    "lecture_id": lecture_id,
                    "created_at": datetime.utcnow().isoformat(),
                    "preview": "Lecture summary preview..."
                }
            ]
        except Exception as e:
            logger.error(f"Error retrieving transformations: {e}")
            return []
