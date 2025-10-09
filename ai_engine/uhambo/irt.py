"""
Item Response Theory (IRT) Module

Implements adaptive testing using the two-parameter logistic (2PL) IRT model.
"""

import numpy as np
from typing import List, Tuple, Dict, Optional
from dataclasses import dataclass
from scipy.optimize import minimize_scalar
from scipy.stats import norm


@dataclass
class Item:
    """
    Represents a test item (question) with IRT parameters.
    
    Attributes:
        id: Unique identifier
        content: Question text or content
        discrimination: a_i parameter (slope)
        difficulty: b_i parameter (location on ability scale)
        metadata: Additional item information
    """
    id: str
    content: str
    discrimination: float  # a_i
    difficulty: float      # b_i
    metadata: Dict = None
    
    def __post_init__(self):
        if self.metadata is None:
            self.metadata = {}


@dataclass
class Response:
    """
    Represents a test-taker's response to an item.
    
    Attributes:
        item_id: ID of the item
        correct: Whether the response was correct
        response_time: Optional response time in seconds
    """
    item_id: str
    correct: bool
    response_time: Optional[float] = None


class IRTModel:
    """
    Two-Parameter Logistic (2PL) IRT Model.
    
    Models the probability of a correct response as:
    P(X_ij = 1 | θ_j) = 1 / (1 + exp[-a_i(θ_j - b_i)])
    
    where:
    - θ_j is the ability of person j
    - a_i is the discrimination of item i
    - b_i is the difficulty of item i
    """
    
    def __init__(self, items: Optional[List[Item]] = None):
        """
        Initialize the IRT model.
        
        Args:
            items: List of test items
        """
        self.items: Dict[str, Item] = {}
        if items:
            for item in items:
                self.add_item(item)
    
    def add_item(self, item: Item) -> None:
        """
        Add an item to the item bank.
        
        Args:
            item: Item to add
        """
        self.items[item.id] = item
    
    def probability(
        self,
        theta: float,
        item: Item
    ) -> float:
        """
        Calculate probability of correct response using 2PL model.
        
        P(X_ij = 1 | θ) = 1 / (1 + exp[-a_i(θ - b_i)])
        
        Args:
            theta: Ability parameter θ
            item: Test item
            
        Returns:
            Probability of correct response in [0, 1]
        """
        exponent = -item.discrimination * (theta - item.difficulty)
        return 1.0 / (1.0 + np.exp(exponent))
    
    def information(
        self,
        theta: float,
        item: Item
    ) -> float:
        """
        Calculate Fisher information for an item at ability θ.
        
        I(θ) = a_i² · P(θ) · (1 - P(θ))
        
        Args:
            theta: Ability parameter
            item: Test item
            
        Returns:
            Fisher information value
        """
        p = self.probability(theta, item)
        return item.discrimination ** 2 * p * (1 - p)
    
    def select_next_item(
        self,
        theta: float,
        administered_items: List[str],
        method: str = "maximum_information"
    ) -> Optional[Item]:
        """
        Select the next item to administer using adaptive selection.
        
        Uses Fisher information: i* = argmax_i a_i² P_i(θ)(1 - P_i(θ))
        
        Args:
            theta: Current ability estimate
            administered_items: List of already administered item IDs
            method: Selection method ("maximum_information" or "random")
            
        Returns:
            Next item to administer, or None if no items available
        """
        # Get available items (not yet administered)
        available_items = [
            item for item_id, item in self.items.items()
            if item_id not in administered_items
        ]
        
        if not available_items:
            return None
        
        if method == "maximum_information":
            # Select item with maximum Fisher information
            best_item = max(
                available_items,
                key=lambda item: self.information(theta, item)
            )
            return best_item
        elif method == "random":
            # Random selection
            idx = np.random.randint(len(available_items))
            return available_items[idx]
        else:
            raise ValueError(f"Unknown selection method: {method}")
    
    def estimate_ability(
        self,
        responses: List[Response],
        method: str = "mle",
        initial_theta: float = 0.0
    ) -> float:
        """
        Estimate ability θ based on response pattern.
        
        Uses Maximum Likelihood Estimation (MLE) or Expected A Posteriori (EAP).
        
        Args:
            responses: List of responses
            method: Estimation method ("mle" or "eap")
            initial_theta: Initial ability estimate
            
        Returns:
            Estimated ability θ
        """
        if not responses:
            return initial_theta
        
        if method == "mle":
            return self._estimate_mle(responses, initial_theta)
        elif method == "eap":
            return self._estimate_eap(responses)
        else:
            raise ValueError(f"Unknown estimation method: {method}")
    
    def _estimate_mle(
        self,
        responses: List[Response],
        initial_theta: float = 0.0
    ) -> float:
        """
        Maximum Likelihood Estimation of ability.
        
        Maximizes: L(θ) = ∏_i P_i(θ)^x_i (1-P_i(θ))^(1-x_i)
        
        Args:
            responses: List of responses
            initial_theta: Initial guess for θ
            
        Returns:
            MLE estimate of θ
        """
        def neg_log_likelihood(theta):
            """Negative log-likelihood function."""
            ll = 0.0
            for response in responses:
                item = self.items.get(response.item_id)
                if item is None:
                    continue
                
                p = self.probability(theta, item)
                # Avoid log(0)
                p = np.clip(p, 1e-10, 1 - 1e-10)
                
                if response.correct:
                    ll += np.log(p)
                else:
                    ll += np.log(1 - p)
            
            return -ll
        
        # Optimize using bounded search
        result = minimize_scalar(
            neg_log_likelihood,
            bounds=(-4, 4),
            method='bounded'
        )
        
        return result.x
    
    def _estimate_eap(
        self,
        responses: List[Response],
        prior_mean: float = 0.0,
        prior_sd: float = 1.0
    ) -> float:
        """
        Expected A Posteriori (EAP) estimation of ability.
        
        Integrates over a prior distribution (typically N(0,1)).
        
        Args:
            responses: List of responses
            prior_mean: Mean of prior distribution
            prior_sd: Standard deviation of prior distribution
            
        Returns:
            EAP estimate of θ
        """
        # Quadrature points
        theta_points = np.linspace(-4, 4, 41)
        
        # Prior probabilities
        prior = norm.pdf(theta_points, loc=prior_mean, scale=prior_sd)
        
        # Likelihood at each point
        likelihood = np.ones_like(theta_points)
        for response in responses:
            item = self.items.get(response.item_id)
            if item is None:
                continue
            
            probs = np.array([self.probability(theta, item) for theta in theta_points])
            
            if response.correct:
                likelihood *= probs
            else:
                likelihood *= (1 - probs)
        
        # Posterior
        posterior = likelihood * prior
        posterior /= np.sum(posterior)  # Normalize
        
        # Expected value
        eap = np.sum(theta_points * posterior)
        
        return eap
    
    def standard_error(
        self,
        theta: float,
        responses: List[Response]
    ) -> float:
        """
        Calculate standard error of ability estimate.
        
        SE(θ) = 1 / √(∑_i I_i(θ))
        
        Args:
            theta: Ability estimate
            responses: List of responses
            
        Returns:
            Standard error
        """
        total_info = 0.0
        for response in responses:
            item = self.items.get(response.item_id)
            if item:
                total_info += self.information(theta, item)
        
        if total_info == 0:
            return float('inf')
        
        return 1.0 / np.sqrt(total_info)


