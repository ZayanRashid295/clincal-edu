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
   * Generate a single report
   */
  private async generateSingleReport(request: ReportGenerationRequest): Promise<ReportGenerationResult> {
    try {
      const requestBody = {
        // Complete conversation history
        conversation: request.conversationContext,
        conversation_summary: this.generateConversationSummary(request.conversationContext),
        
        // Enhanced patient information
        patient_info: request.patientInfo,
        
        // Report generation context
        requested_report_type: request.reportType,
        doctor_thought_context: request.doctorThought,
        test_type: request.testType,
        specific_test_name: request.testType, // Add specific test name as subfield
        
        // Additional context for proper synchronization
        case_context: {
          current_symptoms: request.patientInfo?.symptoms || [],
          chief_complaint: request.patientInfo?.chiefComplaint || 'Not specified',
          clinical_impression: this.generateClinicalImpression(request.doctorThought, request.conversationContext),
          differential_diagnosis: this.generateDifferentialDiagnosis(request.conversationContext),
          urgency_level: this.assessUrgencyLevel(request.doctorThought, request.patientInfo)
        },
        
        // Add specific context for different test types
        ...this.getTestSpecificContext(request.testType, request.patientInfo),
        
        // Add patient ID for context management
        patientId: request.patientId
      };
      
      console.log(`📋 [API REQUEST] Sending report generation request:`, {
        testType: request.testType,
        reportType: request.reportType,
        specificTestName: request.testType,
        patientName: request.patientInfo.name,
        hasCaseContext: !!requestBody.case_context,
        urgencyLevel: requestBody.case_context?.urgency_level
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
      
      if (data.success && data.report) {
        return {
          success: true,
          report: {
            ...data.report,
            test_type: request.testType,
            doctor_thought_context: request.doctorThought,
            generated_at: new Date().toISOString()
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
      
      // Current presentation
      chiefComplaint: patientInfo?.chiefComplaint || 'Not specified',
      presentIllness: patientInfo?.presentIllness || 'Not specified',
      symptoms: patientInfo?.symptoms || [],
      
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
   * Get test-specific context for better report generation
   */
  private getTestSpecificContext(testType: string, patientInfo: any): any {
    const context: any = {};

    // Add test-specific instructions
    if (testType.toLowerCase().includes('ct') || testType.toLowerCase().includes('mri') || testType.toLowerCase().includes('x-ray') || testType.toLowerCase().includes('imaging')) {
      context.instructions = 'Generate a detailed radiology report with specific findings, measurements, and clinical correlation.';
    } else if (testType.toLowerCase().includes('blood') || testType.toLowerCase().includes('lab') || testType.toLowerCase().includes('metabolic') || testType.toLowerCase().includes('cbc')) {
      context.instructions = 'Generate a comprehensive laboratory report with reference ranges, abnormal values, and clinical significance.';
    } else if (testType.toLowerCase().includes('ecg') || testType.toLowerCase().includes('ekg') || testType.toLowerCase().includes('cardiac')) {
      context.instructions = 'Generate a detailed cardiology report with rhythm analysis, intervals, and clinical interpretation.';
    } else if (testType.toLowerCase().includes('pulmonary') || testType.toLowerCase().includes('lung')) {
      context.instructions = 'Generate a comprehensive pulmonary function report with spirometry values, lung volumes, and clinical interpretation.';
    } else if (testType.toLowerCase().includes('neuro')) {
      context.instructions = 'Generate a comprehensive neurological examination report with detailed findings and clinical assessment.';
    } else if (testType.toLowerCase().includes('sputum') || testType.toLowerCase().includes('culture')) {
      context.instructions = 'Generate a detailed microbiology report with organism identification, sensitivity testing, and clinical significance.';
    }

    // Add relevant patient history for context
    if (patientInfo?.medicalHistory) {
      context.patient_history = patientInfo.medicalHistory;
    }

    if (patientInfo?.vitals) {
      context.vital_signs = patientInfo.vitals;
    }

    return context;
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

  /**
   * Generate conversation summary for better context
   */
  private generateConversationSummary(conversation: any[]): string {
    if (!conversation || conversation.length === 0) {
      return 'No conversation available';
    }
    
    const summary = conversation.map(msg => {
      if (msg.role === 'doctor') {
        return `Doctor: ${msg.content}`;
      } else if (msg.role === 'patient') {
        return `Patient: ${msg.content}`;
      }
      return `${msg.role}: ${msg.content}`;
    }).join('\n');
    
    return summary;
  }

  /**
   * Generate clinical impression from doctor thought and conversation
   */
  private generateClinicalImpression(doctorThought: string, conversation: any[]): string {
    // Extract key clinical findings from doctor thought
    const keyFindings = [];
    
    if (doctorThought.toLowerCase().includes('chest pain')) {
      keyFindings.push('Chest pain');
    }
    if (doctorThought.toLowerCase().includes('shortness of breath') || doctorThought.toLowerCase().includes('dyspnea')) {
      keyFindings.push('Shortness of breath');
    }
    if (doctorThought.toLowerCase().includes('cardiac') || doctorThought.toLowerCase().includes('heart')) {
      keyFindings.push('Cardiac concerns');
    }
    if (doctorThought.toLowerCase().includes('respiratory') || doctorThought.toLowerCase().includes('lung')) {
      keyFindings.push('Respiratory concerns');
    }
    
    return keyFindings.length > 0 ? keyFindings.join(', ') : 'Clinical assessment in progress';
  }

  /**
   * Generate differential diagnosis from conversation context
   */
  private generateDifferentialDiagnosis(conversation: any[]): string[] {
    const differentials = [];
    
    // Extract potential diagnoses from conversation
    const conversationText = conversation.map(msg => msg.content).join(' ').toLowerCase();
    
    if (conversationText.includes('chest pain') && conversationText.includes('cardiac')) {
      differentials.push('Acute coronary syndrome');
      differentials.push('Myocardial infarction');
    }
    if (conversationText.includes('shortness of breath') || conversationText.includes('dyspnea')) {
      differentials.push('Pulmonary embolism');
      differentials.push('Pneumonia');
    }
    if (conversationText.includes('respiratory') || conversationText.includes('lung')) {
      differentials.push('COPD exacerbation');
      differentials.push('Asthma');
    }
    
    return differentials.length > 0 ? differentials : ['Differential diagnosis pending'];
  }

  /**
   * Assess urgency level based on symptoms and doctor thought
   */
  private assessUrgencyLevel(doctorThought: string, patientInfo: any): string {
    const thought = doctorThought.toLowerCase();
    const symptoms = patientInfo?.symptoms || [];
    const symptomText = symptoms.join(' ').toLowerCase();
    
    // High urgency indicators
    if (thought.includes('urgent') || thought.includes('emergency') || thought.includes('critical') ||
        symptomText.includes('severe') || symptomText.includes('acute') || symptomText.includes('crushing')) {
      return 'HIGH';
    }
    
    // Medium urgency indicators
    if (thought.includes('concern') || thought.includes('rule out') || thought.includes('assess') ||
        symptomText.includes('moderate') || symptomText.includes('persistent')) {
      return 'MEDIUM';
    }
    
    return 'LOW';
  }
}

export const parallelReportGenerationService = new ParallelReportGenerationService();
