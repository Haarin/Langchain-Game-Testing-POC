"""
AnalyzerAgent - Validates test results with repeat and cross-agent validations
"""
from typing import List, Dict, Any
from pydantic import BaseModel
import json
import os
from datetime import datetime
from agents.orchestrator_agent import ExecutionResult

class ValidationResult(BaseModel):
    """Result of test validation"""
    reproducibility: str
    cross_agent_validation: str
    anomalies_detected: int
    confidence_score: float
    triage_notes: List[Dict[str, str]]

class AnalyzerAgent:
    def __init__(self):
        """Initialize AnalyzerAgent"""
        self.validation_thresholds = {
            "high_confidence": 0.8,
            "medium_confidence": 0.6,
            "low_confidence": 0.4
        }
    
    async def analyze_results(self, execution_results: Dict[str, ExecutionResult]) -> ValidationResult:
        """
        Analyze test execution results and validate them
        
        Args:
            execution_results: Dictionary of test results
            
        Returns:
            ValidationResult with reproducibility, cross-validation, anomalies, and confidence
        """
        # Extract completed and failed tests
        completed_tests = [r for r in execution_results.values() if r.status == "completed"]
        failed_tests = [r for r in execution_results.values() if r.status == "failed"]
        
        # Calculate reproducibility
        total_tests = len(execution_results)
        success_rate = (len(completed_tests) / total_tests) * 100 if total_tests > 0 else 0
        reproducibility = f"{int(success_rate)}%"
        
        # Perform cross-agent validation
        cross_validation_result = await self._perform_cross_validation(completed_tests)
        cross_agent_validation = f"{cross_validation_result['passed']}/{cross_validation_result['total']} passed"
        
        # Detect anomalies
        anomalies = await self._detect_anomalies(execution_results)
        anomalies_detected = len(anomalies)
        
        # Calculate confidence score
        confidence_score = min(success_rate / 100, 1.0) * 0.6  # 60% weight on success rate
        confidence_score += cross_validation_result['score'] * 0.4  # 40% weight on cross-validation
        
        # Generate triage notes
        triage_notes = await self._generate_triage_notes(execution_results, anomalies)
        
        return ValidationResult(
            reproducibility=reproducibility,
            cross_agent_validation=cross_agent_validation,
            anomalies_detected=anomalies_detected,
            confidence_score=confidence_score,
            triage_notes=triage_notes
        )
    
    async def _perform_cross_validation(self, completed_tests: List[ExecutionResult]) -> Dict[str, Any]:
        """
        Perform cross-validation between different agent results
        
        Args:
            completed_tests: List of completed test results
            
        Returns:
            Dictionary with cross-validation results
        """
        if not completed_tests:
            return {"passed": 0, "total": 0, "score": 0.0}
        
        # Group tests by strategy
        strategy_groups = {}
        for test in completed_tests:
            if test.strategy_name not in strategy_groups:
                strategy_groups[test.strategy_name] = []
            strategy_groups[test.strategy_name].append(test)
        
        # Validate consistency within each strategy group
        total_validations = 0
        passed_validations = 0
        
        for strategy, tests in strategy_groups.items():
            if len(tests) <= 1:
                continue  # Skip strategies with only one test
            
            # Compare step counts and scores
            step_counts = [test.total_steps for test in tests]
            scores = [test.score for test in tests]
            
            # Calculate consistency metrics
            avg_steps = sum(step_counts) / len(step_counts)
            step_variance = sum((s - avg_steps) ** 2 for s in step_counts) / len(step_counts)
            
            # Check if step counts are consistent (variance below threshold)
            if step_variance < 5.0:  # Arbitrary threshold for consistency
                passed_validations += 1
            
            total_validations += 1
        
        # Calculate cross-validation score
        cross_validation_score = passed_validations / total_validations if total_validations > 0 else 0.0
        
        return {
            "passed": passed_validations,
            "total": total_validations,
            "score": cross_validation_score
        }
    
    async def _detect_anomalies(self, execution_results: Dict[str, ExecutionResult]) -> List[Dict[str, Any]]:
        """
        Detect anomalies in test results
        
        Args:
            execution_results: Dictionary of test results
            
        Returns:
            List of detected anomalies
        """
        anomalies = []
        
        # Check for tests with unusually high or low step counts
        completed_tests = [r for r in execution_results.values() if r.status == "completed"]
        if not completed_tests:
            return anomalies
        
        # Calculate average steps
        step_counts = [test.total_steps for test in completed_tests]
        avg_steps = sum(step_counts) / len(step_counts)
        
        # Check for outliers (tests with step counts far from average)
        for test in completed_tests:
            if test.total_steps > avg_steps * 1.5:  # 50% more than average
                anomalies.append({
                    "type": "high_step_count",
                    "test_id": test.test_id,
                    "strategy": test.strategy_name,
                    "steps": test.total_steps,
                    "avg_steps": avg_steps,
                    "severity": "medium"
                })
            elif test.total_steps < avg_steps * 0.5:  # 50% less than average
                anomalies.append({
                    "type": "low_step_count",
                    "test_id": test.test_id,
                    "strategy": test.strategy_name,
                    "steps": test.total_steps,
                    "avg_steps": avg_steps,
                    "severity": "medium"
                })
        
        # Check for strategies with high failure rates
        strategy_results = {}
        for test in execution_results.values():
            if test.strategy_name not in strategy_results:
                strategy_results[test.strategy_name] = {"total": 0, "failed": 0}
            
            strategy_results[test.strategy_name]["total"] += 1
            if test.status == "failed":
                strategy_results[test.strategy_name]["failed"] += 1
        
        # Identify strategies with high failure rates
        for strategy, results in strategy_results.items():
            failure_rate = results["failed"] / results["total"] if results["total"] > 0 else 0
            if failure_rate > 0.5:  # More than 50% failure rate
                anomalies.append({
                    "type": "high_failure_rate",
                    "strategy": strategy,
                    "failure_rate": f"{int(failure_rate * 100)}%",
                    "failed": results["failed"],
                    "total": results["total"],
                    "severity": "high"
                })
        
        return anomalies
    
    async def _generate_triage_notes(self, execution_results: Dict[str, ExecutionResult], 
                                    anomalies: List[Dict[str, Any]]) -> List[Dict[str, str]]:
        """
        Generate triage notes based on test results and anomalies
        
        Args:
            execution_results: Dictionary of test results
            anomalies: List of detected anomalies
            
        Returns:
            List of triage notes
        """
        triage_notes = []
        
        # Add notes for anomalies
        for anomaly in anomalies:
            if anomaly["type"] == "high_step_count":
                triage_notes.append({
                    "severity": anomaly["severity"],
                    "message": f"{anomaly['strategy']} strategy took {anomaly['steps']} steps, which is significantly higher than average ({int(anomaly['avg_steps'])})."
                })
            elif anomaly["type"] == "low_step_count":
                triage_notes.append({
                    "severity": anomaly["severity"],
                    "message": f"{anomaly['strategy']} strategy took only {anomaly['steps']} steps, which is significantly lower than average ({int(anomaly['avg_steps'])})."
                })
            elif anomaly["type"] == "high_failure_rate":
                triage_notes.append({
                    "severity": anomaly["severity"],
                    "message": f"{anomaly['strategy']} strategy has a high failure rate of {anomaly['failure_rate']} ({anomaly['failed']}/{anomaly['total']})."
                })
        
        # Add general notes based on overall results
        completed_tests = [r for r in execution_results.values() if r.status == "completed"]
        failed_tests = [r for r in execution_results.values() if r.status == "failed"]
        
        if len(completed_tests) == 0:
            triage_notes.append({
                "severity": "high",
                "message": "All tests failed. This indicates a critical issue with the test setup or game accessibility."
            })
        elif len(failed_tests) == 0:
            triage_notes.append({
                "severity": "low",
                "message": "All tests passed successfully. The game appears to be functioning as expected."
            })
        
        # Add notes about specific strategies if needed
        strategy_steps = {}
        for test in completed_tests:
            if test.strategy_name not in strategy_steps:
                strategy_steps[test.strategy_name] = []
            strategy_steps[test.strategy_name].append(test.total_steps)
        
        # Find strategies with inconsistent step counts
        for strategy, steps in strategy_steps.items():
            if len(steps) > 1:
                avg = sum(steps) / len(steps)
                variance = sum((s - avg) ** 2 for s in steps) / len(steps)
                if variance > 10:  # High variance in step counts
                    triage_notes.append({
                        "severity": "medium",
                        "message": f"{strategy} strategy shows inconsistent behavior with high variance in step counts."
                    })
        
        return triage_notes