class AdaptiveTest:
    """
    Adaptive test administration using IRT.
    
    Manages the adaptive testing process with dynamic item selection.
    """
    
    def __init__(
        self,
        irt_model: IRTModel,
        min_items: int = 5,
        max_items: int = 30,
        se_threshold: float = 0.3
    ):
        """
        Initialize adaptive test.
        
        Args:
            irt_model: IRT model with item bank
            min_items: Minimum number of items to administer
            max_items: Maximum number of items to administer
            se_threshold: Stop when SE(θ) < threshold
        """
        self.irt_model = irt_model
        self.min_items = min_items
        self.max_items = max_items
        self.se_threshold = se_threshold
        
        self.responses: List[Response] = []
        self.administered_items: List[str] = []
        self.theta_estimates: List[float] = [0.0]  # Start at mean ability
        self.current_theta = 0.0
    
    def start(self) -> Item:
        """
        Start the adaptive test.
        
        Returns:
            First item to administer
        """
        self.responses = []
        self.administered_items = []
        self.theta_estimates = [0.0]
        self.current_theta = 0.0
        
        return self.get_next_item()
    
    def get_next_item(self) -> Optional[Item]:
        """
        Get the next item to administer.
        
        Returns:
            Next item, or None if test should terminate
        """
        # Check stopping criteria
        if len(self.administered_items) >= self.max_items:
            return None
        
        if len(self.administered_items) >= self.min_items:
            se = self.irt_model.standard_error(self.current_theta, self.responses)
            if se < self.se_threshold:
                return None
        
        # Select next item
        item = self.irt_model.select_next_item(
            self.current_theta,
            self.administered_items
        )
        
        if item:
            self.administered_items.append(item.id)
        
        return item
    
    def submit_response(
        self,
        item_id: str,
        correct: bool,
        response_time: Optional[float] = None
    ) -> None:
        """
        Submit a response and update ability estimate.
        
        Args:
            item_id: ID of the item
            correct: Whether the response was correct
            response_time: Optional response time
        """
        response = Response(item_id, correct, response_time)
        self.responses.append(response)
        
        # Update ability estimate
        self.current_theta = self.irt_model.estimate_ability(self.responses)
        self.theta_estimates.append(self.current_theta)
    
    def get_results(self) -> Dict:
        """
        Get test results.
        
        Returns:
            Dictionary with test results
        """
        se = self.irt_model.standard_error(self.current_theta, self.responses)
        
        return {
            'theta': self.current_theta,
            'standard_error': se,
            'num_items': len(self.responses),
            'num_correct': sum(1 for r in self.responses if r.correct),
            'theta_trajectory': self.theta_estimates,
        }
    
    def is_complete(self) -> bool:
        """
        Check if the test is complete.
        
        Returns:
            True if test should terminate
        """
        if len(self.administered_items) >= self.max_items:
            return True
        
        if len(self.administered_items) >= self.min_items:
            se = self.irt_model.standard_error(self.current_theta, self.responses)
            if se < self.se_threshold:
                return True
        
        return False


