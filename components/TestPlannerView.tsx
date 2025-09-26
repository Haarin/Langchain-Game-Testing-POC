import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { Brain, Target, Zap, BarChart3, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { useState } from 'react';
import { apiService, TestStrategy, TestPlan } from '../api/api';

interface TestPlannerViewProps {
  isPlanning: boolean;
  currentPlan: TestPlan | null;
  onGeneratePlan: (gameUrl: string) => Promise<void>;
  onPlanGenerated: (plan: TestPlan) => void;
}

export function TestPlannerView({ isPlanning, currentPlan, onGeneratePlan, onPlanGenerated }: TestPlannerViewProps) {
  const [gameUrl, setGameUrl] = useState('http://localhost:3000/game');
  const [error, setError] = useState<string | null>(null);

  const handleGeneratePlan = async () => {
    try {
      setError(null);
      await onGeneratePlan(gameUrl);
    } catch (err) {
      setError('Failed to generate test plan. Please check the game URL and try again.');
      console.error('Error generating plan:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Agent Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">Planner Agent</CardTitle>
            <Brain className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">LangChain</div>
            <p className="text-xs text-muted-foreground">
              Generates 20+ test cases
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">Ranker Agent</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">Top 10</div>
            <p className="text-xs text-muted-foreground">
              Selects best candidates
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">Executor Agents</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">Multi</div>
            <p className="text-xs text-muted-foreground">
              Parallel execution
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">Analyzer Agent</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">Validate</div>
            <p className="text-xs text-muted-foreground">
              Cross-agent checks
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Planning Section */}
      <Card>
        <CardHeader>
          <CardTitle>Test Case Generation</CardTitle>
          <CardDescription>
            Uses LangChain PlannerAgent to generate diverse test strategies for the puzzle game
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!currentPlan && (
            <>
              <div className="space-y-4">
                <div className="grid w-full max-w-sm items-center gap-1.5">
                  <label htmlFor="gameUrl" className="text-sm font-medium">
                    Game URL
                  </label>
                  <input
                    type="text"
                    id="gameUrl"
                    value={gameUrl}
                    onChange={(e) => setGameUrl(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                    placeholder="Enter game URL"
                  />
                </div>
                
                <Button 
                  onClick={handleGeneratePlan} 
                  disabled={isPlanning}
                  className="w-full sm:w-auto"
                >
                  {isPlanning ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating Test Plan...
                    </>
                  ) : (
                    'Generate Test Plan'
                  )}
                </Button>
                
                {error && (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                
                <Alert>
                  <AlertDescription>
                    The PlannerAgent will analyze the game mechanics and generate test cases covering different strategies:
                    greedy algorithms, diagonal patterns, sum-based matching, and randomized approaches.
                  </AlertDescription>
                </Alert>
              </div>
            </>
          )}

          {currentPlan && currentPlan.allStrategies && (
            <Tabs defaultValue="all" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="all">All Strategies ({currentPlan.allStrategies.length})</TabsTrigger>
                <TabsTrigger value="selected">Selected ({currentPlan.selectedTests})</TabsTrigger>
                <TabsTrigger value="metrics">Metrics</TabsTrigger>
              </TabsList>
              
              <TabsContent value="all" className="space-y-4">
                <ScrollArea className="h-[400px] rounded-md border p-4">
                  <div className="space-y-4">
                    {currentPlan.allStrategies.map((strategy) => (
                      <Card key={strategy.id} className={strategy.selected ? "border-green-500" : ""}>
                        <CardHeader className="py-3">
                          <div className="flex justify-between items-center">
                            <CardTitle className="text-sm font-medium">
                              {strategy.name}
                              {strategy.selected && (
                                <Badge className="ml-2 bg-green-500">Selected</Badge>
                              )}
                            </CardTitle>
                            <div className="flex items-center space-x-2">
                              <Badge variant="outline">Priority: {strategy.priority}</Badge>
                              <Badge variant="outline">Complexity: {strategy.complexity}</Badge>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="py-2">
                          <p className="text-sm text-muted-foreground">{strategy.description}</p>
                          <p className="text-xs mt-2">Expected steps: {strategy.steps}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </TabsContent>
              
              <TabsContent value="selected" className="space-y-4">
                <ScrollArea className="h-[400px] rounded-md border p-4">
                  <div className="space-y-4">
                    {currentPlan.allStrategies
                      .filter(strategy => strategy.selected)
                      .map((strategy) => (
                        <Card key={strategy.id} className="border-green-500">
                          <CardHeader className="py-3">
                            <div className="flex justify-between items-center">
                              <CardTitle className="text-sm font-medium">
                                {strategy.name}
                                <CheckCircle className="h-4 w-4 text-green-500 ml-2 inline" />
                              </CardTitle>
                              <Badge variant="outline">Priority: {strategy.priority}</Badge>
                            </div>
                          </CardHeader>
                          <CardContent className="py-2">
                            <p className="text-sm text-muted-foreground">{strategy.description}</p>
                          </CardContent>
                        </Card>
                      ))}
                  </div>
                </ScrollArea>
              </TabsContent>
              
              <TabsContent value="metrics" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Strategy Distribution</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm">Greedy Approaches</span>
                          <span className="text-sm font-medium">
                            {currentPlan.allStrategies.filter(s => s.name.toLowerCase().includes('greedy')).length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm">Pattern-based</span>
                          <span className="text-sm font-medium">
                            {currentPlan.allStrategies.filter(s => 
                              s.name.toLowerCase().includes('pattern') || 
                              s.name.toLowerCase().includes('diagonal')).length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm">Randomized</span>
                          <span className="text-sm font-medium">
                            {currentPlan.allStrategies.filter(s => s.name.toLowerCase().includes('random')).length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm">Other</span>
                          <span className="text-sm font-medium">
                            {currentPlan.allStrategies.filter(s => 
                              !s.name.toLowerCase().includes('greedy') && 
                              !s.name.toLowerCase().includes('pattern') && 
                              !s.name.toLowerCase().includes('diagonal') &&
                              !s.name.toLowerCase().includes('random')).length}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Complexity Analysis</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm">High Complexity (8-10)</span>
                          <span className="text-sm font-medium">
                            {currentPlan.allStrategies.filter(s => s.complexity >= 8).length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm">Medium Complexity (5-7)</span>
                          <span className="text-sm font-medium">
                            {currentPlan.allStrategies.filter(s => s.complexity >= 5 && s.complexity < 8).length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm">Low Complexity (1-4)</span>
                          <span className="text-sm font-medium">
                            {currentPlan.allStrategies.filter(s => s.complexity < 5).length}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            </Tabs>
          )}

          <div className="flex justify-center">
            <Button 
              onClick={onGeneratePlan}
              disabled={isPlanning}
              size="lg"
              className="w-full md:w-auto"
            >
              {isPlanning ? 'Generating Test Plan...' : 'Generate Test Plan'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Current Plan Display */}
      {currentPlan && (
        <Card>
          <CardHeader>
            <CardTitle>Generated Test Plan</CardTitle>
            <CardDescription>
              Plan ID: {currentPlan.id}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <div className="text-2xl">{currentPlan.totalTests}</div>
                <p className="text-sm text-muted-foreground">Total Tests Generated</p>
              </div>
              <div>
                <div className="text-2xl">{currentPlan.selectedTests}</div>
                <p className="text-sm text-muted-foreground">Top Tests Selected</p>
              </div>
              <div>
                <div className="text-2xl">{currentPlan.strategies.length}</div>
                <p className="text-sm text-muted-foreground">Unique Strategies</p>
              </div>
              <div>
                <Badge variant="outline" className="capitalize">
                  {currentPlan.status}
                </Badge>
              </div>
            </div>

            <div>
              <h4 className="mb-2">Test Strategies</h4>
              <div className="flex flex-wrap gap-2">
                {currentPlan.strategies.map((strategy, index) => (
                  <Badge key={index} variant="secondary">
                    {strategy.replace(/_/g, ' ')}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="text-sm text-muted-foreground">
              Created: {new Date(currentPlan.createdAt).toLocaleString()}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}