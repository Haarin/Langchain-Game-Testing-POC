import { useState, useEffect } from 'react';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Badge } from './components/ui/badge';
import { Progress } from './components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { ScrollArea } from './components/ui/scroll-area';
import { Separator } from './components/ui/separator';
import { Alert, AlertDescription } from './components/ui/alert';
import { Play, FileText, Clock, CheckCircle, AlertCircle, BarChart3 } from 'lucide-react';
import { TestPlannerView } from './components/TestPlannerView';
import { TestExecutionView } from './components/TestExecutionView';
import { ReportsView } from './components/ReportsView';
import { apiService, TestExecution, TestPlan, ValidationResult } from './api/api';

export default function App() {
  const [currentPlan, setCurrentPlan] = useState<TestPlan | null>(null);
  const [executions, setExecutions] = useState<TestExecution[]>([]);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeTab, setActiveTab] = useState('planner');
  const [validationResults, setValidationResults] = useState<ValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Mock data for demo
  const mockStrategies = [
    'greedy_pair_first',
    'greedy_highest_index', 
    'diagonal_first',
    'sum10_prefer_same',
    'randomized',
    'wrap_aware'
  ];

  // Fetch validation results when execution is complete
  useEffect(() => {
    const fetchValidationResults = async () => {
      if (currentPlan?.status === 'completed' && executions.length > 0) {
        try {
          // Find the first completed execution
          const completedExecution = executions.find(e => e.status === 'completed');
          if (completedExecution) {
            setError(null);
            const results = await apiService.getValidationResults(completedExecution.id);
            setValidationResults(results);
          }
        } catch (err) {
          console.error('Error fetching validation results:', err);
          setError('Failed to fetch validation results');
        }
      }
    };

    fetchValidationResults();
  }, [currentPlan?.status, executions]);

  const generateTestPlan = async (gameUrl: string = 'https://play.ezygamers.com/') => {
    setIsPlanning(true);
    setError(null);
    try {
      // Use API service instead of direct fetch
      const plan = await apiService.generateTestPlan(gameUrl);
      setCurrentPlan(plan);
      setActiveTab('execution');
    } catch (error) {
      console.error('Planning failed:', error);
      setError('Failed to generate test plan');
      // Fallback to mock for demo purposes
      const newPlan: TestPlan = {
        id: `plan_${Date.now()}`,
        totalTests: 24,
        selectedTests: 10,
        strategies: mockStrategies,
        createdAt: new Date().toISOString(),
        status: 'draft'
      };
      setCurrentPlan(newPlan);
      setActiveTab('execution');
    } finally {
      setIsPlanning(false);
    }
  };

  const executeTests = async () => {
    if (!currentPlan) return;
    
    setIsExecuting(true);
    setError(null);
    setCurrentPlan({ ...currentPlan, status: 'executing' });
    
    try {
      // Use API service instead of direct fetch
      const { execution_id } = await apiService.executeTests(currentPlan.id);
      
      // Poll for real-time updates from ExecutorAgents
      const pollExecution = async () => {
        try {
          const tests = await apiService.getExecutionTests(execution_id);
          setExecutions(tests);
          
          // Check if execution is complete
          const allComplete = tests.every((t: TestExecution) => 
            t.status === 'completed' || t.status === 'failed'
          );
          
          if (allComplete) {
            setIsExecuting(false);
            setCurrentPlan(prev => prev ? { ...prev, status: 'completed' } : null);
            setActiveTab('reports');
          } else {
            // Continue polling
            setTimeout(pollExecution, 2000);
          }
        } catch (error) {
          console.error('Polling error:', error);
          setError('Error while polling for test execution updates');
        }
      };
      
      // Start polling
      setTimeout(pollExecution, 1000);
      
    } catch (error) {
      console.error('Execution failed:', error);
      setError('Failed to execute tests');
      setIsExecuting(false);
      
      // Fallback to mock execution for demo
      const mockExecutions: TestExecution[] = mockStrategies.slice(0, 10).map((strategy, index) => ({
        id: `exec_${index}`,
        planId: currentPlan.id,
        status: 'pending',
        strategy,
        steps: 0,
        artifacts: {
          screenshots: [],
          domSnapshots: [],
          consoleLog: [],
          networkLog: []
        }
      }));
      
      setExecutions(mockExecutions);

      // Simulate progressive execution
      for (let i = 0; i < mockExecutions.length; i++) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        setExecutions(prev => prev.map((exec, idx) => 
          idx === i ? {
            ...exec,
            status: 'running',
            startTime: new Date().toISOString()
          } : exec
        ));

        await new Promise(resolve => setTimeout(resolve, 2000));
        
        setExecutions(prev => prev.map((exec, idx) => 
          idx === i ? {
            ...exec,
            status: Math.random() > 0.1 ? 'completed' : 'failed',
            endTime: new Date().toISOString(),
            steps: Math.floor(Math.random() * 15) + 5,
            artifacts: {
              screenshots: [`screenshot_${i}.png`],
              domSnapshots: [`dom_${i}.json`],
              networkLog: [`network_${i}.har`]
            }
          } : exec
        ));
      }
      
      setIsExecuting(false);
      setCurrentPlan(prev => prev ? { ...prev, status: 'completed' } : null);
      setActiveTab('reports');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-500';
      case 'running': return 'bg-blue-500';
      case 'failed': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-4 w-4" />;
      case 'running': return <Clock className="h-4 w-4 animate-spin" />;
      case 'failed': return <AlertCircle className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="mb-2">Multi-Agent Game Tester</h1>
          <p className="text-muted-foreground">
            Automated testing system for https://play.ezygamers.com/ puzzle game
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="planner" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Test Planner
            </TabsTrigger>
            <TabsTrigger value="execution" className="flex items-center gap-2">
              <Play className="h-4 w-4" />
              Execution
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Reports
            </TabsTrigger>
          </TabsList>

          <TabsContent value="planner">
            <TestPlannerView 
              isPlanning={isPlanning}
              currentPlan={currentPlan}
              onGeneratePlan={generateTestPlan}
              onPlanGenerated={(plan) => {
                setCurrentPlan(plan);
                setActiveTab('execution');
              }}
            />
          </TabsContent>

          <TabsContent value="execution">
            <TestExecutionView
              currentPlan={currentPlan}
              executions={executions}
              isExecuting={isExecuting}
              onExecuteTests={executeTests}
              onExecutionUpdate={(updatedExecutions) => {
                setExecutions(updatedExecutions);
              }}
            />
          </TabsContent>

          <TabsContent value="reports">
            <ReportsView 
              currentPlan={currentPlan}
              executions={executions}
              validationResults={validationResults}
              onFetchValidationResults={async (executionId) => {
                try {
                  const results = await apiService.getValidationResults(executionId);
                  setValidationResults(results);
                  return results;
                } catch (err) {
                  console.error('Error fetching validation results:', err);
                  setError('Failed to fetch validation results');
                  return null;
                }
              }}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}