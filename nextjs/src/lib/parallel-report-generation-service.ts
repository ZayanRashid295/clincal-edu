"use client";

import { DetectedTest } from './report-detection-service';

export interface ReportGenerationRequest {
  testType: string;
  patientInfo: {
    name: string;
    age: number;
    gender: string;
    medicalHistory?: string;
    vitals?: any;
    chiefComplaint?: string;
    symptoms?: string[];
    disease?: string;
    pastMedicalHistory?: string;
    familyHistory?: string;
    socialHistory?: string;
    medications?: string;
    allergies?: string;
    physicalExam?: string;
  };
  conversationContext: any[];
  doctorThought: string;
  reportType: string;
  patientId?: string;
}

export interface ReportGenerationResult {
  success: boolean;
  report?: any;
  error?: string;
  testType: string;
}

export interface GenerationProgress {
  completed: number;
  total: number;
  currentTest?: string;
}

class ParallelReportGenerationService {
  private apiEndpoint = '/api/learning/generate-report';

  /**
   * Generate multiple reports in parallel
   */
  async generateReports(
    selectedTests: DetectedTest[],
    patientInfo: any,
    conversationContext: any[],
    doctorThought: string,
    patientId?: string,
    onProgress?: (progress: GenerationProgress) => void
  ): Promise<ReportGenerationResult[]> {
    const requests = selectedTests.map(test => this.createReportRequest(
      test,
      patientInfo,
      conversationContext,
      doctorThought,
      patientId
    ));

    const results: ReportGenerationResult[] = [];
    let completed = 0;

    // Process requests in parallel with progress tracking
    const promises = requests.map(async (request, index) => {
      try {
        onProgress?.({
          completed,
          total: requests.length,
          currentTest: request.testType
        });

        const result = await this.generateSingleReport(request);
        
        completed++;
        onProgress?.({
          completed,
          total: requests.length,
          currentTest: request.testType
        });

        return result;
      } catch (error) {
        completed++;
        onProgress?.({
          completed,
          total: requests.length,
          currentTest: request.testType
        });

        return {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          testType: request.testType
        };
      }
    });

    // Wait for all promises to complete
    const allResults = await Promise.allSettled(promises);
    
    return allResults.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        return {
          success: false,
          error: result.reason?.message || 'Generation failed',
          testType: selectedTests[index].type
        };
      }
    });
  }

  /**
   * Generate a single report using the new sequential API format
   */
  private async generateSingleReport(request: ReportGenerationRequest): Promise<ReportGenerationResult> {
    try {
      // Use the new simplified API format with full context
      const requestBody = {
        requestedReports: [request.testType],
        currentCase: {
          chiefComplaint: request.patientInfo.chiefComplaint || 'Not specified',
          symptoms: request.patientInfo.symptoms || [],
          disease: request.patientInfo.disease || 'Unknown'
        },
        patientInfo: {
          name: request.patientInfo.name,
          age: request.patientInfo.age,
          gender: request.patientInfo.gender,
          medicalHistory: request.patientInfo.medicalHistory || 'Not specified',
          pastMedicalHistory: request.patientInfo.pastMedicalHistory || 'Not specified',
          familyHistory: request.patientInfo.familyHistory || 'Not specified',
          socialHistory: request.patientInfo.socialHistory || 'Not specified',
          medications: request.patientInfo.medications || 'Not specified',
          allergies: request.patientInfo.allergies || 'None known',
          vitals: request.patientInfo.vitals || {},
          physicalExam: request.patientInfo.physicalExam || 'Not performed'
        },
        doctorThought: request.doctorThought || 'No clinical notes provided',
        conversationContext: request.conversationContext || []
      };
      
      console.log(`📋 [API REQUEST] Sending report generation request:`, {
        testType: request.testType,
        patientName: request.patientInfo.name,
        requestedReports: requestBody.requestedReports,
        hasDoctorThought: !!request.doctorThought,
        hasConversation: request.conversationContext?.length > 0
      });
      
      const response = await fetch(this.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success && data.reports && data.reports.length > 0) {
        const report = data.reports[0]; // Get the first (and only) report
        return {
          success: true,
          report: {
            type: report.type,
            summary: report.summary,
            fullReport: report.fullReport,
            timestamp: report.timestamp,
            findings: report.findings,
            impression: report.impression,
            recommendations: report.recommendations
          },
          testType: request.testType
        };
      } else {
        throw new Error(data.error || 'Report generation failed');
      }
    } catch (error) {
      console.error(`Error generating ${request.testType} report:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        testType: request.testType
      };
    }
  }

  /**
   * Create a report generation request
   */
  private createReportRequest(
    test: DetectedTest,
    patientInfo: any,
    conversationContext: any[],
    doctorThought: string,
    patientId?: string
  ): ReportGenerationRequest {
    const reportType = this.mapTestTypeToReportType(test.type, test.category);
    
    console.log(`📋 [REPORT MAPPING] Test: "${test.type}" -> Report Type: "${reportType}"`);
    
    // Enhanced patient info with complete patient card data
    const enhancedPatientInfo = {
      // Basic demographics
      name: patientInfo?.name || 'Patient',
      age: patientInfo?.age || 45,
      gender: patientInfo?.gender || 'Unknown',
      
      // Current presentation
      chiefComplaint: patientInfo?.chiefComplaint || 'Not specified',
      symptoms: patientInfo?.symptoms || [],
      disease: patientInfo?.disease || 'Unknown',
      
      // Complete medical history
      medicalHistory: patientInfo?.medicalHistory || 'Not specified',
      pastMedicalHistory: patientInfo?.pastMedicalHistory || 'Not specified',
      familyHistory: patientInfo?.familyHistory || 'Not specified',
      socialHistory: patientInfo?.socialHistory || 'Not specified',
      medications: patientInfo?.medications || 'Not specified',
      allergies: patientInfo?.allergies || 'None known',
      
      // Vital signs and physical exam
      vitals: patientInfo?.vitals || {},
      physicalExam: patientInfo?.physicalExam || 'Not performed',
      
      // Additional context
      occupation: patientInfo?.occupation || 'Not specified',
      insurance: patientInfo?.insurance || 'Not specified',
      emergencyContact: patientInfo?.emergencyContact || 'Not specified'
    };
    
    return {
      testType: test.type,
      patientInfo: enhancedPatientInfo,
      conversationContext,
      doctorThought,
      reportType: reportType,
      patientId: patientId
    };
  }

  /**
   * Map test type to report type for API
   */
  private mapTestTypeToReportType(testType: string, category: string): string {
    // Return the specific test name as the report type instead of broad specialties
    return testType;
  }

  /**
   * Get report type icon
   */
  getReportTypeIcon(reportType: string): string {
    const icons: { [key: string]: string } = {
      'Radiology Report': '🩻',
      'Laboratory Report': '🧪',
      'Cardiology Report': '❤️',
      'Neurology Report': '🧠',
      'Pathology Report': '🔬',
      'Gastroenterology Report': '🫀',
      'Clinical Report': '📋'
    };
    return icons[reportType] || '📋';
  }

  /**
   * Get report type color
   */
  getReportTypeColor(reportType: string): string {
    const colors: { [key: string]: string } = {
      'Radiology Report': 'border-blue-200 bg-blue-50',
      'Laboratory Report': 'border-green-200 bg-green-50',
      'Cardiology Report': 'border-red-200 bg-red-50',
      'Neurology Report': 'border-purple-200 bg-purple-50',
      'Pathology Report': 'border-orange-200 bg-orange-50',
      'Gastroenterology Report': 'border-yellow-200 bg-yellow-50',
      'Clinical Report': 'border-gray-200 bg-gray-50'
    };
    return colors[reportType] || 'border-gray-200 bg-gray-50';
  }
}

export const parallelReportGenerationService = new ParallelReportGenerationService();