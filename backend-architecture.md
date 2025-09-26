# Multi-Agent Game Tester - Python FastAPI Backend Architecture

## Overview
This document outlines the Python FastAPI backend structure that connects to the React frontend you've built. The backend implements a multi-agent system for automated game testing.

## Project Structure
```
backend/
├── main.py                     # FastAPI app entry point
├── requirements.txt            # Python dependencies
├── agents/
│   ├── __init__.py
│   ├── base_agent.py          # Base agent class
│   ├── planner_agent.py       # LangChain-powered test generation
│   ├── ranker_agent.py        # Test case ranking
│   ├── orchestrator_agent.py  # Multi-agent coordination
│   ├── executor_agent.py      # Individual test execution
│   └── analyzer_agent.py      # Validation and analysis
├── models/
│   ├── __init__.py
│   ├── test_plan.py           # Pydantic models
│   ├── test_execution.py
│   └── validation_result.py
├── services/
│   ├── __init__.py
│   ├── artifact_service.py    # File storage and retrieval
│   ├── game_service.py        # Game interaction logic
│   └── validation_service.py  # Cross-agent validation
├── routers/
│   ├── __init__.py
│   ├── planning.py            # /api/planning endpoints
│   ├── execution.py           # /api/execution endpoints
│   └── reports.py             # /api/reports endpoints
├── database/
│   ├── __init__.py
│   ├── connection.py          # Database setup
│   └── models.py              # SQLAlchemy models
├── artifacts/                 # Storage for screenshots, logs, etc.
│   ├── screenshots/
│   ├── dom_snapshots/
│   ├── network_logs/
│   └── console_logs/
└── config/
    ├── __init__.py
    └── settings.py            # Configuration
```

## Key Dependencies (requirements.txt)
```txt
fastapi==0.104.1
uvicorn==0.24.0
langchain==0.1.0
langchain-openai==0.0.5
playwright==1.40.0
pydantic==2.5.0
sqlalchemy==2.0.23
alembic==1.13.0
pytest==7.4.3
pytest-asyncio==0.21.1
python-multipart==0.0.6
aiofiles==23.2.1
redis==5.0.1
celery==5.3.4
```

## API Endpoints (matching your React frontend)

### Planning Endpoints
```python
# POST /api/planning/generate
# Body: {"game_url": "https://play.ezygamers.com/"}
# Response: {
#   "plan_id": "plan_123",
#   "total_tests": 24,
#   "selected_tests": 10,
#   "strategies": ["greedy_pair_first", ...],
#   "status": "draft"
# }

# GET /api/planning/{plan_id}
# Response: TestPlan details
```

### Execution Endpoints
```python
# POST /api/execution/start/{plan_id}
# Response: {"execution_id": "exec_123", "status": "starting"}

# GET /api/execution/{execution_id}/status
# Response: Live execution status (for real-time updates)

# GET /api/execution/{execution_id}/tests
# Response: Array of individual test executions
```

### Reports Endpoints
```python
# GET /api/reports/{execution_id}
# Response: Complete report with validation results

# GET /api/reports/{execution_id}/artifacts/{test_id}
# Response: Download artifacts (screenshots, DOM, logs)

# GET /api/reports/{execution_id}/json
# Response: Full JSON report download
```

## Agent Implementations

### 1. PlannerAgent (LangChain)
```python
class PlannerAgent(BaseAgent):
    def __init__(self):
        self.llm = ChatOpenAI(model="gpt-4")
        self.chain = self._build_planning_chain()
    
    async def generate_test_cases(self, game_analysis: dict) -> List[TestCase]:
        # Uses LangChain to analyze game mechanics
        # Generates 20+ diverse test strategies
        # Returns structured test cases
        pass
```

### 2. RankerAgent
```python
class RankerAgent(BaseAgent):
    async def rank_and_select(self, test_cases: List[TestCase]) -> List[TestCase]:
        # Scores test cases based on:
        # - Strategy diversity
        # - Edge case coverage
        # - Execution complexity
        # Returns top 10 tests
        pass
```

### 3. OrchestratorAgent
```python
class OrchestratorAgent(BaseAgent):
    async def coordinate_execution(self, test_plan: TestPlan) -> ExecutionSession:
        # Manages multiple ExecutorAgents
        # Handles parallel execution
        # Coordinates artifact collection
        # Provides real-time status updates
        pass
```

