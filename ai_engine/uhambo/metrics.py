"""
Evaluation Metrics

Provides metrics for evaluating RAG, QA, spaced repetition, IRT, and TTS systems.
"""

import numpy as np
from typing import List, Tuple, Dict, Set, Optional
from collections import Counter


class Metrics:
    """
    Evaluation metrics for AI engine components.
    """
    
    # ==================== Retrieval Metrics ====================
    
    @staticmethod
    def recall_at_k(
        retrieved: List[str],
        relevant: Set[str],
        k: int
    ) -> float:
        """
        Calculate Recall@k for retrieval.
        
        Recall@k = |retrieved[:k] ∩ relevant| / |relevant|
        
        Args:
            retrieved: List of retrieved document IDs (ordered by relevance)
            relevant: Set of relevant document IDs
            k: Cutoff position
            
        Returns:
            Recall@k score in [0, 1]
        """
        if not relevant:
            return 0.0
        
        retrieved_at_k = set(retrieved[:k])
        intersection = retrieved_at_k & relevant
        
        return len(intersection) / len(relevant)
    
    @staticmethod
    def precision_at_k(
        retrieved: List[str],
        relevant: Set[str],
        k: int
    ) -> float:
        """
        Calculate Precision@k for retrieval.
        
        Precision@k = |retrieved[:k] ∩ relevant| / k
        
        Args:
            retrieved: List of retrieved document IDs
            relevant: Set of relevant document IDs
            k: Cutoff position
            
        Returns:
            Precision@k score in [0, 1]
        """
        if k == 0:
            return 0.0
        
        retrieved_at_k = set(retrieved[:k])
        intersection = retrieved_at_k & relevant
        
        return len(intersection) / k
    
    @staticmethod
    def average_precision(
        retrieved: List[str],
        relevant: Set[str]
    ) -> float:
        """
        Calculate Average Precision (AP).
        
        AP = (Σ_k Precision@k · rel(k)) / |relevant|
        
        Args:
            retrieved: List of retrieved document IDs
            relevant: Set of relevant document IDs
            
        Returns:
            Average precision score in [0, 1]
        """
        if not relevant:
            return 0.0
        
        precision_sum = 0.0
        num_relevant = 0
        
        for k in range(1, len(retrieved) + 1):
            if retrieved[k-1] in relevant:
                num_relevant += 1
                precision_sum += num_relevant / k
        
        return precision_sum / len(relevant)
    
    @staticmethod
    def mean_average_precision(
        queries: List[Tuple[List[str], Set[str]]]
    ) -> float:
        """
        Calculate Mean Average Precision (MAP).
        
        MAP = (1/|Q|) Σ_q AP(q)
        
        Args:
            queries: List of (retrieved, relevant) tuples for each query
            
        Returns:
            MAP score in [0, 1]
        """
        if not queries:
            return 0.0
        
        ap_scores = [
            Metrics.average_precision(retrieved, relevant)
            for retrieved, relevant in queries
        ]
        
        return np.mean(ap_scores)
    
    @staticmethod
    def mrr(
        retrieved_lists: List[List[str]],
        relevant_lists: List[Set[str]]
    ) -> float:
        """
        Calculate Mean Reciprocal Rank (MRR).
        
        MRR = (1/|Q|) Σ_q (1/rank_q)
        
        where rank_q is the position of the first relevant document.
        
        Args:
            retrieved_lists: List of retrieved document lists (one per query)
            relevant_lists: List of relevant document sets (one per query)
            
        Returns:
            MRR score
        """
        if not retrieved_lists:
            return 0.0
        
        reciprocal_ranks = []
        
        for retrieved, relevant in zip(retrieved_lists, relevant_lists):
            rank = None
            for i, doc_id in enumerate(retrieved, start=1):
                if doc_id in relevant:
                    rank = i
                    break
            
            if rank is not None:
                reciprocal_ranks.append(1.0 / rank)
            else:
                reciprocal_ranks.append(0.0)
        
        return np.mean(reciprocal_ranks)
    
    @staticmethod
    def ndcg_at_k(
        retrieved: List[str],
        relevance_scores: Dict[str, float],
        k: int
    ) -> float:
        """
        Calculate Normalized Discounted Cumulative Gain at k.
        
        DCG@k = Σ_{i=1}^k (2^{rel_i} - 1) / log_2(i + 1)
        NDCG@k = DCG@k / IDCG@k
        
        Args:
            retrieved: List of retrieved document IDs
            relevance_scores: Dictionary mapping doc_id to relevance score
            k: Cutoff position
            
        Returns:
            NDCG@k score in [0, 1]
        """
        def dcg(scores, k):
            """Calculate DCG."""
            scores = scores[:k]
            return np.sum([
                (2**score - 1) / np.log2(i + 2)
                for i, score in enumerate(scores)
            ])
        
        # Get relevance scores for retrieved documents
        retrieved_scores = [
            relevance_scores.get(doc_id, 0.0)
            for doc_id in retrieved[:k]
        ]
        
        # Calculate DCG
        dcg_score = dcg(retrieved_scores, k)
        
        # Calculate IDCG (ideal DCG with perfect ranking)
        ideal_scores = sorted(relevance_scores.values(), reverse=True)
        idcg_score = dcg(ideal_scores, k)
        
        if idcg_score == 0:
            return 0.0
        
        return dcg_score / idcg_score
    
    # ==================== QA Metrics ====================
    
    @staticmethod
    def exact_match(
        prediction: str,
        ground_truth: str
    ) -> float:
        """
        Calculate Exact Match (EM) score.
        
        Args:
            prediction: Predicted answer
            ground_truth: Ground truth answer
            
        Returns:
            1.0 if exact match, 0.0 otherwise
        """
        # Normalize: lowercase and strip whitespace
        pred_normalized = prediction.lower().strip()
        truth_normalized = ground_truth.lower().strip()
        
        return 1.0 if pred_normalized == truth_normalized else 0.0
    
    @staticmethod
    def f1_score(
        prediction: str,
        ground_truth: str
    ) -> float:
        """
        Calculate token-level F1 score for QA.
        
        F1 = 2 · (precision · recall) / (precision + recall)
        
        Args:
            prediction: Predicted answer
            ground_truth: Ground truth answer
            
        Returns:
            F1 score in [0, 1]
        """
        # Tokenize
        pred_tokens = prediction.lower().split()
        truth_tokens = ground_truth.lower().split()
        
        if not pred_tokens or not truth_tokens:
            return 0.0
        
        # Count common tokens
        pred_counter = Counter(pred_tokens)
        truth_counter = Counter(truth_tokens)
        
        common = pred_counter & truth_counter
        num_common = sum(common.values())
        
        if num_common == 0:
            return 0.0
        
        precision = num_common / len(pred_tokens)
        recall = num_common / len(truth_tokens)
        
        f1 = 2 * (precision * recall) / (precision + recall)
        
        return f1
    
    @staticmethod
    def bleu_score(
        prediction: str,
        reference: str,
        n: int = 4
    ) -> float:
        """
        Calculate BLEU score (simplified version).
        
        Args:
            prediction: Predicted text
            reference: Reference text
            n: Maximum n-gram order
            
        Returns:
            BLEU score in [0, 1]
        """
        pred_tokens = prediction.lower().split()
        ref_tokens = reference.lower().split()
        
        if not pred_tokens or not ref_tokens:
            return 0.0
        
        # Calculate n-gram precisions
        precisions = []
        for i in range(1, n + 1):
            pred_ngrams = [tuple(pred_tokens[j:j+i]) for j in range(len(pred_tokens) - i + 1)]
            ref_ngrams = [tuple(ref_tokens[j:j+i]) for j in range(len(ref_tokens) - i + 1)]
            
            if not pred_ngrams:
                precisions.append(0.0)
                continue
            
            pred_counter = Counter(pred_ngrams)
            ref_counter = Counter(ref_ngrams)
            
            common = pred_counter & ref_counter
            num_common = sum(common.values())
            
            precision = num_common / len(pred_ngrams)
            precisions.append(precision)
        
        # Geometric mean of precisions
        if any(p == 0 for p in precisions):
            return 0.0
        
        bleu = np.exp(np.mean([np.log(p) for p in precisions]))
        
        # Brevity penalty
        bp = min(1.0, np.exp(1 - len(ref_tokens) / len(pred_tokens)))
        
        return bp * bleu
    
    # ==================== Spaced Repetition Metrics ====================
    
    @staticmethod
    def retention_rate(
        reviews: List[Tuple[int, bool]],
        time_window: Optional[int] = None
    ) -> float:
        """
        Calculate retention rate from review history.
        
        Args:
            reviews: List of (days_since_last_review, success) tuples
            time_window: Optional time window to filter reviews
            
        Returns:
            Retention rate in [0, 1]
        """
        if not reviews:
            return 0.0
        
        if time_window is not None:
            reviews = [(days, success) for days, success in reviews if days <= time_window]
        
        if not reviews:
            return 0.0
        
        successes = sum(1 for _, success in reviews if success)
        return successes / len(reviews)
    
    @staticmethod
    def forgetting_curve(
        reviews: List[Tuple[int, bool]],
        time_bins: np.ndarray
    ) -> np.ndarray:
        """
        Estimate forgetting curve from review data.
        
        Args:
            reviews: List of (days_since_last_review, success) tuples
            time_bins: Time bins for grouping reviews
            
        Returns:
            Retention rate for each time bin
        """
        retention_rates = np.zeros(len(time_bins) - 1)
        
        for i in range(len(time_bins) - 1):
            bin_start = time_bins[i]
            bin_end = time_bins[i + 1]
            
            bin_reviews = [
                success for days, success in reviews
                if bin_start <= days < bin_end
            ]
            
            if bin_reviews:
                retention_rates[i] = sum(bin_reviews) / len(bin_reviews)
            else:
                retention_rates[i] = np.nan
        
        return retention_rates
    
    # ==================== IRT Metrics ====================
    
    @staticmethod
    def irt_rmse(
        predicted_abilities: np.ndarray,
        true_abilities: np.ndarray
    ) -> float:
        """
        Calculate RMSE for ability estimates.
        
        RMSE = sqrt(mean((θ_pred - θ_true)²))
        
        Args:
            predicted_abilities: Predicted θ values
            true_abilities: True θ values
            
        Returns:
            RMSE value
        """
        return np.sqrt(np.mean((predicted_abilities - true_abilities) ** 2))
    
    @staticmethod
    def irt_bias(
        predicted_abilities: np.ndarray,
        true_abilities: np.ndarray
    ) -> float:
        """
        Calculate bias in ability estimates.
        
        Bias = mean(θ_pred - θ_true)
        
        Args:
            predicted_abilities: Predicted θ values
            true_abilities: True θ values
            
        Returns:
            Bias value
        """
        return np.mean(predicted_abilities - true_abilities)
    
    @staticmethod
    def irt_correlation(
        predicted_abilities: np.ndarray,
        true_abilities: np.ndarray
    ) -> float:
        """
        Calculate correlation between predicted and true abilities.
        
        Args:
            predicted_abilities: Predicted θ values
            true_abilities: True θ values
            
        Returns:
            Pearson correlation coefficient
        """
        return np.corrcoef(predicted_abilities, true_abilities)[0, 1]
    
    # ==================== TTS Metrics (Stubs) ====================
    
    @staticmethod
    def mos_score(
        audio_path: str,
        **kwargs
    ) -> float:
        """
        Mean Opinion Score for TTS quality (stub).
        
        Args:
            audio_path: Path to audio file
            
        Returns:
            MOS score in [1, 5]
        """
        # Stub implementation
        return np.random.uniform(3.5, 4.5)
    
    @staticmethod
    def wer_score(
        audio_path: str,
        reference_text: str,
        **kwargs
    ) -> float:
        """
        Word Error Rate for TTS (stub).
        
        Args:
            audio_path: Path to audio file
            reference_text: Reference text
            
        Returns:
            WER score (lower is better)
        """
        # Stub implementation
        return np.random.uniform(0.0, 0.1)
    
    # ==================== Utility Functions ====================
    
    @staticmethod
    def confusion_matrix(
        predictions: List[bool],
        ground_truth: List[bool]
    ) -> Dict[str, int]:
        """
        Calculate confusion matrix.
        
        Args:
            predictions: Predicted labels
            ground_truth: True labels
            
        Returns:
            Dictionary with TP, TN, FP, FN counts
        """
        tp = sum(1 for p, t in zip(predictions, ground_truth) if p and t)
        tn = sum(1 for p, t in zip(predictions, ground_truth) if not p and not t)
        fp = sum(1 for p, t in zip(predictions, ground_truth) if p and not t)
        fn = sum(1 for p, t in zip(predictions, ground_truth) if not p and t)
        
        return {'TP': tp, 'TN': tn, 'FP': fp, 'FN': fn}
    
    @staticmethod
    def classification_metrics(
        predictions: List[bool],
        ground_truth: List[bool]
    ) -> Dict[str, float]:
        """
        Calculate classification metrics.
        
        Args:
            predictions: Predicted labels
            ground_truth: True labels
            
        Returns:
            Dictionary with accuracy, precision, recall, F1
        """
        cm = Metrics.confusion_matrix(predictions, ground_truth)
        
        total = cm['TP'] + cm['TN'] + cm['FP'] + cm['FN']
        accuracy = (cm['TP'] + cm['TN']) / total if total > 0 else 0.0
        
        precision = cm['TP'] / (cm['TP'] + cm['FP']) if (cm['TP'] + cm['FP']) > 0 else 0.0
        recall = cm['TP'] / (cm['TP'] + cm['FN']) if (cm['TP'] + cm['FN']) > 0 else 0.0
        
        f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
        
        return {
            'accuracy': accuracy,
            'precision': precision,
            'recall': recall,
            'f1': f1,
            **cm
        }


