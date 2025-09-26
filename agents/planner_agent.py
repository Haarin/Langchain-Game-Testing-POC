"""
PlannerAgent - Uses LangChain to generate test strategies for the puzzle game
"""
import asyncio
import os
from typing import List, Dict, Any
from pydantic import BaseModel
import random
from langchain.prompts import PromptTemplate
from langchain.chains import LLMChain
from langchain.chat_models import ChatOpenAI
from langchain.output_parsers import PydanticOutputParser
from langchain.schema import HumanMessage, SystemMessage

class TestStrategy(BaseModel):
    name: str
    description: str
    priority: int
    complexity: int
    expected_steps: int

class PlannerAgent:
    def __init__(self):
        # Initialize LangChain components
        try:
            # Try to use OpenAI API if key is available
            self.llm = ChatOpenAI(temperature=0.7, model="gpt-3.5-turbo")
            self.use_langchain = True
        except:
            # Fallback to mock if no API key
            self.use_langchain = False
            print("Warning: Using mock LLM as OpenAI API key not found")
        
        self.game_mechanics = {
            "pair_matching": "Click two cells with same number or sum=10",
            "adjacency": "Only adjacent cells (row/column/diagonal) can be paired",
            "clearing": "Matched pairs disappear from grid",
            "wrapping": "New numbers fill empty spaces",
            "objective": "Clear as many pairs as possible"
        }
        
        # Setup LangChain parser
        self.parser = PydanticOutputParser(pydantic_object=TestStrategy)
    
    async def generate_test_cases(self, game_url: str, target_count: int = 24) -> List[TestStrategy]:
        """
        Generate diverse test strategies using LangChain analysis
        """
        if self.use_langchain:
            return await self._generate_with_langchain(game_url, target_count)
        else:
            return await self._generate_mock_strategies(target_count)
    
    async def _generate_with_langchain(self, game_url: str, target_count: int) -> List[TestStrategy]:
        """Use LangChain to generate test strategies"""
        # System prompt to describe the game and testing task
        system_prompt = f"""
        You are an expert game testing strategist. Your task is to generate diverse test strategies 
        for a number/math puzzle game at {game_url}.
        
        Game mechanics:
        - Players match pairs of numbers that are either identical or sum to 10
        - Only adjacent cells (horizontally, vertically, or diagonally) can be paired
        - Matched pairs disappear from the grid
        - New numbers fill empty spaces from above
        - The objective is to clear as many pairs as possible
        
        Generate {target_count} unique test strategies with different approaches to playing the game.
        Each strategy should have:
        1. A unique name (snake_case)
        2. A detailed description of how it works
        3. A priority score (1-100) indicating how important it is to test
        4. A complexity score (1-10) indicating how difficult it is to implement
        5. Expected number of steps to execute (5-30)
        
        Format each strategy as a JSON object matching this schema:
        {self.parser.get_format_instructions()}
        """
        
        strategies = []
        
        # Generate strategies in batches to reach target count
        batch_size = min(5, target_count)
        batches_needed = (target_count + batch_size - 1) // batch_size
        
        for batch in range(batches_needed):
            human_prompt = f"Generate {batch_size} unique test strategies for the number puzzle game. Make them diverse and creative."
            
            messages = [
                SystemMessage(content=system_prompt),
                HumanMessage(content=human_prompt)
            ]
            
            # Get response from LLM
            response = await self.llm.agenerate([messages])
            content = response.generations[0][0].text
            
            # Parse strategies from response
            try:
                # Extract JSON objects from response
                import re
                import json
                
                # Find all JSON-like objects in the text
                json_matches = re.findall(r'\{[^{}]*\}', content.replace('\n', ' '))
                
                for json_str in json_matches:
                    try:
                        data = json.loads(json_str)
                        strategy = TestStrategy(**data)
                        strategies.append(strategy)
                    except:
                        continue
            except Exception as e:
                print(f"Error parsing strategies: {e}")
            
            # Simulate processing time
            await asyncio.sleep(0.5)
            
            # Break if we have enough strategies
            if len(strategies) >= target_count:
                break
        
        # If we didn't get enough strategies, fill with mock ones
        if len(strategies) < target_count:
            mock_strategies = await self._generate_mock_strategies(target_count - len(strategies))
            strategies.extend(mock_strategies)
        
        # Sort by priority (highest first)
        strategies.sort(key=lambda x: x.priority, reverse=True)
        
        return strategies[:target_count]
    
    async def _generate_mock_strategies(self, target_count: int) -> List[TestStrategy]:
        """Generate mock strategies when LangChain is not available"""
        # Base strategies
        base_strategies = [
            "greedy_pair_first", "greedy_highest_index", "diagonal_first",
            "sum10_prefer_same", "randomized", "wrap_aware", "corner_priority",
            "center_out", "spiral_pattern", "edge_elimination", "sequential_scan",
            "reverse_scan", "highest_value_first", "lowest_value_first",
            "cluster_detection", "pattern_recognition", "adaptive_threshold",
            "risk_assessment", "lookahead_planning", "backtrack_recovery",
            "nearest_neighbor", "farthest_pair", "even_odd_alternating",
            "prime_number_first", "composite_number_first", "boundary_focus",
            "interior_focus", "zigzag_pattern", "checkerboard_pattern",
            "random_with_retry", "greedy_with_lookahead"
        ]
        
        strategies = []
        
        # Generate strategies with mock reasoning
        for i, base_name in enumerate(base_strategies[:target_count]):
            # Analyze strategy complexity and other attributes
            complexity = self._analyze_strategy_complexity(base_name)
            priority = self._calculate_priority(base_name, complexity)
            description = self._generate_description(base_name)
            expected_steps = self._estimate_steps(base_name, complexity)
            
            strategy = TestStrategy(
                name=base_name,
                description=description,
                priority=priority,
                complexity=complexity,
                expected_steps=expected_steps
            )
            strategies.append(strategy)
            
            # Simulate incremental planning
            if i % 5 == 0:
                await asyncio.sleep(0.1)
        
        # Sort by priority (highest first)
        strategies.sort(key=lambda x: x.priority, reverse=True)
        
        return strategies
    
    def _analyze_strategy_complexity(self, strategy_name: str) -> int:
        """Simulate LLM analysis of strategy complexity"""
        complexity_map = {
            "randomized": 1, "greedy_pair_first": 2, "diagonal_first": 3,
            "sequential_scan": 2, "corner_priority": 3, "center_out": 4,
            "spiral_pattern": 5, "pattern_recognition": 7, "adaptive_threshold": 8,
            "lookahead_planning": 9, "backtrack_recovery": 10
        }
        return complexity_map.get(strategy_name, random.randint(3, 7))
    
    def _calculate_priority(self, strategy_name: str, complexity: int) -> int:
        """Calculate strategy priority based on effectiveness and complexity"""
        # Higher complexity strategies get higher priority for thorough testing
        base_priority = complexity * 10
        
        # Adjust based on strategy type
        if "random" in strategy_name:
            base_priority += 5  # Good for chaos testing
        if "greedy" in strategy_name:
            base_priority += 15  # Fundamental strategy
        if "adaptive" in strategy_name or "lookahead" in strategy_name:
            base_priority += 20  # Advanced strategies
        
        return min(base_priority, 100)
    
    def _generate_description(self, strategy_name: str) -> str:
        """Generate human-readable description of strategy"""
        descriptions = {
            "greedy_pair_first": "Always select the first available pair found",
            "greedy_highest_index": "Prioritize pairs with highest grid indices",
            "diagonal_first": "Look for diagonal pairs before row/column pairs",
            "sum10_prefer_same": "Prefer same-number pairs over sum-10 pairs",
            "randomized": "Select pairs randomly for chaos testing",
            "wrap_aware": "Consider grid wrapping behavior in pair selection",
            "corner_priority": "Start matching from grid corners",
            "center_out": "Begin matching from center and work outward",
            "spiral_pattern": "Follow spiral path through grid",
            "edge_elimination": "Clear edge cells first",
            "sequential_scan": "Scan grid left-to-right, top-to-bottom",
            "reverse_scan": "Scan grid right-to-left, bottom-to-top",
            "highest_value_first": "Target highest value numbers first",
            "lowest_value_first": "Target lowest value numbers first",
            "cluster_detection": "Identify and target number clusters",
            "pattern_recognition": "Detect repeating patterns in grid",
            "adaptive_threshold": "Dynamically adjust matching criteria",
            "risk_assessment": "Evaluate risk before each move",
            "lookahead_planning": "Plan multiple moves in advance",
            "backtrack_recovery": "Recover from suboptimal moves"
        }
        return descriptions.get(strategy_name, f"Advanced strategy: {strategy_name.replace('_', ' ')}")
    
    def _estimate_steps(self, strategy_name: str, complexity: int) -> int:
        """Estimate expected steps for strategy"""
        base_steps = 8 + (complexity * 2)
        
        # Adjust based on strategy efficiency
        if "random" in strategy_name:
            base_steps += random.randint(3, 8)  # Random is less efficient
        elif "greedy" in strategy_name:
            base_steps += random.randint(1, 4)  # Greedy is efficient
        elif "adaptive" in strategy_name:
            base_steps += random.randint(2, 6)  # Adaptive varies
        
        return min(max(base_steps, 5), 25)  # Keep between 5-25 steps

    def format_for_ranking(self, strategies: List[TestStrategy]) -> List[Dict]:
        """Format strategies for RankerAgent consumption"""
        return [
            {
                "name": s.name,
                "description": s.description,
                "priority": s.priority,
                "complexity": s.complexity,
                "expected_steps": s.expected_steps
            }
            for s in strategies
        ]