### 4. ExecutorAgent
```python
class ExecutorAgent(BaseAgent):
    def __init__(self, agent_id: str):
        self.browser = None
        self.artifact_collector = ArtifactCollector(agent_id)
    
    async def execute_test(self, test_case: TestCase) -> TestResult:
        # Launches browser with Playwright
        # Implements game strategies
        # Captures artifacts at each step
        # Returns detailed results
        pass
```

### 5. AnalyzerAgent
```python
class AnalyzerAgent(BaseAgent):
    async def validate_results(self, execution_results: List[TestResult]) -> ValidationReport:
        # Performs cross-agent validation
        # Calculates reproducibility scores
        # Detects anomalies
        # Generates triage notes
        pass
```

## Real-time Updates
```python
# Use WebSocket or Server-Sent Events for live updates
from fastapi import WebSocket

@app.websocket("/ws/execution/{execution_id}")
async def websocket_endpoint(websocket: WebSocket, execution_id: str):
    await websocket.accept()
    # Stream real-time execution updates to frontend
```

## Artifact Management
```python
class ArtifactCollector:
    async def capture_screenshot(self, page, step_id: str):
        # Save to artifacts/screenshots/
        pass
    
    async def capture_dom_snapshot(self, page, step_id: str):
        # Save to artifacts/dom_snapshots/
        pass
    
    async def capture_network_logs(self, page, step_id: str):
        # Save to artifacts/network_logs/
        pass
    
    async def capture_console_logs(self, page, step_id: str):
        # Save to artifacts/console_logs/
        pass
```

## Integration with React Frontend

Your React app's API calls would change from:
```typescript
// BEFORE (mock)
const generateTestPlan = async () => {
    setIsPlanning(true);
    await new Promise(resolve => setTimeout(resolve, 2000));
    // ... mock data
};
```

To:
```typescript
// AFTER (real API)
const generateTestPlan = async () => {
    setIsPlanning(true);
    try {
        const response = await fetch('/api/planning/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ game_url: 'https://play.ezygamers.com/' })
        });
        const plan = await response.json();
        setCurrentPlan(plan);
    } catch (error) {
        console.error('Planning failed:', error);
    } finally {
        setIsPlanning(false);
    }
};
```

## Database Schema
```sql
-- Test Plans
CREATE TABLE test_plans (
    id VARCHAR PRIMARY KEY,
    total_tests INTEGER,
    selected_tests INTEGER,
    strategies JSON,
    status VARCHAR,
    created_at TIMESTAMP
);

-- Test Executions
CREATE TABLE test_executions (
    id VARCHAR PRIMARY KEY,
    plan_id VARCHAR REFERENCES test_plans(id),
    strategy VARCHAR,
    status VARCHAR,
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    steps INTEGER,
    artifacts JSON
);

-- Validation Results
CREATE TABLE validation_results (
    id VARCHAR PRIMARY KEY,
    execution_id VARCHAR,
    reproducibility_score FLOAT,
    cross_agent_validation JSON,
    anomalies_detected INTEGER,
    confidence_score FLOAT
);
```

## Deployment & Development

### Development Setup
```bash
# 1. Install Python dependencies
pip install -r requirements.txt

# 2. Install Playwright browsers
playwright install

# 3. Run FastAPI server
uvicorn main:app --reload --port 8000

# 4. Your React app runs on port 3000
# Configure proxy in package.json to point to localhost:8000
```

### Production Considerations
- Use Redis for real-time updates and caching
- Implement proper error handling and retry logic
- Add authentication/authorization
- Use environment variables for configuration
- Deploy with Docker containers
- Set up proper logging and monitoring

## Next Steps

1. **Start with the basic FastAPI structure** - Create main.py with basic endpoints
2. **Implement PlannerAgent first** - Get LangChain working with test generation
3. **Add one ExecutorAgent** - Get Playwright automation working
4. **Connect to your React frontend** - Replace mock API calls with real ones
5. **Gradually add other agents** - RankerAgent, OrchestratorAgent, AnalyzerAgent
6. **Implement artifact collection** - Screenshots, DOM, logs, network
7. **Add validation and cross-agent checks**

Would you like me to help you implement any specific part of this architecture first?