# Example usage
if __name__ == "__main__":
    # Create item bank
    items = [
        Item("q1", "Easy question", discrimination=1.0, difficulty=-1.5),
        Item("q2", "Medium-easy question", discrimination=1.2, difficulty=-0.5),
        Item("q3", "Medium question", discrimination=1.5, difficulty=0.0),
        Item("q4", "Medium-hard question", discrimination=1.3, difficulty=0.5),
        Item("q5", "Hard question", discrimination=1.1, difficulty=1.5),
        Item("q6", "Very hard question", discrimination=0.9, difficulty=2.0),
    ]
    
    # Initialize IRT model
    irt_model = IRTModel(items)
    
    # Create adaptive test
    test = AdaptiveTest(irt_model, min_items=3, max_items=6)
    
    # Simulate test administration
    print("Starting adaptive test...")
    item = test.start()
    
    # Simulate responses (for demonstration)
    simulated_responses = [True, True, False, True, True]  # Correct/incorrect pattern
    
    for i, correct in enumerate(simulated_responses):
        if item is None:
            break
        
        print(f"\nItem {i+1}: {item.id}")
        print(f"  Difficulty: {item.difficulty:.2f}")
        print(f"  Discrimination: {item.discrimination:.2f}")
        
        test.submit_response(item.id, correct)
        print(f"  Response: {'Correct' if correct else 'Incorrect'}")
        print(f"  Current θ estimate: {test.current_theta:.2f}")
        
        if test.is_complete():
            print("\nTest complete!")
            break
        
        item = test.get_next_item()
    
    # Get final results
    results = test.get_results()
    print(f"\nFinal Results:")
    print(f"  Ability (θ): {results['theta']:.2f}")
    print(f"  Standard Error: {results['standard_error']:.3f}")
    print(f"  Items administered: {results['num_items']}")
    print(f"  Correct responses: {results['num_correct']}")
