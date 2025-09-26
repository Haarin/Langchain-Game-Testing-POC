import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { ScrollArea } from './ui/scroll-area';
import { Alert, AlertDescription } from './ui/alert';
import { Play, Clock, CheckCircle, AlertCircle, Download, Camera, Code, Network, FileText, Loader2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { useState, useEffect } from 'react';
import { apiService } from '../api/api';
import type { TestExecution, TestPlan } from '../api/api';

interface TestExecutionViewProps {
  currentPlan: TestPlan | null;
  executions: TestExecution[];
  isExecuting: boolean;
  onExecuteTests: (planId: string) => Promise<void>;
  onExecutionUpdate: (executions: TestExecution[]) => void;
}

export function TestExecutionView({ 
  currentPlan, 
  executions, 
  isExecuting,
  onExecuteTests,
  onExecutionUpdate 
}: TestExecutionViewProps) {
  const [error, setError] = useState<string | null>(null);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
  
  const completedTests = executions.filter(e => e.status === 'completed').length;
  const failedTests = executions.filter(e => e.status === 'failed').length;
  const runningTests = executions.filter(e => e.status === 'running').length;
  const progress = executions.length > 0 ? ((completedTests + failedTests) / executions.length) * 100 : 0;
  
  useEffect(() => {
    // Start polling for execution updates when tests are running
    if (isExecuting && currentPlan) {
      const interval = setInterval(async () => {
        try {
          const updatedExecutions = await apiService.getAllExecutions(currentPlan.id);
          onExecutionUpdate(updatedExecutions);
          
          // Check if all tests are completed or failed
          const allFinished = updatedExecutions.every(
            e => e.status === 'completed' || e.status === 'failed'
          );
          
          if (allFinished) {
            clearInterval(interval);
            setPollingInterval(null);
          }
        } catch (err) {
          console.error('Error polling execution status:', err);
        }
      }, 3000); // Poll every 3 seconds
      
      setPollingInterval(interval);
      
      return () => {
        clearInterval(interval);
        setPollingInterval(null);
      };
    }
  }, [isExecuting, currentPlan]);
  
  const handleExecuteTests = async () => {
    if (!currentPlan) return;
    
    try {
      setError(null);
      await onExecuteTests(currentPlan.id);
    } catch (err) {
      setError('Failed to execute tests. Please try again.');
      console.error('Error executing tests:', err);
    }
  };
  
  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'completed': return 'bg-green-500';
      case 'failed': return 'bg-red-500';
      case 'running': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };
  
  const getStatusIcon = (status: string): React.ReactElement => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-4 w-4" />;
      case 'failed': return <AlertCircle className="h-4 w-4" />;
      case 'running': return <Loader2 className="h-4 w-4 animate-spin" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  if (!currentPlan) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Please generate a test plan first using the Test Planner tab.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Execution Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Test Execution</CardTitle>
          <CardDescription>
            Execute the selected test cases using coordinated multi-agent system
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <div className="text-2xl">{currentPlan.selectedTests}</div>
              <p className="text-sm text-muted-foreground">Tests to Execute</p>
            </div>
            <div>
              <div className="text-2xl text-green-600">{completedTests}</div>
              <p className="text-sm text-muted-foreground">Completed</p>
            </div>
            <div>
              <div className="text-2xl text-red-600">{failedTests}</div>
              <p className="text-sm text-muted-foreground">Failed</p>
            </div>
            <div>
              <div className="text-2xl text-blue-600">{runningTests}</div>
              <p className="text-sm text-muted-foreground">Running</p>
            </div>
          </div>

          {executions.length > 0 && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm">Overall Progress</span>
                <span className="text-sm">{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="w-full" />
            </div>
          )}
          
          {/* Execution Status Dashboard */}
          {executions.length > 0 && (
            <Tabs defaultValue="overview" className="w-full mt-4">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="running">Running ({runningTests})</TabsTrigger>
                <TabsTrigger value="completed">Completed ({completedTests + failedTests})</TabsTrigger>
              </TabsList>
              
              <TabsContent value="overview" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="py-3">
                      <CardTitle className="text-sm">Execution Stats</CardTitle>
                    </CardHeader>
                    <CardContent className="py-2">
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm">Average Steps (completed)</span>
                          <span className="text-sm font-medium">
                            {completedTests > 0 
                              ? (executions
                                  .filter(e => e.status === 'completed')
                                  .reduce((sum, e) => sum + e.steps, 0) / completedTests).toFixed(1)
                              : 'N/A'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm">Total Artifacts Collected</span>
                          <span className="text-sm font-medium">
                            {executions.reduce((sum, e) => {
                              const artifactCount = 
                                (e.artifacts.screenshots?.length || 0) + 
                                (e.artifacts.domSnapshots?.length || 0) + 
                                (e.artifacts.consoleLog?.length || 0) + 
                                (e.artifacts.networkLog?.length || 0) + 
                                (e.artifacts.video ? 1 : 0);
                              return sum + artifactCount;
                            }, 0)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm">Execution Time</span>
                          <span className="text-sm font-medium">
                            {(() => {
                              const completedExecs = executions.filter(e => e.status === 'completed' && e.startTime && e.endTime);
                              if (completedExecs.length === 0) return 'N/A';
                              
                              const totalMs = completedExecs.reduce((sum, e) => {
                                const start = new Date(e.startTime!).getTime();
                                const end = new Date(e.endTime!).getTime();
                                return sum + (end - start);
                              }, 0);
                              
                              const avgMs = totalMs / completedExecs.length;
                              return `${(avgMs / 1000).toFixed(1)}s avg`;
                            })()}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="py-3">
                      <CardTitle className="text-sm">Artifact Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent className="py-2">
                      <div className="space-y-2">
                        <div className="flex items-center">
                          <Camera className="h-4 w-4 mr-2" />
                          <span className="text-sm">Screenshots</span>
                          <span className="text-sm font-medium ml-auto">
                            {executions.reduce((sum, e) => sum + (e.artifacts.screenshots?.length || 0), 0)}
                          </span>
                        </div>
                        <div className="flex items-center">
                          <Code className="h-4 w-4 mr-2" />
                          <span className="text-sm">DOM Snapshots</span>
                          <span className="text-sm font-medium ml-auto">
                            {executions.reduce((sum, e) => sum + (e.artifacts.domSnapshots?.length || 0), 0)}
                          </span>
                        </div>
                        <div className="flex items-center">
                          <FileText className="h-4 w-4 mr-2" />
                          <span className="text-sm">Console Logs</span>
                          <span className="text-sm font-medium ml-auto">
                            {executions.reduce((sum, e) => sum + (e.artifacts.consoleLog?.length || 0), 0)}
                          </span>
                        </div>
                        <div className="flex items-center">
                          <Network className="h-4 w-4 mr-2" />
                          <span className="text-sm">Network Logs</span>
                          <span className="text-sm font-medium ml-auto">
                            {executions.reduce((sum, e) => sum + (e.artifacts.networkLog?.length || 0), 0)}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
              
              <TabsContent value="running" className="space-y-4 mt-4">
                <ScrollArea className="h-[400px] rounded-md border p-4">
                  <div className="space-y-4">
                    {executions
                      .filter(e => e.status === 'running')
                      .map((execution) => (
                        <Card key={execution.id}>
                          <CardHeader className="py-3">
                            <div className="flex justify-between items-center">
                              <CardTitle className="text-sm font-medium">
                                {execution.strategy}
                                <Badge className="ml-2 bg-blue-500">Running</Badge>
                              </CardTitle>
                              <Clock className="h-4 w-4 text-blue-500" />
                            </div>
                          </CardHeader>
                          <CardContent className="py-2">
                            {execution.description && (
                              <p className="text-sm text-muted-foreground mb-2">{execution.description}</p>
                            )}
                            <div className="space-y-2">
                              <div className="flex justify-between items-center">
                                <span className="text-sm">Step Progress</span>
                                <span className="text-sm">{execution.currentStep || 0}/{execution.steps}</span>
                              </div>
                              <Progress 
                                value={execution.steps > 0 ? ((execution.currentStep || 0) / execution.steps) * 100 : 0} 
                                className="w-full" 
                              />
                              {execution.startTime && (
                                <p className="text-xs text-muted-foreground">
                                  Started: {new Date(execution.startTime).toLocaleTimeString()}
                                </p>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    {runningTests === 0 && (
                      <div className="flex flex-col items-center justify-center h-40">
                        <AlertCircle className="h-8 w-8 text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">No tests currently running</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
              
              <TabsContent value="completed" className="space-y-4 mt-4">
                <ScrollArea className="h-[400px] rounded-md border p-4">
                  <div className="space-y-4">
                    {executions
                      .filter(e => e.status === 'completed' || e.status === 'failed')
                      .map((execution) => (
                        <Card key={execution.id} className={execution.status === 'completed' ? "border-green-500" : "border-red-500"}>
                          <CardHeader className="py-3">
                            <div className="flex justify-between items-center">
                              <CardTitle className="text-sm font-medium">
                                {execution.strategy}
                                <Badge 
                                  className={`ml-2 ${execution.status === 'completed' ? "bg-green-500" : "bg-red-500"}`}
                                >
                                  {execution.status === 'completed' ? 'Completed' : 'Failed'}
                                </Badge>
                              </CardTitle>
                              {execution.status === 'completed' ? (
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-red-500" />
                              )}
                            </div>
                          </CardHeader>
                          <CardContent className="py-2">
                            {execution.description && (
                              <p className="text-sm text-muted-foreground mb-2">{execution.description}</p>
                            )}
                            
                            <div className="grid grid-cols-2 gap-2 mb-2">
                              <div>
                                <p className="text-xs text-muted-foreground">Steps</p>
                                <p className="text-sm">{execution.steps}</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Duration</p>
                                <p className="text-sm">
                                  {execution.startTime && execution.endTime ? (
                                    `${((new Date(execution.endTime).getTime() - new Date(execution.startTime).getTime()) / 1000).toFixed(1)}s`
                                  ) : 'N/A'}
                                </p>
                              </div>
                            </div>
                            
                            {execution.error && (
                              <Alert className="bg-red-50 text-red-800 mb-2">
                                <AlertDescription className="text-xs">
                                  {execution.error}
                                </AlertDescription>
                              </Alert>
                            )}
                            
                            <div className="flex flex-wrap gap-2 mt-2">
                              {execution.artifacts.screenshots && execution.artifacts.screenshots.length > 0 && (
                                <Badge variant="outline" className="flex items-center">
                                  <Camera className="h-3 w-3 mr-1" />
                                  {execution.artifacts.screenshots.length}
                                </Badge>
                              )}
                              {execution.artifacts.domSnapshots && execution.artifacts.domSnapshots.length > 0 && (
                                <Badge variant="outline" className="flex items-center">
                                  <Code className="h-3 w-3 mr-1" />
                                  {execution.artifacts.domSnapshots.length}
                                </Badge>
                              )}
                              {execution.artifacts.consoleLog && execution.artifacts.consoleLog.length > 0 && (
                                <Badge variant="outline" className="flex items-center">
                                  <FileText className="h-3 w-3 mr-1" />
                                  {execution.artifacts.consoleLog.length}
                                </Badge>
                              )}
                              {execution.artifacts.networkLog && execution.artifacts.networkLog.length > 0 && (
                                <Badge variant="outline" className="flex items-center">
                                  <Network className="h-3 w-3 mr-1" />
                                  {execution.artifacts.networkLog.length}
                                </Badge>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    {completedTests + failedTests === 0 && (
                      <div className="flex flex-col items-center justify-center h-40">
                        <AlertCircle className="h-8 w-8 text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">No completed tests yet</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          )}

          <div className="flex justify-center">
            <Button 
              onClick={handleExecuteTests}
              disabled={isExecuting || currentPlan.status === 'completed'}
              size="lg"
              className="w-full md:w-auto"
            >
              {isExecuting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Executing Tests...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Execute Tests
                </>
              )}
            </Button>
          </div>
          
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Live Execution Status */}
      {executions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Live Execution Status</CardTitle>
            <CardDescription>
              Real-time updates from ExecutorAgents and OrchestratorAgent
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-96">
              <div className="space-y-3">
                {executions.map((execution, index) => (
                  <div key={execution.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${getStatusColor(execution.status)}`} />
                        <span className="text-sm">Test {index + 1}</span>
                        <Badge variant="outline" className="text-xs">
                          {execution.strategy.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1">
                        {getStatusIcon(execution.status)}
                        <span className="text-sm capitalize">{execution.status}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-muted-foreground">
                      <div>
                        <span>Steps: </span>
                        <span className="text-foreground">{execution.steps}</span>
                      </div>
                      <div>
                        <span>Artifacts: </span>
                        <span className="text-foreground">
                          {(execution.artifacts.screenshots?.length || 0) + 
                           (execution.artifacts.domSnapshots?.length || 0) + 
                           (execution.artifacts.consoleLog?.length || 0) + 
                           (execution.artifacts.networkLog?.length || 0) + 
                           (execution.artifacts.video ? 1 : 0)}
                        </span>
                      </div>
                      {execution.startTime && (
                        <div>
                          <span>Started: </span>
                          <span className="text-foreground">
                            {new Date(execution.startTime).toLocaleTimeString()}
                          </span>
                        </div>
                      )}
                      {execution.endTime && (
                        <div>
                          <span>Ended: </span>
                          <span className="text-foreground">
                            {new Date(execution.endTime).toLocaleTimeString()}
                          </span>
                        </div>
                      )}
                    </div>

                    {((execution.artifacts.screenshots?.length || 0) + 
                      (execution.artifacts.domSnapshots?.length || 0) + 
                      (execution.artifacts.consoleLog?.length || 0) + 
                      (execution.artifacts.networkLog?.length || 0) + 
                      (execution.artifacts.video ? 1 : 0)) > 0 && (
                      <div className="mt-2 pt-2 border-t">
                        <div className="flex flex-wrap gap-1">
                          {execution.artifacts.screenshots?.map((artifact, artifactIndex) => (
                            <Badge key={`screenshot-${artifactIndex}`} variant="outline" className="text-xs">
                              <Camera className="h-3 w-3 mr-1" />
                              Screenshot {artifactIndex + 1}
                            </Badge>
                          ))}
                          {execution.artifacts.domSnapshots?.map((artifact, artifactIndex) => (
                            <Badge key={`dom-${artifactIndex}`} variant="outline" className="text-xs">
                              <Code className="h-3 w-3 mr-1" />
                              DOM Snapshot {artifactIndex + 1}
                            </Badge>
                          ))}
                          {execution.artifacts.consoleLog?.map((artifact, artifactIndex) => (
                            <Badge key={`console-${artifactIndex}`} variant="outline" className="text-xs">
                              <FileText className="h-3 w-3 mr-1" />
                              Console Log {artifactIndex + 1}
                            </Badge>
                          ))}
                          {execution.artifacts.networkLog?.map((artifact, artifactIndex) => (
                            <Badge key={`network-${artifactIndex}`} variant="outline" className="text-xs">
                              <Network className="h-3 w-3 mr-1" />
                              Network Log {artifactIndex + 1}
                            </Badge>
                          ))}
                          {execution.artifacts.video && (
                            <Badge variant="outline" className="text-xs">
                              <Download className="h-3 w-3 mr-1" />
                              Video Recording
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Agent Coordination Info */}
      {isExecuting && (
        <Alert>
          <Clock className="h-4 w-4" />
          <AlertDescription>
            OrchestratorAgent is coordinating multiple ExecutorAgents. Each agent captures screenshots, 
            DOM snapshots, console logs, and network traffic for comprehensive analysis.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}