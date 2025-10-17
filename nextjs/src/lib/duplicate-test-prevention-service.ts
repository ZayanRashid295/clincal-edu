import { contextManager } from './context-manager'

export interface TestRequest {
  testType: string
  specificTestName?: string
  patientId: string
}

export interface DuplicateCheckResult {
  isDuplicate: boolean
  existingReport?: any
  systemNote?: string
  shouldProceed: boolean
}

class DuplicateTestPreventionService {
  private static instance: DuplicateTestPreventionService

  static getInstance(): DuplicateTestPreventionService {
    if (!DuplicateTestPreventionService.instance) {
      DuplicateTestPreventionService.instance = new DuplicateTestPreventionService()
    }
    return DuplicateTestPreventionService.instance
  }

  /**
   * Check if a test request is a duplicate
   */
  async checkForDuplicate(request: TestRequest): Promise<DuplicateCheckResult> {
    const { testType, specificTestName, patientId } = request
    
    // Check if we have an existing report of this type
    const existingReport = contextManager.getReportByType(patientId, testType)
    
    if (existingReport) {
      console.log(`🔄 [DUPLICATE PREVENTION] Found existing ${testType} report:`, existingReport.id)
      
      return {
        isDuplicate: true,
        existingReport,
        systemNote: contextManager.generateDuplicateTestNote(testType, existingReport),
        shouldProceed: false
      }
    }

    // Check for similar test types that might be duplicates
    const similarReport = this.findSimilarReport(patientId, testType)
    if (similarReport) {
      console.log(`⚠️ [DUPLICATE PREVENTION] Found similar report:`, similarReport.type)
      
      return {
        isDuplicate: true,
        existingReport: similarReport,
        systemNote: `[SYSTEM NOTE: Similar test (${similarReport.type}) already available. Consider if additional ${testType} is necessary.]`,
        shouldProceed: false
      }
    }

    return {
      isDuplicate: false,
      shouldProceed: true
    }
  }

  /**
   * Find similar reports that might be duplicates
   */
  private findSimilarReport(patientId: string, testType: string): any | null {
    const reports = contextManager.getPatientReports(patientId)
    
    // Define similar test mappings
    const similarTests: { [key: string]: string[] } = {
      'ecg': ['electrocardiogram', 'ekg', 'cardiac monitoring'],
      'ekg': ['electrocardiogram', 'ecg', 'cardiac monitoring'],
      'electrocardiogram': ['ecg', 'ekg', 'cardiac monitoring'],
      'mri': ['magnetic resonance imaging', 'brain mri', 'cardiac mri'],
      'ct': ['computed tomography', 'ct scan', 'cat scan'],
      'xray': ['x-ray', 'radiograph', 'chest x-ray'],
      'ultrasound': ['sonography', 'echo', 'doppler'],
      'blood test': ['cbc', 'complete blood count', 'lab work'],
      'cbc': ['complete blood count', 'blood test', 'lab work'],
      'urinalysis': ['urine test', 'urine analysis'],
      'pulmonary function test': ['pft', 'spirometry', 'lung function']
    }

    const testTypeLower = testType.toLowerCase()
    const similarTypes = similarTests[testTypeLower] || []

    for (const report of reports) {
      const reportTypeLower = report.type.toLowerCase()
      
      // Direct match
      if (reportTypeLower.includes(testTypeLower) || testTypeLower.includes(reportTypeLower)) {
        return report
      }

      // Check for similar types
      for (const similarType of similarTypes) {
        if (reportTypeLower.includes(similarType) || similarType.includes(reportTypeLower)) {
          return report
        }
      }
    }

    return null
  }

  /**
   * Process a test request with duplicate prevention
   */
  async processTestRequest(request: TestRequest): Promise<{
    shouldGenerate: boolean
    systemNote?: string
    existingReport?: any
  }> {
    const duplicateCheck = await this.checkForDuplicate(request)
    
    if (duplicateCheck.isDuplicate) {
      console.log(`🚫 [DUPLICATE PREVENTION] Preventing duplicate ${request.testType} request`)
      
      // Update conversation history with system note
      contextManager.updateConversationHistory(request.patientId, {
        role: 'system',
        content: duplicateCheck.systemNote,
        timestamp: new Date().toISOString()
      })
      
      return {
        shouldGenerate: false,
        systemNote: duplicateCheck.systemNote,
        existingReport: duplicateCheck.existingReport
      }
    }

    return {
      shouldGenerate: true
    }
  }

  /**
   * Get available reports for a patient
   */
  getAvailableReports(patientId: string): any[] {
    return contextManager.getPatientReports(patientId)
  }

  /**
   * Check if a specific test type is available
   */
  isTestAvailable(patientId: string, testType: string): boolean {
    return contextManager.hasReportType(patientId, testType)
  }

  /**
   * Get system note for when a test is already available
   */
  getSystemNoteForAvailableTest(patientId: string, testType: string): string | null {
    const existingReport = contextManager.getReportByType(patientId, testType)
    if (existingReport) {
      return contextManager.generateDuplicateTestNote(testType, existingReport)
    }
    return null
  }

}

export const duplicateTestPreventionService = DuplicateTestPreventionService.getInstance()



