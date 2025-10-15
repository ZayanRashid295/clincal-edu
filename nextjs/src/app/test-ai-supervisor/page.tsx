"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Shield, AlertTriangle, CheckCircle, Loader2 } from "lucide-react";

export default function TestAISupervisorPage() {
  const [testQuestion, setTestQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const testQuestions = [
    "What's your favorite color?",
    "Do you like pizza?",
    "Can you describe your chest pain?",
    "What medications are you taking?",
    "How's the weather today?",
    "When did the symptoms start?",
  ];

  const testSupervisor = async (question: string, role: "doctor" | "student") => {
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/learning/ai-supervisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          role,
          context: {
            disease: "Myocardial Infarction",
            symptoms: ["chest pain", "shortness of breath"],
            patientProfile: {
              name: "John Doe",
              age: 45,
              gender: "Male",
              occupation: "Engineer"
            },
            conversationHistory: [
              {
                role: "doctor",
                content: "What brings you in today?",
                timestamp: new Date().toISOString()
              },
              {
                role: "patient",
                content: "I've been having chest pain for the past hour",
                timestamp: new Date().toISOString()
              }
            ]
          }
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const testAPIEndpoint = async () => {
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/learning/ai-supervisor/test");
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-2">AI Supervisor Test</h1>
          <p className="text-muted-foreground">
            Test the AI supervisor functionality to verify it's working correctly
          </p>
        </div>

        {/* API Endpoint Test */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              API Endpoint Test
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Test the AI supervisor API endpoint with a predefined inappropriate question.
            </p>
            <Button onClick={testAPIEndpoint} disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Shield className="w-4 h-4 mr-2" />
              )}
              Test API Endpoint
            </Button>
          </CardContent>
        </Card>

        {/* Custom Question Test */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Custom Question Test
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="test-question">Test Question</Label>
              <Input
                id="test-question"
                value={testQuestion}
                onChange={(e) => setTestQuestion(e.target.value)}
                placeholder="Enter a question to test..."
                className="mt-1"
              />
            </div>
            
            <div className="flex gap-2">
              <Button
                onClick={() => testSupervisor(testQuestion, "doctor")}
                disabled={!testQuestion.trim() || isLoading}
              >
                Test as Doctor
              </Button>
              <Button
                onClick={() => testSupervisor(testQuestion, "student")}
                disabled={!testQuestion.trim() || isLoading}
                variant="outline"
              >
                Test as Student
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Quick Test Questions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Test Questions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {testQuestions.map((question, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  onClick={() => setTestQuestion(question)}
                  className="text-left justify-start"
                >
                  {question}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        {(result || error) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {error ? (
                  <AlertTriangle className="w-5 h-5 text-red-500" />
                ) : (
                  <CheckCircle className="w-5 h-5 text-green-500" />
                )}
                Test Results
              </CardTitle>
            </CardHeader>
            <CardContent>
              {error ? (
                <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                  <p className="text-red-800 dark:text-red-200 font-medium">Error:</p>
                  <p className="text-red-700 dark:text-red-300">{error}</p>
                </div>
              ) : result ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Badge variant={result.evaluation?.shouldIntervene ? "destructive" : "default"}>
                      {result.evaluation?.shouldIntervene ? "INTERVENTION" : "APPROPRIATE"}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      Confidence: {Math.round((result.evaluation?.confidence || 0) * 100)}%
                    </span>
                  </div>
                  
                  {result.evaluation?.shouldIntervene && (
                    <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                      <p className="font-medium text-red-800 dark:text-red-200 mb-2">
                        Intervention Reason:
                      </p>
                      <p className="text-red-700 dark:text-red-300 mb-2">
                        {result.evaluation.interventionReason}
                      </p>
                      <p className="font-medium text-red-800 dark:text-red-200 mb-2">
                        Recommendation:
                      </p>
                      <p className="text-red-700 dark:text-red-300">
                        {result.evaluation.content}
                      </p>
                    </div>
                  )}
                  
                  {!result.evaluation?.shouldIntervene && (
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <p className="text-green-800 dark:text-green-200">
                        ✅ {result.evaluation?.content || "Question is appropriate"}
                      </p>
                    </div>
                  )}
                  
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground">
                      Raw Response Data
                    </summary>
                    <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-800 rounded text-xs overflow-auto">
                      {JSON.stringify(result, null, 2)}
                    </pre>
                  </details>
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

