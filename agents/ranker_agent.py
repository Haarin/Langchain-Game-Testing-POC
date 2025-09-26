"""
RankerAgent - Ranks and selects the most promising test strategies
"""
from typing import List, Dict, Any
from pydantic import BaseModel
import numpy as np
from agents.planner_agent import TestStrategy

class RankedStrategy(BaseModel):
    """Extended TestStrategy with ranking score"""
    name: str
    description: str
    priority: int
    complexity: int
    expected_steps: int
    rank_score: float
    selected: bool = False

class RankerAgent:
    def __init__(self):
        self.ranking_criteria = {
            "priority_weight": 0.4,       # Higher priority strategies are preferred
            "complexity_weight": 0.3,     # More complex strategies test more edge cases
            "diversity_weight": 0.2,      # Diverse strategies cover more test scenarios
            "efficiency_weight": 0.1      # Efficient strategies (fewer steps) are slightly preferred
        }
    
    async def rank_strategies(self, strategies: List[TestStrategy], top_n: int = 10) -> List[RankedStrategy]:
        """
        Rank test strategies and select the top N for execution
        """
        if not strategies:
            return []
        
        # Convert to RankedStrategy objects
        ranked_strategies = []
        for strategy in strategies:
            ranked_strategy = RankedStrategy(
                name=strategy.name,
                description=strategy.description,
                priority=strategy.priority,
                complexity=strategy.complexity,
                expected_steps=strategy.expected_steps,
                rank_score=0.0
            )
            ranked_strategies.append(ranked_strategy)
        
        # Calculate base scores from priority and complexity
        for strategy in ranked_strategies:
            priority_score = strategy.priority / 100  # Normalize to 0-1
            complexity_score = strategy.complexity / 10  # Normalize to 0-1
            efficiency_score = 1 - (strategy.expected_steps / 30)  # Normalize to 0-1, invert so lower is better
            
            # Calculate base score
            strategy.rank_score = (
                priority_score * self.ranking_criteria["priority_weight"] +
                complexity_score * self.ranking_criteria["complexity_weight"] +
                efficiency_score * self.ranking_criteria["efficiency_weight"]
            )
        
        # Calculate diversity bonus based on strategy name features
        self._apply_diversity_bonus(ranked_strategies)
        
        # Sort by rank score (descending)
        ranked_strategies.sort(key=lambda x: x.rank_score, reverse=True)
        
        # Mark top N as selected
        for i, strategy in enumerate(ranked_strategies):
            if i < top_n:
                strategy.selected = True
        
        return ranked_strategies
    
    def _apply_diversity_bonus(self, strategies: List[RankedStrategy]):
        """Apply diversity bonus to ensure varied test coverage"""
        # Extract features from strategy names
        features = set()
        for strategy in strategies:
            # Extract keywords from strategy name
            keywords = strategy.name.split('_')
            features.update(keywords)
        
        # Create feature vectors for each strategy
        feature_list = list(features)
        feature_vectors = []
        
        for strategy in strategies:
            vector = [0] * len(feature_list)
            keywords = strategy.name.split('_')
            
            for i, feature in enumerate(feature_list):
                if feature in keywords:
                    vector[i] = 1
            
            feature_vectors.append(vector)
        
        # Calculate diversity scores
        if len(strategies) > 1:
            diversity_scores = []
            
            for i, vec1 in enumerate(feature_vectors):
                # Average distance to other vectors
                distances = []
                for j, vec2 in enumerate(feature_vectors):
                    if i != j:
                        # Jaccard distance
                        intersection = sum(min(a, b) for a, b in zip(vec1, vec2))
                        union = sum(max(a, b) for a, b in zip(vec1, vec2))
                        distance = 1 - (intersection / union if union > 0 else 0)
                        distances.append(distance)
                
                avg_distance = sum(distances) / len(distances) if distances else 0
                diversity_scores.append(avg_distance)
            
            # Normalize diversity scores
            max_score = max(diversity_scores) if diversity_scores else 1
            normalized_scores = [score / max_score if max_score > 0 else 0 for score in diversity_scores]
            
            # Apply diversity bonus to rank scores
            for i, strategy in enumerate(strategies):
                diversity_bonus = normalized_scores[i] * self.ranking_criteria["diversity_weight"]
                strategy.rank_score += diversity_bonus