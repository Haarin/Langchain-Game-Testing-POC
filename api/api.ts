import axios from 'axios';

// Base API configuration
const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Types
export interface TestStrategy {
  id: string;
  name: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  complexity: 'high' | 'medium' | 'low';
  steps: string[];
}

export interface TestPlan {
  id: string;
  totalTests: number;
  selectedTests: number;
  strategies: string[];
  allStrategies?: TestStrategy[];
  createdAt: string;
  status: 'draft' | 'executing' | 'completed';
}

export interface TestExecution {
  id: string;
  planId: string;
  strategy: string;
  description?: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  steps: number;
  currentStep?: number;
  startTime?: string;
  endTime?: string;
  artifacts: {
    screenshots?: string[];
    domSnapshots?: string[];
    consoleLog?: string[];
    networkLog?: string[];
    video?: string;
  };
  error?: string;
}

export interface ValidationResult {
  execution_id: string;
  success_rate: number;
  reproducibility: number;
  confidence_score: number;
  anomalies: Array<{
    type: string;
    description: string;
    severity: 'high' | 'medium' | 'low';
  }>;
  triage_notes: Array<{
    message: string;
    severity: 'high' | 'medium' | 'low';
  }>;
}

// API endpoints
export const apiService = {
  // Test Planning
  generateTestPlan: async (gameUrl: string) => {
    try {
      const response = await api.post('/api/plan/generate', { gameUrl });
      return response.data;
    } catch (error) {
      console.error('Error generating test plan:', error);
      throw error;
    }
  },

  getTestPlan: async (planId: string) => {
    try {
      const response = await api.get(`/api/plan/${planId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching test plan:', error);
      throw error;
    }
  },

  // Test Execution
  executeTests: async (planId: string) => {
    try {
      const response = await api.post(`/api/execute/${planId}`);
      return response.data;
    } catch (error) {
      console.error('Error executing tests:', error);
      throw error;
    }
  },

  getExecutionStatus: async (executionId: string) => {
    try {
      const response = await api.get(`/api/execute/status/${executionId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching execution status:', error);
      throw error;
    }
  },

  getAllExecutions: async (planId: string) => {
    try {
      const response = await api.get(`/api/execute/all/${planId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching all executions:', error);
      throw error;
    }
  },

  // Reports and Analysis
  getValidationResults: async (executionId: string) => {
    try {
      const response = await api.get(`/api/analyze/${executionId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching validation results:', error);
      throw error;
    }
  },

  getArtifact: async (artifactPath: string) => {
    try {
      const response = await api.get(`/api/artifacts/${artifactPath}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching artifact:', error);
      throw error;
    }
  },

  exportReport: async (executionId: string) => {
    try {
      const response = await api.get(`/api/report/export/${executionId}`, {
        responseType: 'blob'
      });
      return response.data;
    } catch (error) {
      console.error('Error exporting report:', error);
      throw error;
    }
  }
};

export default apiService;