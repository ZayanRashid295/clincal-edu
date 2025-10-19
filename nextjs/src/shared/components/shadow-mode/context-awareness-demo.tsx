"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FileText, Brain, Stethoscope, AlertCircle } from 'lucide-react';
import { contextManager, type PatientContext, type PatientReport } from '@/lib/context-manager';
import { duplicateTestPreventionService } from '@/lib/duplicate-test-prevention-service';

interface ContextAwarenessDemoProps {
  patientId: string;
  patientName: string;
}

export const ContextAwarenessDemo: React.FC<ContextAwarenessDemoProps> = ({
  patientId,
  patientName
}) => {
  const [patientContext, setPatientContext] = useState<PatientContext | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [testRequest, setTestRequest] = useState('');
  const [duplicateCheck, setDuplicateCheck] = useState<any>(null);

  // Load patient context on mount
  useEffect(() => {
    const context = contextManager.getPatientContext(patientId, patientName);
    setPatientContext(context);
  }, [patientId, patientName]);

  // Check for duplicate test
  const handleDuplicateCheck = async (testType: string) => {
    setIsLoading(true);
    try {
      const result = await duplicateTestPreventionService.checkForDuplicate({
        testType,
        patientId,
        specificTestName: testType
      });
      setDuplicateCheck(result);
    } catch (error) {
      console.error('Error checking for duplicates:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Simulate adding a report
  const addSampleReport = async () => {
    const sampleReport = {
      report_type: 'ECG',
      findings: 'Sinus tachycardia (HR 96 bpm), mild ST depression in V4–V6, consistent with early ischemic changes. No pathological Q waves observed.',
      impression: 'Early ischemic changes consistent with possible coronary artery disease',
      recommendations: 'Consider stress testing and cardiology consultation'
    };

    try {
      await contextManager.addReport(
        patientId,
        'Electrocardiogram (ECG)',
        sampleReport,
        sampleReport
      );
      
      // Refresh context
      const updatedContext = contextManager.getPatientContext(patientId, patientName);
      setPatientContext(updatedContext);
    } catch (error) {
      console.error('Error adding report:', error);
    }
  };

  // Get context summary for display
  const getContextSummary = () => {
    if (!patientContext || patientContext.reports.length === 0) {
      return "No reports available yet.";
    }
    return contextManager.getContextSummary(patientId);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5" />
            Global Context Awareness Demo
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Patient Info */}
            <div>
              <h3 className="font-semibold mb-2">Patient Information</h3>
              <p><strong>Name:</strong> {patientName}</p>
              <p><strong>ID:</strong> {patientId}</p>
              <p><strong>Reports:</strong> {patientContext?.reports.length || 0}</p>
            </div>

            {/* Available Reports */}
            <div>
              <h3 className="font-semibold mb-2">Available Reports</h3>
              {patientContext?.reports.length === 0 ? (
                <p className="text-gray-500">No reports generated yet</p>
              ) : (
                <div className="space-y-2">
                  {patientContext?.reports.map((report) => (
                    <div key={report.id} className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-blue-500" />
                      <span className="text-sm">{report.type}</span>
                      <Badge variant="secondary" className="text-xs">
                        {new Date(report.timestamp).toLocaleDateString()}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Context Summary */}
          <div>
            <h3 className="font-semibold mb-2">Context Summary for LLM</h3>
            <ScrollArea className="h-32 border rounded p-3 bg-gray-50 dark:bg-gray-800">
              <pre className="text-sm whitespace-pre-wrap">{getContextSummary()}</pre>
            </ScrollArea>
          </div>

          {/* Duplicate Prevention Demo */}
          <div>
            <h3 className="font-semibold mb-2">Duplicate Test Prevention</h3>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                placeholder="Enter test type (e.g., ECG, MRI)"
                value={testRequest}
                onChange={(e) => setTestRequest(e.target.value)}
                className="flex-1 px-3 py-2 border rounded"
              />
              <Button 
                onClick={() => handleDuplicateCheck(testRequest)}
                disabled={!testRequest || isLoading}
                size="sm"
              >
                {isLoading ? 'Checking...' : 'Check Duplicate'}
              </Button>
            </div>

            {duplicateCheck && (
              <div className={`p-3 rounded border ${
                duplicateCheck.isDuplicate 
                  ? 'bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20' 
                  : 'bg-green-50 border-green-200 dark:bg-green-900/20'
              }`}>
                {duplicateCheck.isDuplicate ? (
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-yellow-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-yellow-800 dark:text-yellow-200">
                        Duplicate Test Detected!
                      </p>
                      <p className="text-sm text-yellow-700 dark:text-yellow-300">
                        {duplicateCheck.systemNote}
                      </p>
                      {duplicateCheck.existingReport && (
                        <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
                          Existing report: {duplicateCheck.existingReport.type} 
                          ({new Date(duplicateCheck.existingReport.timestamp).toLocaleString()})
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <Stethoscope className="w-4 h-4 text-green-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-green-800 dark:text-green-200">
                        Test Available
                      </p>
                      <p className="text-sm text-green-700 dark:text-green-300">
                        No duplicate found. Proceed with test generation.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sample Actions */}
          <div className="flex gap-2">
            <Button onClick={addSampleReport} variant="outline" size="sm">
              Add Sample ECG Report
            </Button>
            <Button 
              onClick={() => {
                const context = contextManager.getPatientContext(patientId, patientName);
                setPatientContext(context);
              }} 
              variant="outline" 
              size="sm"
            >
              Refresh Context
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* How It Works */}
      <Card>
        <CardHeader>
          <CardTitle>How Global Context Awareness Works</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-semibold">1. Report Generation</h4>
              <p>When a medical report is generated, it's automatically added to the patient's context with a summarized version for efficient LLM processing.</p>
            </div>
            
            <div>
              <h4 className="font-semibold">2. Context Injection</h4>
              <p>All subsequent LLM calls (doctor thoughts, patient responses, differential diagnosis) automatically receive the patient's report context.</p>
            </div>
            
            <div>
              <h4 className="font-semibold">3. Duplicate Prevention</h4>
              <p>The system detects when a doctor requests a test that's already been performed and provides a system note instead of regenerating.</p>
            </div>
            
            <div>
              <h4 className="font-semibold">4. Continuous Learning</h4>
              <p>Each conversation builds upon previous reports, creating a continuous clinical reasoning process rather than disconnected steps.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};






