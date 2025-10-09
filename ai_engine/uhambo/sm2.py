"""
SM-2 Spaced Repetition Scheduler

Implements the SuperMemo 2 algorithm for optimal flashcard scheduling.
"""

from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Dict, List, Optional
import json


@dataclass
class Flashcard:
    """
    Represents a flashcard with SM-2 scheduling parameters.
    
    Attributes:
        id: Unique identifier for the flashcard
        front: Front side of the card (question)
        back: Back side of the card (answer)
        easiness_factor: EF parameter (≥ 1.3)
        interval: Days until next review
        repetition_count: Number of successful repetitions (n)
        next_review: Date of next scheduled review
        last_reviewed: Date of last review
        total_reviews: Total number of reviews
    """
    id: str
    front: str
    back: str
    easiness_factor: float = 2.5
    interval: int = 1
    repetition_count: int = 0
    next_review: Optional[datetime] = None
    last_reviewed: Optional[datetime] = None
    total_reviews: int = 0
    metadata: Dict = field(default_factory=dict)
    
    def to_dict(self) -> Dict:
        """Convert flashcard to dictionary for serialization."""
        return {
            'id': self.id,
            'front': self.front,
            'back': self.back,
            'easiness_factor': self.easiness_factor,
            'interval': self.interval,
            'repetition_count': self.repetition_count,
            'next_review': self.next_review.isoformat() if self.next_review else None,
            'last_reviewed': self.last_reviewed.isoformat() if self.last_reviewed else None,
            'total_reviews': self.total_reviews,
            'metadata': self.metadata,
        }
    
    @classmethod
    def from_dict(cls, data: Dict) -> 'Flashcard':
        """Create flashcard from dictionary."""
        if data.get('next_review'):
            data['next_review'] = datetime.fromisoformat(data['next_review'])
        if data.get('last_reviewed'):
            data['last_reviewed'] = datetime.fromisoformat(data['last_reviewed'])
        return cls(**data)


