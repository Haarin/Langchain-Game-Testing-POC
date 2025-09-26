# Multi-Agent Game Tester

An advanced automated testing system for web puzzle games using a multi-agent architecture with FastAPI backend and React frontend. This system leverages AI-powered agents to generate, execute, and analyze test cases for web-based games.

## Project Description

The Multi-Agent Game Tester is designed to automate the testing of web-based puzzle games through a coordinated system of AI agents. Each agent specializes in a specific aspect of the testing process, from planning test strategies to executing browser automation and analyzing results. The system provides a comprehensive frontend interface for monitoring test execution and reviewing detailed reports with artifacts.

## Architecture

- **Frontend**: React + TypeScript + Tailwind CSS + Shadcn UI
- **Backend**: Python FastAPI with multi-agent system
- **Agents**:
  - **PlannerAgent**: Generates test strategies using LangChain
  - **RankerAgent**: Prioritizes and selects optimal test cases
  - **OrchestratorAgent**: Coordinates test execution across multiple agents
  - **ExecutorAgents**: Perform browser automation using Playwright
  - **AnalyzerAgent**: Validates test results and generates comprehensive reports
- **Browser Automation**: Playwright for headless browser testing
- **Target Game**: https://play.ezygamers.com/

## System Flow

1. **Planning Phase**:
   - User inputs the game URL
   - PlannerAgent generates 20+ diverse test strategies
   - RankerAgent evaluates and selects top 10 strategies based on coverage and priority

2. **Execution Phase**:
   - OrchestratorAgent initializes the test execution plan
   - Multiple ExecutorAgents run tests in parallel using Playwright
   - Real-time status updates are sent to the frontend
   - Artifacts (screenshots, DOM snapshots, console logs, network traffic) are captured

3. **Validation Phase**:
   - AnalyzerAgent performs cross-agent validation of test results
   - Comprehensive reports are generated with detailed metrics
   - Validation results highlight issues and provide triage notes

4. **Reporting**:
   - Interactive reports display test results with artifacts
   - Users can download artifacts and export reports
   - Failed tests include detailed error information and suggestions

## Setup and Installation

### Prerequisites
- Node.js (v14+) and npm
- Python 3.9+
- Chrome/Chromium browser

### Backend Setup
```bash
# Navigate to project directory
cd "Multi-Agent Game Tester/src"

# Quick setup (recommended)
python setup.py

# OR Manual setup
pip install -r requirements.txt
playwright install chromium
```

### Frontend Setup
```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### Running the Application
1. Start the Python backend:
   ```bash
   python main.py
   ```
   The backend will run on http://localhost:8000

2. In a separate terminal, start the frontend:
   ```bash
   npm run dev
   ```
   The frontend will run on http://localhost:3000

3. Open your browser and navigate to http://localhost:3000

## Implemented Features

✅ **Core Features**:
- Complete React frontend with intuitive UI for test planning, execution, and reporting
- FastAPI backend with multi-agent architecture
- Test plan generation with diverse strategies
- Real-time test execution with status updates
- Artifact collection (screenshots, DOM snapshots, console logs, network traffic)
- Comprehensive validation and reporting system
- API service integration between frontend and backend

✅ **Frontend Components**:
- TestPlannerView: Interface for generating and managing test plans
- TestExecutionView: Real-time monitoring of test execution with status indicators
- ReportsView: Detailed test results with validation metrics and artifact viewing

✅ **Backend Services**:
- Planning service with AI-powered test strategy generation
- Execution service with browser automation
- Artifact collection and storage system
- Validation and reporting service

## API Endpoints

### Planning
- `POST /api/planning/generate` - Generate a new test plan
  - Request: `{ gameUrl: string }`
  - Response: `TestPlan` object

- `GET /api/planning/{plan_id}` - Get test plan details
  - Response: `TestPlan` object with strategies

### Execution
- `POST /api/execution/start/{plan_id}` - Start test execution
  - Response: Initial `TestExecution` array

- `GET /api/execution/{execution_id}/tests` - Get execution status
  - Response: Updated `TestExecution` array with current status

- `GET /api/execution/all` - Get all test executions
  - Response: Array of `TestExecution` objects

### Reporting
- `GET /api/validation/{execution_id}/results` - Get validation results
  - Response: `ValidationResult` object with metrics

- `GET /api/artifacts/{execution_id}/{test_id}/{artifact_type}` - Get specific artifact
  - Response: Artifact file (image, HTML, log, etc.)

- `GET /api/reports/export/{execution_id}` - Export comprehensive report
  - Response: Report file

## Development

The system is designed with a modular architecture that allows for incremental development:

- The frontend includes fallback mock data for development without a backend
- Components are designed for reusability and maintainability
- The API service layer abstracts backend communication
- Error handling is implemented throughout the application

### Future Enhancements
- OpenAI API integration for advanced LangChain features
- Database persistence for long-term storage of test results
- Advanced OrchestratorAgent for optimized parallel execution
- Enhanced AnalyzerAgent with ML-based validation
- Support for additional game types and testing scenarios

## Troubleshooting

- If you encounter connection issues, ensure both backend and frontend are running in seperate terminals
- For browser automation issues, verify Playwright is properly installed
- Check console logs for detailed error messages
- Ensure all dependencies are installed with `npm install` and `pip install -r requirements.txt`