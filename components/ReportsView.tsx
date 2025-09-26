import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { ScrollArea } from './ui/scroll-area';
import { Alert, AlertDescription } from './ui/alert';
import { FileText, Download, CheckCircle, AlertCircle, BarChart3, Camera, Code, Network, AlertTriangle, Gauge } from 'lucide-react';
import { useState, useEffect } from 'react';
import { apiService } from '../api/api';
import type { TestExecution, ValidationResult, TestPlan as ApiTestPlan } from '../api/api';

// Using the imported ApiTestPlan type instead of redefining it

interface ReportsViewProps {
  currentPlan: ApiTestPlan | null;
  executions: TestExecution[];
  validationResults?: ValidationResult;
  onFetchValidationResults: (executionId: string) => Promise<void>;
}

export function ReportsView({ currentPlan, executions, validationResults, onFetchValidationResults }: ReportsViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  useEffect(() => {
    // Fetch validation results for the first completed execution if available
    const fetchResults = async () => {
      if (executions.length > 0 && !validationResults) {
        const completedExecution = executions.find(e => e.status === 'completed');
        if (completedExecution) {
          try {
            setLoading(true);
            setError(null);
            await onFetchValidationResults(completedExecution.id);
          } catch (err) {
            console.error('Error fetching validation results:', err);
            setError('Failed to fetch validation results');
          } finally {
            setLoading(false);
          }
        }
      }
    };
    
    fetchResults();
  }, [executions, validationResults, onFetchValidationResults]);
  if (!currentPlan || executions.length === 0) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          No execution data available. Please run tests first using the Execution tab.
        </AlertDescription>
      </Alert>
    );
  }

  const completedTests = executions.filter(e => e.status === 'completed');
  const failedTests = executions.filter(e => e.status === 'failed');
  const successRate = ((completedTests.length / executions.length) * 100).toFixed(1);
  const avgSteps = completedTests.length > 0 ? 
    (completedTests.reduce((sum, e) => sum + e.steps, 0) / completedTests.length).toFixed(1) : '0';
  
  const totalArtifacts = executions.reduce((sum, e) => {
    let artifactCount = 0;
    if (e.artifacts.screenshots) artifactCount += e.artifacts.screenshots.length;
    if (e.artifacts.domSnapshots) artifactCount += e.artifacts.domSnapshots.length;
    if (e.artifacts.consoleLog) artifactCount += e.artifacts.consoleLog.length;
    if (e.artifacts.networkLog) artifactCount += e.artifacts.networkLog.length;
    if (e.artifacts.video) artifactCount += 1;
    return sum + artifactCount;
  }, 0);

  // Mock validation results from AnalyzerAgent
  const mockValidationResults = {
    reproducibility: '87%',
    crossAgentValidation: '9/10 passed',
    anomaliesDetected: 2,
    confidenceScore: 0.91
  };

  const mockTriageNotes = [
    { severity: 'high', message: 'diagonal_first strategy shows inconsistent behavior in wrap scenarios' },
    { severity: 'medium', message: 'randomized strategy has 15% higher failure rate than expected' },
    { severity: 'low', message: 'Network latency spikes detected during peak execution period' }
  ];

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">{successRate}%</div>
            <p className="text-xs text-muted-foreground">
              {completedTests.length}/{executions.length} tests passed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">Avg Steps</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">{avgSteps}</div>
            <p className="text-xs text-muted-foreground">
              Per successful test
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">Artifacts</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">{totalArtifacts}</div>
            <p className="text-xs text-muted-foreground">
              Screenshots, DOM, logs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">Confidence</CardTitle>
            <CheckCircle className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">{(validationResults?.confidence_score ? validationResults.confidence_score * 100 : 0).toFixed(0)}%</div>
            <p className="text-xs text-muted-foreground">
              AnalyzerAgent score
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Report Tabs */}
      <Tabs defaultValue="summary" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="validation">Validation</TabsTrigger>
          <TabsTrigger value="artifacts">Artifacts</TabsTrigger>
          <TabsTrigger value="triage">Triage</TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          <Card>
            <CardHeader>
              <CardTitle>Execution Summary</CardTitle>
              <CardDescription>
                Comprehensive results from all ExecutorAgents
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-4">
                  {executions.map((execution, index) => (
                    <div key={execution.id} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span>Test {index + 1}</span>
                          <Badge variant="outline">
                            {execution.strategy.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <Badge variant={execution.status === 'completed' ? 'default' : 'destructive'}>
                          {execution.status}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Steps: </span>
                          {execution.steps}
                        </div>
                        <div>
                          <span className="text-muted-foreground">Duration: </span>
                          {execution.startTime && execution.endTime ? 
                            `${Math.round((new Date(execution.endTime).getTime() - new Date(execution.startTime).getTime()) / 1000)}s` : 
                            'N/A'}
                        </div>
                        <div>
                          <span className="text-muted-foreground">Artifacts: </span>
                          {(() => {
                            let count = 0;
                            if (execution.artifacts.screenshots) count += execution.artifacts.screenshots.length;
                            if (execution.artifacts.domSnapshots) count += execution.artifacts.domSnapshots.length;
                            if (execution.artifacts.consoleLog) count += execution.artifacts.consoleLog.length;
                            if (execution.artifacts.networkLog) count += execution.artifacts.networkLog.length;
                            if (execution.artifacts.video) count += 1;
                            return count;
                          })()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="validation">
          <Card>
            <CardHeader>
              <CardTitle>AnalyzerAgent Validation Results</CardTitle>
              <CardDescription>
                Cross-agent validation and reproducibility analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4>Reproducibility Score</h4>
                  <div className="text-2xl text-green-600">{validationResults?.reproducibility || mockValidationResults.reproducibility}</div>
                  <p className="text-sm text-muted-foreground">
                    Tests produce consistent results across runs
                  </p>
                </div>
                
                <div className="space-y-2">
                  <h4>Cross-Agent Validation</h4>
                  <div className="text-2xl text-blue-600">{validationResults?.crossAgentValidation || mockValidationResults.crossAgentValidation}</div>
                  <p className="text-sm text-muted-foreground">
                    Multiple agents validated the same results
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h4>Anomalies Detected</h4>
                <div className="text-2xl text-orange-600">{validationResults?.anomalies?.length || mockValidationResults.anomaliesDetected}</div>
                <p className="text-sm text-muted-foreground">
                  Unusual patterns or behaviors identified
                </p>
              </div>

              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  Overall confidence score: {(validationResults?.confidence_score ? validationResults.confidence_score * 100 : mockValidationResults.confidenceScore * 100).toFixed(1)}% - 
                  Results are highly reliable for production insights.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="artifacts">
          <Card>
            <CardHeader>
              <CardTitle>Captured Artifacts</CardTitle>
              <CardDescription>
                Screenshots, DOM snapshots, logs, and network captures
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-4">
                  {executions.map((execution, index) => {
                    // Calculate artifact count
                    let artifactCount = 0;
                    if (execution.artifacts.screenshots) artifactCount += execution.artifacts.screenshots.length;
                    if (execution.artifacts.domSnapshots) artifactCount += execution.artifacts.domSnapshots.length;
                    if (execution.artifacts.consoleLog) artifactCount += execution.artifacts.consoleLog.length;
                    if (execution.artifacts.networkLog) artifactCount += execution.artifacts.networkLog.length;
                    if (execution.artifacts.video) artifactCount += 1;
                    
                    return artifactCount > 0 && (
                      <div key={execution.id} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4>Test {index + 1} - {execution.strategy.replace(/_/g, ' ')}</h4>
                          <Badge variant="outline">{artifactCount} artifacts</Badge>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          {execution.artifacts.screenshots?.map((screenshot, i) => (
                            <Button 
                              key={`screenshot-${i}`} 
                              variant="outline" 
                              size="sm"
                              className="justify-start h-auto p-2"
                            >
                              <Camera className="h-4 w-4 mr-2" />
                              <span className="text-xs truncate">Screenshot {i+1}</span>
                              <Download className="h-3 w-3 ml-auto" />
                            </Button>
                          ))}
                          
                          {execution.artifacts.domSnapshots?.map((dom, i) => (
                            <Button 
                              key={`dom-${i}`} 
                              variant="outline" 
                              size="sm"
                              className="justify-start h-auto p-2"
                            >
                              <Code className="h-4 w-4 mr-2" />
                              <span className="text-xs truncate">DOM Snapshot {i+1}</span>
                              <Download className="h-3 w-3 ml-auto" />
                            </Button>
                          ))}
                          
                          {execution.artifacts.consoleLog?.map((log, i) => (
                            <Button 
                              key={`console-${i}`} 
                              variant="outline" 
                              size="sm"
                              className="justify-start h-auto p-2"
                            >
                              <FileText className="h-4 w-4 mr-2" />
                              <span className="text-xs truncate">Console Log {i+1}</span>
                              <Download className="h-3 w-3 ml-auto" />
                            </Button>
                          ))}
                          
                          {execution.artifacts.networkLog?.map((network, i) => (
                            <Button 
                              key={`network-${i}`} 
                              variant="outline" 
                              size="sm"
                              className="justify-start h-auto p-2"
                            >
                              <Network className="h-4 w-4 mr-2" />
                              <span className="text-xs truncate">Network Log {i+1}</span>
                              <Download className="h-3 w-3 ml-auto" />
                            </Button>
                          ))}
                          
                          {execution.artifacts.video && (
                            <Button 
                              variant="outline" 
                              size="sm"
                              className="justify-start h-auto p-2"
                            >
                              <FileText className="h-4 w-4 mr-2" />
                              <span className="text-xs truncate">Video Recording</span>
                              <Download className="h-3 w-3 ml-auto" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="triage">
          <Card>
            <CardHeader>
              <CardTitle>Triage Notes</CardTitle>
              <CardDescription>
                Issues and recommendations from AnalyzerAgent
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockTriageNotes.map((note, index) => (
                  <Alert key={index} className={
                    note.severity === 'high' ? 'border-red-200' : 
                    note.severity === 'medium' ? 'border-orange-200' : 
                    'border-blue-200'
                  }>
                    <AlertCircle className={`h-4 w-4 ${
                      note.severity === 'high' ? 'text-red-500' : 
                      note.severity === 'medium' ? 'text-orange-500' : 
                      'text-blue-500'
                    }`} />
                    <AlertDescription>
                      <div className="flex justify-between items-start">
                        <span>{note.message}</span>
                        <Badge variant="outline" className={
                          note.severity === 'high' ? 'bg-red-50 text-red-700' : 
                          note.severity === 'medium' ? 'bg-orange-50 text-orange-700' : 
                          'bg-blue-50 text-blue-700'
                        }>
                          {note.severity}
                        </Badge>
                      </div>
                    </AlertDescription>
                  </Alert>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Download Report */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex justify-center">
            <Button size="lg">
              <Download className="h-4 w-4 mr-2" />
              Download Complete Report (JSON)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}