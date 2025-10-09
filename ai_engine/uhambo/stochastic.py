"""
Stochastic Simulation Tools

Implements Monte Carlo methods for memory retention, exam predictions,
and adoption curve simulations.
"""

import numpy as np
from typing import Tuple, List, Dict, Optional, Callable
from scipy.stats import norm


class StochasticSimulator:
    """
    Stochastic simulation tools for educational analytics.
    
    Provides Monte Carlo methods for:
    - Memory retention modeling
    - Exam score prediction
    - Adoption curve simulation
    - Knowledge evolution (Black-Scholes analogy)
    """
    
    def __init__(self, random_seed: Optional[int] = None):
        """
        Initialize simulator.
        
        Args:
            random_seed: Random seed for reproducibility
        """
        if random_seed is not None:
            np.random.seed(random_seed)
        self.rng = np.random.default_rng(random_seed)
    
    def memory_retention(
        self,
        t: np.ndarray,
        lambda_mean: float = 0.1,
        lambda_std: float = 0.02,
        n_simulations: int = 1000
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Simulate memory retention with stochastic decay rates.
        
        Model: p(t) = e^(-λt) where λ ~ N(μ_λ, σ_λ)
        
        Args:
            t: Time points to evaluate
            lambda_mean: Mean decay rate μ_λ
            lambda_std: Standard deviation of decay rate σ_λ
            n_simulations: Number of Monte Carlo simulations
            
        Returns:
            Tuple of (mean_retention, lower_bound, upper_bound)
        """
        t = np.asarray(t)
        
        # Sample decay rates from normal distribution
        lambdas = self.rng.normal(lambda_mean, lambda_std, n_simulations)
        lambdas = np.maximum(lambdas, 0)  # Ensure non-negative
        
        # Compute retention for each simulation
        # Shape: (n_simulations, len(t))
        retention = np.exp(-lambdas[:, np.newaxis] * t[np.newaxis, :])
        
        # Compute statistics
        mean_retention = np.mean(retention, axis=0)
        lower_bound = np.percentile(retention, 5, axis=0)
        upper_bound = np.percentile(retention, 95, axis=0)
        
        return mean_retention, lower_bound, upper_bound
    
    def exam_score_prediction(
        self,
        n_questions: int,
        success_probability: float,
        passing_score: float,
        n_simulations: int = 10000
    ) -> Dict:
        """
        Predict exam outcomes using Monte Carlo simulation.
        
        Each question is a Bernoulli trial: X_i ~ Bernoulli(p)
        Total score: S = Σ X_i
        
        Args:
            n_questions: Number of questions on exam
            success_probability: Probability of answering correctly (p)
            passing_score: Minimum score to pass
            n_simulations: Number of simulations
            
        Returns:
            Dictionary with prediction statistics
        """
        # Simulate exam attempts
        # Shape: (n_simulations, n_questions)
        outcomes = self.rng.binomial(1, success_probability, 
                                     size=(n_simulations, n_questions))
        
        # Compute scores
        scores = np.sum(outcomes, axis=1)
        
        # Compute statistics
        pass_count = np.sum(scores >= passing_score)
        pass_probability = pass_count / n_simulations
        
        return {
            'mean_score': np.mean(scores),
            'std_score': np.std(scores),
            'median_score': np.median(scores),
            'pass_probability': pass_probability,
            'score_distribution': scores,
            'percentile_25': np.percentile(scores, 25),
            'percentile_75': np.percentile(scores, 75),
        }
    
    def adoption_curve_simulation(
        self,
        t: np.ndarray,
        K: float,
        r: float,
        t0: float,
        epsilon_std: float = 0.1,
        n_simulations: int = 1000
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Simulate adoption curves with stochastic noise.
        
        Model: U(t) = K / (1 + e^(-r(t-t0) + ε))
        where ε ~ N(0, σ_ε)
        
        Args:
            t: Time points
            K: Carrying capacity (maximum adoption)
            r: Growth rate
            t0: Inflection point
            epsilon_std: Standard deviation of noise σ_ε
            n_simulations: Number of simulations
            
        Returns:
            Tuple of (mean_adoption, lower_bound, upper_bound)
        """
        t = np.asarray(t)
        
        # Generate noise for each simulation
        # Shape: (n_simulations, len(t))
        epsilon = self.rng.normal(0, epsilon_std, size=(n_simulations, len(t)))
        
        # Compute adoption curves
        exponent = -r * (t[np.newaxis, :] - t0) + epsilon
        adoption = K / (1 + np.exp(exponent))
        
        # Compute statistics
        mean_adoption = np.mean(adoption, axis=0)
        lower_bound = np.percentile(adoption, 5, axis=0)
        upper_bound = np.percentile(adoption, 95, axis=0)
        
        return mean_adoption, lower_bound, upper_bound
    
    def knowledge_gbm(
        self,
        S0: float,
        mu: float,
        sigma: float,
        T: float,
        n_steps: int = 100,
        n_simulations: int = 1000
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Simulate knowledge evolution as Geometric Brownian Motion.
        
        Model: dS_t = μ S_t dt + σ S_t dW_t
        
        This is an analogy where knowledge level follows GBM dynamics.
        
        Args:
            S0: Initial knowledge level
            mu: Drift (learning rate)
            sigma: Volatility (uncertainty)
            T: Time horizon
            n_steps: Number of time steps
            n_simulations: Number of simulation paths
            
        Returns:
            Tuple of (time_points, paths) where paths has shape (n_simulations, n_steps)
        """
        dt = T / n_steps
        t = np.linspace(0, T, n_steps)
        
        # Initialize paths
        paths = np.zeros((n_simulations, n_steps))
        paths[:, 0] = S0
        
        # Generate Brownian increments
        dW = self.rng.normal(0, np.sqrt(dt), size=(n_simulations, n_steps - 1))
        
        # Simulate GBM paths
        for i in range(1, n_steps):
            paths[:, i] = paths[:, i-1] * np.exp(
                (mu - 0.5 * sigma**2) * dt + sigma * dW[:, i-1]
            )
        
        return t, paths
    
    def black_scholes_study_value(
        self,
        S0: float,
        K: float,
        r: float,
        sigma: float,
        T: float
    ) -> Dict:
        """
        Compute "option value" of study sessions using Black-Scholes analogy.
        
        Model: C = S_0 N(d_1) - K e^(-rT) N(d_2)
        where:
        - d_1 = [ln(S_0/K) + (r + σ²/2)T] / (σ√T)
        - d_2 = d_1 - σ√T
        
        Interpretation:
        - S_0: Current knowledge level
        - K: Target knowledge level
        - r: Learning rate
        - σ: Uncertainty/volatility
        - T: Time to exam
        - C: "Value" of study intervention
        
        Args:
            S0: Current knowledge level
            K: Target knowledge level (strike)
            r: Learning rate (risk-free rate analogy)
            sigma: Volatility
            T: Time horizon
            
        Returns:
            Dictionary with option values and Greeks
        """
        if T <= 0:
            return {
                'call_value': max(S0 - K, 0),
                'put_value': max(K - S0, 0),
                'delta': 1.0 if S0 > K else 0.0,
                'gamma': 0.0,
                'vega': 0.0,
                'theta': 0.0,
            }
        
        # Compute d1 and d2
        d1 = (np.log(S0 / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
        d2 = d1 - sigma * np.sqrt(T)
        
        # Compute option values
        call_value = S0 * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
        put_value = K * np.exp(-r * T) * norm.cdf(-d2) - S0 * norm.cdf(-d1)
        
        # Compute Greeks
        delta = norm.cdf(d1)
        gamma = norm.pdf(d1) / (S0 * sigma * np.sqrt(T))
        vega = S0 * norm.pdf(d1) * np.sqrt(T)
        theta = (-S0 * norm.pdf(d1) * sigma / (2 * np.sqrt(T)) 
                 - r * K * np.exp(-r * T) * norm.cdf(d2))
        
        return {
            'call_value': call_value,
            'put_value': put_value,
            'delta': delta,
            'gamma': gamma,
            'vega': vega,
            'theta': theta,
            'd1': d1,
            'd2': d2,
        }
    
    def confidence_interval(
        self,
        data: np.ndarray,
        confidence: float = 0.95
    ) -> Tuple[float, float]:
        """
        Compute confidence interval for simulation results.
        
        Args:
            data: Simulation data
            confidence: Confidence level (default 0.95)
            
        Returns:
            Tuple of (lower_bound, upper_bound)
        """
        alpha = 1 - confidence
        lower_percentile = (alpha / 2) * 100
        upper_percentile = (1 - alpha / 2) * 100
        
        lower = np.percentile(data, lower_percentile)
        upper = np.percentile(data, upper_percentile)
        
        return lower, upper
    
    def sensitivity_analysis(
        self,
        func: Callable,
        base_params: Dict,
        param_name: str,
        param_range: np.ndarray,
        **kwargs
    ) -> np.ndarray:
        """
        Perform sensitivity analysis on a parameter.
        
        Args:
            func: Function to analyze
            base_params: Base parameter dictionary
            param_name: Name of parameter to vary
            param_range: Range of values to test
            **kwargs: Additional arguments for func
            
        Returns:
            Array of function outputs for each parameter value
        """
        results = []
        
        for value in param_range:
            params = base_params.copy()
            params[param_name] = value
            result = func(**params, **kwargs)
            results.append(result)
        
        return np.array(results)


# Example usage
if __name__ == "__main__":
    # Initialize simulator
    sim = StochasticSimulator(random_seed=42)
    
    # 1. Memory retention simulation
    print("1. Memory Retention Simulation")
    t = np.linspace(0, 30, 100)  # 30 days
    mean_ret, lower, upper = sim.memory_retention(t, lambda_mean=0.1, lambda_std=0.02)
    print(f"   Retention at day 7: {mean_ret[23]:.2%} (95% CI: [{lower[23]:.2%}, {upper[23]:.2%}])")
    print(f"   Retention at day 30: {mean_ret[-1]:.2%} (95% CI: [{lower[-1]:.2%}, {upper[-1]:.2%}])")
    
    # 2. Exam score prediction
    print("\n2. Exam Score Prediction")
    exam_results = sim.exam_score_prediction(
        n_questions=50,
        success_probability=0.7,
        passing_score=35,
        n_simulations=10000
    )
    print(f"   Mean score: {exam_results['mean_score']:.1f} ± {exam_results['std_score']:.1f}")
    print(f"   Pass probability: {exam_results['pass_probability']:.1%}")
    print(f"   25th-75th percentile: [{exam_results['percentile_25']:.0f}, {exam_results['percentile_75']:.0f}]")
    
    # 3. Adoption curve simulation
    print("\n3. Adoption Curve Simulation")
    t_adopt = np.linspace(0, 24, 100)  # 24 months
    mean_adopt, lower_adopt, upper_adopt = sim.adoption_curve_simulation(
        t_adopt, K=10000, r=0.5, t0=12, epsilon_std=0.1
    )
    print(f"   Adoption at month 6: {mean_adopt[25]:.0f} users")
    print(f"   Adoption at month 12: {mean_adopt[50]:.0f} users")
    print(f"   Adoption at month 24: {mean_adopt[-1]:.0f} users")
    
    # 4. Knowledge GBM
    print("\n4. Knowledge Evolution (GBM)")
    t_gbm, paths = sim.knowledge_gbm(
        S0=50, mu=0.05, sigma=0.2, T=1.0, n_steps=100, n_simulations=1000
    )
    final_knowledge = paths[:, -1]
    print(f"   Initial knowledge: 50")
    print(f"   Final knowledge (mean): {np.mean(final_knowledge):.1f}")
    print(f"   Final knowledge (95% CI): [{np.percentile(final_knowledge, 5):.1f}, {np.percentile(final_knowledge, 95):.1f}]")
    
    # 5. Black-Scholes study value
    print("\n5. Black-Scholes Study Value")
    bs_result = sim.black_scholes_study_value(
        S0=60, K=80, r=0.1, sigma=0.3, T=0.5
    )
    print(f"   Call value (study intervention): {bs_result['call_value']:.2f}")
    print(f"   Delta (sensitivity to current knowledge): {bs_result['delta']:.3f}")
    print(f"   Vega (sensitivity to uncertainty): {bs_result['vega']:.3f}")
