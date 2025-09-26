"""
OrchestratorAgent - Coordinates multiple ExecutorAgents for parallel test execution
"""
import asyncio
from typing import List, Dict, Any
from pydantic import BaseModel
import uuid
from datetime import datetime

from agents.executor_agent import ExecutorAgent
from agents.ranker_agent import RankedStrategy

class ExecutionResult(BaseModel):
    """Result of a test execution"""
    test_id: str
    strategy_name: str
    status: str  # 'completed' | 'failed'
    start_time: str
    end_time: str
    total_steps: int
    artifacts: List[str]
    agent_id: str
    score: float = 0.0
    notes: List[str] = []

class OrchestratorAgent:
    def __init__(self, max_concurrent: int = 3):
        """
        Initialize OrchestratorAgent
        
        Args:
            max_concurrent: Maximum number of concurrent ExecutorAgents
        """
        self.max_concurrent = max_concurrent
        self.execution_results: Dict[str, ExecutionResult] = {}
        self.semaphore = asyncio.Semaphore(max_concurrent)
    
    async def execute_tests(self, strategies: List[RankedStrategy], game_url: str) -> Dict[str, ExecutionResult]:
        """
        Execute tests using multiple ExecutorAgents in parallel
        
        Args:
            strategies: List of strategies to execute
            game_url: URL of the game to test
            
        Returns:
            Dictionary of test results keyed by test_id
        """
        # Filter for selected strategies
        selected_strategies = [s for s in strategies if s.selected]
        
        # Create tasks for each strategy
        tasks = []
        for i, strategy in enumerate(selected_strategies):
            test_id = f"test_{uuid.uuid4().hex[:8]}"
            tasks.append(self._execute_single_test(test_id, strategy, game_url, i))
        
        # Execute all tasks concurrently with semaphore limiting
        await asyncio.gather(*tasks)
        
        return self.execution_results
    
    async def _execute_single_test(self, test_id: str, strategy: RankedStrategy, game_url: str, agent_index: int):
        """Execute a single test with an ExecutorAgent"""
        async with self.semaphore:
            agent_id = f"agent_{agent_index}"
            
            # Initialize result with pending status
            result = ExecutionResult(
                test_id=test_id,
                strategy_name=strategy.name,
                status="pending",
                start_time=datetime.now().isoformat(),
                end_time="",
                total_steps=0,
                artifacts=[],
                agent_id=agent_id,
                notes=[]
            )
            
            self.execution_results[test_id] = result
            
            try:
                # Create and run ExecutorAgent
                agent = ExecutorAgent(agent_id)
                await agent.setup_browser(headless=True)  # Set to False for demo videos
                
                try:
                    # Navigate to game and execute test
                    await agent.navigate_to_game(game_url)
                    execution_result = await agent.execute_test(strategy.name, max_steps=strategy.expected_steps)
                    
                    # Update result with success
                    result.status = "completed"
                    result.end_time = datetime.now().isoformat()
                    result.total_steps = execution_result["total_steps"]
                    result.artifacts = execution_result["artifacts"]
                    result.score = execution_result.get("score", 0.0)
                    result.notes = execution_result.get("notes", [])
                    
                except Exception as e:
                    # Update result with failure
                    result.status = "failed"
                    result.end_time = datetime.now().isoformat()
                    result.notes.append(f"Execution error: {str(e)}")
                
                finally:
                    # Clean up agent resources
                    await agent.cleanup()
            
            except Exception as e:
                # Update result with setup failure
                result.status = "failed"
                result.end_time = datetime.now().isoformat()
                result.notes.append(f"Agent setup error: {str(e)}")
            
            # Update execution results
            self.execution_results[test_id] = result
    
    async def validate_results(self, execution_results: Dict[str, ExecutionResult]) -> Dict[str, Any]:
        """
        Perform basic validation on test results
        
        Args:
            execution_results: Dictionary of test results
            
        Returns:
            Validation summary
        """
        # Count completed and failed tests
        completed = [r for r in execution_results.values() if r.status == "completed"]
        failed = [r for r in execution_results.values() if r.status == "failed"]
        
        # Calculate success rate
        total = len(execution_results)
        success_rate = (len(completed) / total) * 100 if total > 0 else 0
        
        # Calculate average steps for completed tests
        avg_steps = sum(r.total_steps for r in completed) / len(completed) if completed else 0
        
        # Count total artifacts
        total_artifacts = sum(len(r.artifacts) for r in execution_results.values())
        
        return {
            "success_rate": round(success_rate, 1),
            "avg_steps": round(avg_steps, 1),
            "total_artifacts": total_artifacts,
            "total_tests": total,
            "completed": len(completed),
            "failed": len(failed)
        }