# Example usage
if __name__ == "__main__":
    metrics = Metrics()
    
    # 1. Retrieval metrics
    print("1. Retrieval Metrics")
    retrieved = ["doc1", "doc3", "doc5", "doc2", "doc7"]
    relevant = {"doc1", "doc2", "doc4"}
    
    recall_5 = metrics.recall_at_k(retrieved, relevant, k=5)
    precision_5 = metrics.precision_at_k(retrieved, relevant, k=5)
    ap = metrics.average_precision(retrieved, relevant)
    
    print(f"   Recall@5: {recall_5:.2%}")
    print(f"   Precision@5: {precision_5:.2%}")
    print(f"   Average Precision: {ap:.3f}")
    
    # 2. QA metrics
    print("\n2. QA Metrics")
    prediction = "The capital of France is Paris"
    ground_truth = "Paris is the capital of France"
    
    em = metrics.exact_match(prediction, ground_truth)
    f1 = metrics.f1_score(prediction, ground_truth)
    
    print(f"   Exact Match: {em:.0f}")
    print(f"   F1 Score: {f1:.3f}")
    
    # 3. IRT metrics
    print("\n3. IRT Metrics")
    predicted_theta = np.array([0.5, 1.2, -0.3, 0.8, -1.0])
    true_theta = np.array([0.6, 1.0, -0.5, 0.9, -0.8])
    
    rmse = metrics.irt_rmse(predicted_theta, true_theta)
    bias = metrics.irt_bias(predicted_theta, true_theta)
    corr = metrics.irt_correlation(predicted_theta, true_theta)
    
    print(f"   RMSE: {rmse:.3f}")
    print(f"   Bias: {bias:.3f}")
    print(f"   Correlation: {corr:.3f}")
    
    # 4. Classification metrics
    print("\n4. Classification Metrics")
    predictions = [True, True, False, True, False, False, True, False]
    ground_truth = [True, False, False, True, False, True, True, False]
    
    class_metrics = metrics.classification_metrics(predictions, ground_truth)
    print(f"   Accuracy: {class_metrics['accuracy']:.2%}")
    print(f"   Precision: {class_metrics['precision']:.2%}")
    print(f"   Recall: {class_metrics['recall']:.2%}")
    print(f"   F1: {class_metrics['f1']:.3f}")