class SM2Scheduler:
    """
    SM-2 Spaced Repetition Scheduler.
    
    Implements the SuperMemo 2 algorithm for optimal learning intervals.
    """
    
    def __init__(self):
        """Initialize the SM-2 scheduler."""
        self.cards: Dict[str, Flashcard] = {}
    
    def add_card(self, card: Flashcard) -> None:
        """
        Add a flashcard to the scheduler.
        
        Args:
            card: Flashcard to add
        """
        self.cards[card.id] = card
    
    def update_card(
        self,
        card_id: str,
        quality: int,
        review_date: Optional[datetime] = None
    ) -> Flashcard:
        """
        Update a flashcard after a review using the SM-2 algorithm.
        
        SM-2 Update Rules:
        1. EF' = max(1.3, EF + 0.1 - (5-q)(0.08 + (5-q)·0.02))
        2. I₁ = 1, I₂ = 6, Iₙ = Iₙ₋₁ · EF'
        3. If q < 3: reset n = 0, I = 1
        
        Args:
            card_id: ID of the card to update
            quality: Quality rating q ∈ [0, 5]
                0: Complete blackout
                1: Incorrect, but familiar
                2: Incorrect, but easy to recall
                3: Correct with difficulty
                4: Correct with hesitation
                5: Perfect recall
            review_date: Date of review (defaults to now)
            
        Returns:
            Updated flashcard
            
        Raises:
            ValueError: If card_id not found or quality out of range
        """
        if card_id not in self.cards:
            raise ValueError(f"Card {card_id} not found")
        
        if not 0 <= quality <= 5:
            raise ValueError(f"Quality must be in [0, 5], got {quality}")
        
        card = self.cards[card_id]
        review_date = review_date or datetime.now()
        
        # Update easiness factor: EF' = max(1.3, EF + 0.1 - (5-q)(0.08 + (5-q)·0.02))
        ef_delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)
        card.easiness_factor = max(1.3, card.easiness_factor + ef_delta)
        
        # Update repetition count and interval
        if quality < 3:
            # Failed recall: reset
            card.repetition_count = 0
            card.interval = 1
        else:
            # Successful recall
            card.repetition_count += 1
            
            if card.repetition_count == 1:
                card.interval = 1
            elif card.repetition_count == 2:
                card.interval = 6
            else:
                # Iₙ = Iₙ₋₁ · EF'
                card.interval = int(round(card.interval * card.easiness_factor))
        
        # Update review dates
        card.last_reviewed = review_date
        card.next_review = review_date + timedelta(days=card.interval)
        card.total_reviews += 1
        
        return card
    
    def get_due_cards(
        self,
        current_date: Optional[datetime] = None,
        limit: Optional[int] = None
    ) -> List[Flashcard]:
        """
        Get cards that are due for review.
        
        Args:
            current_date: Current date (defaults to now)
            limit: Maximum number of cards to return
            
        Returns:
            List of due flashcards, sorted by next_review date
        """
        current_date = current_date or datetime.now()
        
        due_cards = [
            card for card in self.cards.values()
            if card.next_review is None or card.next_review <= current_date
        ]
        
        # Sort by next_review (None first, then by date)
        due_cards.sort(key=lambda c: c.next_review or datetime.min)
        
        if limit:
            due_cards = due_cards[:limit]
        
        return due_cards
    
    def get_card(self, card_id: str) -> Optional[Flashcard]:
        """
        Get a specific flashcard by ID.
        
        Args:
            card_id: Card identifier
            
        Returns:
            Flashcard or None if not found
        """
        return self.cards.get(card_id)
    
    def get_all_cards(self) -> List[Flashcard]:
        """
        Get all flashcards.
        
        Returns:
            List of all flashcards
        """
        return list(self.cards.values())
    
    def remove_card(self, card_id: str) -> bool:
        """
        Remove a flashcard from the scheduler.
        
        Args:
            card_id: ID of card to remove
            
        Returns:
            True if card was removed, False if not found
        """
        if card_id in self.cards:
            del self.cards[card_id]
            return True
        return False
    
    def get_statistics(self) -> Dict:
        """
        Get statistics about the card collection.
        
        Returns:
            Dictionary with statistics
        """
        if not self.cards:
            return {
                'total_cards': 0,
                'due_cards': 0,
                'avg_easiness_factor': 0,
                'avg_interval': 0,
                'total_reviews': 0,
            }
        
        due_count = len(self.get_due_cards())
        ef_values = [card.easiness_factor for card in self.cards.values()]
        intervals = [card.interval for card in self.cards.values()]
        total_reviews = sum(card.total_reviews for card in self.cards.values())
        
        return {
            'total_cards': len(self.cards),
            'due_cards': due_count,
            'avg_easiness_factor': sum(ef_values) / len(ef_values),
            'avg_interval': sum(intervals) / len(intervals),
            'total_reviews': total_reviews,
        }
    
    def export_to_json(self, filepath: str) -> None:
        """
        Export all cards to a JSON file.
        
        Args:
            filepath: Path to output file
        """
        data = {
            'cards': [card.to_dict() for card in self.cards.values()]
        }
        with open(filepath, 'w') as f:
            json.dump(data, f, indent=2)
    
    def import_from_json(self, filepath: str) -> None:
        """
        Import cards from a JSON file.
        
        Args:
            filepath: Path to input file
        """
        with open(filepath, 'r') as f:
            data = json.load(f)
        
        for card_data in data.get('cards', []):
            card = Flashcard.from_dict(card_data)
            self.cards[card.id] = card


# Example usage
if __name__ == "__main__":
    # Create scheduler
    scheduler = SM2Scheduler()
    
    # Add some flashcards
    cards = [
        Flashcard(id="1", front="What is Python?", back="A high-level programming language"),
        Flashcard(id="2", front="What is ML?", back="Machine Learning"),
        Flashcard(id="3", front="What is AI?", back="Artificial Intelligence"),
    ]
    
    for card in cards:
        scheduler.add_card(card)
    
    # Simulate reviews
    print("Initial state:")
    print(f"Due cards: {len(scheduler.get_due_cards())}")
    
    # Review card 1 with perfect recall
    card = scheduler.update_card("1", quality=5)
    print(f"\nAfter perfect recall (q=5):")
    print(f"  EF: {card.easiness_factor:.2f}")
    print(f"  Interval: {card.interval} days")
    print(f"  Next review: {card.next_review}")
    
    # Review card 2 with difficulty
    card = scheduler.update_card("2", quality=3)
    print(f"\nAfter difficult recall (q=3):")
    print(f"  EF: {card.easiness_factor:.2f}")
    print(f"  Interval: {card.interval} days")
    
    # Review card 3 with failure
    card = scheduler.update_card("3", quality=1)
    print(f"\nAfter failed recall (q=1):")
    print(f"  EF: {card.easiness_factor:.2f}")
    print(f"  Interval: {card.interval} days (reset)")
    
    # Get statistics
    stats = scheduler.get_statistics()
    print(f"\nStatistics:")
    print(f"  Total cards: {stats['total_cards']}")
    print(f"  Due cards: {stats['due_cards']}")
    print(f"  Avg EF: {stats['avg_easiness_factor']:.2f}")
    print(f"  Avg interval: {stats['avg_interval']:.1f} days")
