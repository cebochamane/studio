"""
Growth Models and Viral Metrics

Implements logistic growth, Bass diffusion, viral coefficients, retention models,
and SIR compartmental models for user adoption and engagement.
"""

import numpy as np
from typing import Tuple, Dict, Optional, Callable
from scipy.integrate import odeint
from scipy.optimize import curve_fit


class GrowthModels:
    """
    Growth and adoption models for educational platforms.
    
    Provides:
    - Logistic growth
    - Bass diffusion model
    - Viral coefficient calculations
    - Retention models (exponential and power-law)
    - SIR compartmental model
    """
    
    @staticmethod
    def logistic_growth(
        t: np.ndarray,
        K: float,
        r: float,
        t0: float
    ) -> np.ndarray:
        """
        Logistic growth model.
        
        U(t) = K / (1 + e^(-r(t-t0)))
        
        Args:
            t: Time points
            K: Carrying capacity (maximum users)
            r: Growth rate
            t0: Inflection point
            
        Returns:
            User count at each time point
        """
        return K / (1 + np.exp(-r * (t - t0)))
    
    @staticmethod
    def logistic_derivative(
        t: np.ndarray,
        K: float,
        r: float,
        t0: float
    ) -> np.ndarray:
        """
        Derivative of logistic growth (growth rate at time t).
        
        dU/dt = r·U·(1 - U/K)
        
        Args:
            t: Time points
            K: Carrying capacity
            r: Growth rate
            t0: Inflection point
            
        Returns:
            Growth rate at each time point
        """
        U = GrowthModels.logistic_growth(t, K, r, t0)
        return r * U * (1 - U / K)
    
    @staticmethod
    def fit_logistic(
        t: np.ndarray,
        users: np.ndarray,
        initial_guess: Optional[Tuple] = None
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Fit logistic growth model to data.
        
        Args:
            t: Time points
            users: Observed user counts
            initial_guess: Initial parameter guess (K, r, t0)
            
        Returns:
            Tuple of (optimal_params, covariance_matrix)
        """
        if initial_guess is None:
            K_guess = np.max(users) * 2
            r_guess = 0.1
            t0_guess = np.median(t)
            initial_guess = (K_guess, r_guess, t0_guess)
        
        params, cov = curve_fit(
            GrowthModels.logistic_growth,
            t, users,
            p0=initial_guess,
            maxfev=10000
        )
        
        return params, cov
    
    @staticmethod
    def bass_diffusion(
        t: np.ndarray,
        m: float,
        p: float,
        q: float
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Bass diffusion model for innovation adoption.
        
        F(t) = cumulative adopters / market potential
        dF/dt = (p + q·F)(1 - F)
        
        where:
        - p: coefficient of innovation (external influence)
        - q: coefficient of imitation (internal influence)
        - m: market potential
        
        Args:
            t: Time points
            m: Market potential (total addressable market)
            p: Innovation coefficient
            q: Imitation coefficient
            
        Returns:
            Tuple of (adopters, cumulative_adopters)
        """
        def bass_ode(F, t, p, q):
            """ODE for Bass model."""
            return (p + q * F) * (1 - F)
        
        # Solve ODE
        F0 = 0.0  # Initial adoption fraction
        F = odeint(bass_ode, F0, t, args=(p, q))
        F = F.flatten()
        
        # Convert to actual numbers
        cumulative_adopters = F * m
        
        # Compute new adopters per period
        adopters = np.gradient(cumulative_adopters, t)
        
        return adopters, cumulative_adopters
    
    @staticmethod
    def viral_coefficient(
        invitations_per_user: float,
        conversion_rate: float
    ) -> float:
        """
        Calculate viral coefficient.
        
        K = i · c
        
        where:
        - i: average invitations sent per user
        - c: conversion rate (fraction of invitations that convert)
        
        K > 1: viral growth
        K = 1: linear growth
        K < 1: sub-linear growth
        
        Args:
            invitations_per_user: Average invitations per user (i)
            conversion_rate: Conversion rate (c)
            
        Returns:
            Viral coefficient K
        """
        return invitations_per_user * conversion_rate
    
    @staticmethod
    def viral_growth(
        initial_users: float,
        K: float,
        cycles: int
    ) -> np.ndarray:
        """
        Simulate viral growth over multiple cycles.
        
        U_n = U_0 · K^n
        
        Args:
            initial_users: Initial user count U_0
            K: Viral coefficient
            cycles: Number of viral cycles
            
        Returns:
            User count at each cycle
        """
        n = np.arange(cycles + 1)
        return initial_users * (K ** n)
    
    @staticmethod
    def exponential_retention(
        t: np.ndarray,
        R0: float,
        lambda_decay: float
    ) -> np.ndarray:
        """
        Exponential retention model.
        
        R(t) = R_0 · e^(-λt)
        
        Args:
            t: Time points (e.g., days since signup)
            R0: Initial retention rate
            lambda_decay: Decay rate λ
            
        Returns:
            Retention rate at each time point
        """
        return R0 * np.exp(-lambda_decay * t)
    
    @staticmethod
    def power_law_retention(
        t: np.ndarray,
        R0: float,
        alpha: float,
        beta: float
    ) -> np.ndarray:
        """
        Power-law retention model.
        
        R(t) = R_0 / (1 + α·t)^β
        
        Power-law retention often fits real user behavior better than exponential.
        
        Args:
            t: Time points
            R0: Initial retention rate
            alpha: Scale parameter α
            beta: Shape parameter β
            
        Returns:
            Retention rate at each time point
        """
        return R0 / ((1 + alpha * t) ** beta)
    
    @staticmethod
    def fit_retention(
        t: np.ndarray,
        retention: np.ndarray,
        model: str = "power_law"
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Fit retention model to data.
        
        Args:
            t: Time points
            retention: Observed retention rates
            model: Model type ("exponential" or "power_law")
            
        Returns:
            Tuple of (optimal_params, covariance_matrix)
        """
        if model == "exponential":
            def func(t, R0, lambda_decay):
                return GrowthModels.exponential_retention(t, R0, lambda_decay)
            initial_guess = (retention[0], 0.1)
        elif model == "power_law":
            def func(t, R0, alpha, beta):
                return GrowthModels.power_law_retention(t, R0, alpha, beta)
            initial_guess = (retention[0], 0.1, 1.0)
        else:
            raise ValueError(f"Unknown model: {model}")
        
        params, cov = curve_fit(func, t, retention, p0=initial_guess, maxfev=10000)
        return params, cov
    
    @staticmethod
    def sir_model(
        t: np.ndarray,
        N: float,
        beta: float,
        gamma: float,
        I0: float = 1.0,
        R0: float = 0.0
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        SIR compartmental model for adoption dynamics.
        
        Analogous to epidemic models:
        - S: Susceptible (potential users)
        - I: Infected (active users spreading the word)
        - R: Recovered (churned or satisfied users)
        
        dS/dt = -β·S·I/N
        dI/dt = β·S·I/N - γ·I
        dR/dt = γ·I
        
        Args:
            t: Time points
            N: Total population
            beta: Contact rate (β)
            gamma: Recovery rate (γ)
            I0: Initial infected (active users)
            R0: Initial recovered
            
        Returns:
            Tuple of (S, I, R) arrays
        """
        def sir_ode(y, t, N, beta, gamma):
            """SIR ODE system."""
            S, I, R = y
            dS = -beta * S * I / N
            dI = beta * S * I / N - gamma * I
            dR = gamma * I
            return [dS, dI, dR]
        
        # Initial conditions
        S0 = N - I0 - R0
        y0 = [S0, I0, R0]
        
        # Solve ODE
        solution = odeint(sir_ode, y0, t, args=(N, beta, gamma))
        
        S = solution[:, 0]
        I = solution[:, 1]
        R = solution[:, 2]
        
        return S, I, R
    
    @staticmethod
    def basic_reproduction_number(
        beta: float,
        gamma: float
    ) -> float:
        """
        Calculate basic reproduction number R_0 for SIR model.
        
        R_0 = β / γ
        
        R_0 > 1: epidemic (viral growth)
        R_0 < 1: dies out
        
        Args:
            beta: Contact rate
            gamma: Recovery rate
            
        Returns:
            Basic reproduction number
        """
        return beta / gamma
    
    @staticmethod
    def cohort_analysis(
        cohort_data: Dict[str, np.ndarray],
        time_periods: int
    ) -> Dict[str, np.ndarray]:
        """
        Perform cohort retention analysis.
        
        Args:
            cohort_data: Dictionary mapping cohort_id to retention array
            time_periods: Number of time periods to analyze
            
        Returns:
            Dictionary with cohort statistics
        """
        cohorts = list(cohort_data.values())
        cohort_matrix = np.array(cohorts)
        
        return {
            'mean_retention': np.mean(cohort_matrix, axis=0),
            'median_retention': np.median(cohort_matrix, axis=0),
            'std_retention': np.std(cohort_matrix, axis=0),
            'cohort_matrix': cohort_matrix,
        }
    
    @staticmethod
    def ltv_calculation(
        arpu: float,
        retention_curve: np.ndarray,
        discount_rate: float = 0.0
    ) -> float:
        """
        Calculate Lifetime Value (LTV) from retention curve.
        
        LTV = Σ_t ARPU · R(t) · (1 + d)^(-t)
        
        Args:
            arpu: Average Revenue Per User per period
            retention_curve: Retention rates over time
            discount_rate: Discount rate for future revenue
            
        Returns:
            Lifetime value
        """
        t = np.arange(len(retention_curve))
        discount_factors = (1 + discount_rate) ** (-t)
        ltv = np.sum(arpu * retention_curve * discount_factors)
        return ltv
    
    @staticmethod
    def churn_rate(
        retention: np.ndarray
    ) -> np.ndarray:
        """
        Calculate churn rate from retention curve.
        
        Churn(t) = R(t-1) - R(t)
        
        Args:
            retention: Retention rates over time
            
        Returns:
            Churn rates
        """
        churn = np.zeros_like(retention)
        churn[1:] = retention[:-1] - retention[1:]
        return churn


# Example usage
if __name__ == "__main__":
    growth = GrowthModels()
    
    # 1. Logistic growth
    print("1. Logistic Growth Model")
    t = np.linspace(0, 24, 100)  # 24 months
    users = growth.logistic_growth(t, K=100000, r=0.5, t0=12)
    print(f"   Users at month 6: {users[25]:.0f}")
    print(f"   Users at month 12: {users[50]:.0f}")
    print(f"   Users at month 24: {users[-1]:.0f}")
    
    # 2. Bass diffusion
    print("\n2. Bass Diffusion Model")
    adopters, cumulative = growth.bass_diffusion(
        t, m=100000, p=0.03, q=0.38
    )
    peak_idx = np.argmax(adopters)
    print(f"   Peak adoption at month {t[peak_idx]:.1f}")
    print(f"   Peak adoption rate: {adopters[peak_idx]:.0f} users/month")
    print(f"   Final cumulative: {cumulative[-1]:.0f} users")
    
    # 3. Viral coefficient
    print("\n3. Viral Growth")
    K = growth.viral_coefficient(invitations_per_user=5, conversion_rate=0.25)
    print(f"   Viral coefficient K = {K:.2f}")
    viral_users = growth.viral_growth(initial_users=100, K=K, cycles=10)
    print(f"   Users after 10 cycles: {viral_users[-1]:.0f}")
    
    # 4. Retention models
    print("\n4. Retention Models")
    t_retention = np.arange(0, 91)  # 90 days
    exp_retention = growth.exponential_retention(t_retention, R0=1.0, lambda_decay=0.02)
    power_retention = growth.power_law_retention(t_retention, R0=1.0, alpha=0.1, beta=0.5)
    print(f"   Day 7 retention (exponential): {exp_retention[7]:.1%}")
    print(f"   Day 7 retention (power-law): {power_retention[7]:.1%}")
    print(f"   Day 30 retention (exponential): {exp_retention[30]:.1%}")
    print(f"   Day 30 retention (power-law): {power_retention[30]:.1%}")
    
    # 5. SIR model
    print("\n5. SIR Adoption Model")
    t_sir = np.linspace(0, 100, 1000)
    S, I, R = growth.sir_model(t_sir, N=10000, beta=0.5, gamma=0.1, I0=10)
    R0_sir = growth.basic_reproduction_number(beta=0.5, gamma=0.1)
    peak_active_idx = np.argmax(I)
    print(f"   R_0 = {R0_sir:.2f} ({'viral' if R0_sir > 1 else 'not viral'})")
    print(f"   Peak active users: {I[peak_active_idx]:.0f} at t={t_sir[peak_active_idx]:.1f}")
    print(f"   Final adopted: {R[-1]:.0f} users")
    
    # 6. LTV calculation
    print("\n6. Lifetime Value")
    ltv = growth.ltv_calculation(arpu=10, retention_curve=power_retention, discount_rate=0.01)
    print(f"   LTV with $10 ARPU: ${ltv:.2f}")
