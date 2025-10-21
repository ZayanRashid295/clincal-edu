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
   * Note: This service now works with the new sequential system
   * Reports are managed by the shadowModeStore reportCache
   */
  async checkForDuplicate(request: TestRequest): Promise<DuplicateCheckResult> {
    const { testType, specificTestName, patientId } = request
    
    // In the new system, duplicate prevention is handled by the shadowModeStore
    // This service now returns a simple "no duplicate" result
    // The actual duplicate checking happens in the advanceState orchestrator
    
    console.log(`✅ [DUPLICATE PREVENTION] ${testType} is available for generation (new sequential system)`)
    
    return {
      isDuplicate: false,
      shouldProceed: true
    }
  }

  /**
   * Generate a system note for duplicate tests
   */
  generateDuplicateTestNote(testType: string, existingReport: any): string {
    return `[SYSTEM NOTE: ${testType} report already available in patient records. Previous report generated on ${new Date(existingReport.timestamp).toLocaleDateString()}]`
  }

  /**
   * Find similar reports (placeholder for future implementation)
   */
  private findSimilarReport(patientId: string, testType: string): any | null {
    // This would be implemented if needed in the future
    return null
  }

  /**
   * Check if test types are similar
   */
  private areTestTypesSimilar(type1: string, type2: string): boolean {
    const normalized1 = type1.toLowerCase().replace(/[^a-z]/g, '')
    const normalized2 = type2.toLowerCase().replace(/[^a-z]/g, '')
    
    // Simple similarity check
    return normalized1.includes(normalized2) || normalized2.includes(normalized1)
  }
}

export const duplicateTestPreventionService = DuplicateTestPreventionService.getInstance()