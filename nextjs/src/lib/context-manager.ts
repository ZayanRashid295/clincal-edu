import { generateText } from "ai"
import { openai } from "@ai-sdk/openai"

export interface PatientReport {
  id: string
  type: string
  data: string
  summary: string
  timestamp: string
  fullContent?: any
}

export interface PatientContext {
  patientName: string
  patientId: string
  reports: PatientReport[]
  conversationHistory: any[]
  lastUpdated: string
}

export interface ReportSummary {
  summary: string
  keyFindings: string[]
  clinicalSignificance: string
}

// Global context store that persists across API calls
const globalContextStore = new Map<string, PatientContext>()

class ContextManager {
  private static instance: ContextManager

  static getInstance(): ContextManager {
    if (!ContextManager.instance) {
      ContextManager.instance = new ContextManager()
      console.log('🔄 [CONTEXT MANAGER] Creating new singleton instance')
    }
    return ContextManager.instance
  }

  constructor() {
    console.log('🔄 [CONTEXT MANAGER] ContextManager constructor called')
  }

  /**
   * Get or create patient context
   */
  getPatientContext(patientId: string, patientName?: string): PatientContext {
    console.log('🔍 [CONTEXT MANAGER] Getting context for patient:', patientId)
    console.log('🔍 [CONTEXT MANAGER] Global store size:', globalContextStore.size)
    console.log('🔍 [CONTEXT MANAGER] Existing patient IDs in global store:', Array.from(globalContextStore.keys()))
    
    if (!globalContextStore.has(patientId)) {
      console.log('📋 [CONTEXT MANAGER] Creating new context for patient:', patientId)
      const newContext = {
        patientName: patientName || "Unknown Patient",
        patientId,
        reports: [],
        conversationHistory: [],
        lastUpdated: new Date().toISOString()
      }
      globalContextStore.set(patientId, newContext)
    } else {
      const context = globalContextStore.get(patientId)!
      console.log('📋 [CONTEXT MANAGER] Existing context found in global store:', {
        patientName: context.patientName,
        reportsCount: context.reports.length,
        reportTypes: context.reports.map(r => r.type)
      })
    }
    
    const context = globalContextStore.get(patientId)!
    console.log('📋 [CONTEXT MANAGER] Returning context with', context.reports.length, 'reports')
    return context
  }

  /**
   * Add a new report to patient context
   */
  async addReport(
    patientId: string, 
    reportType: string, 
    reportData: any, 
    fullContent?: any
  ): Promise<PatientReport> {
    console.log('📋 [CONTEXT MANAGER] Adding report for patient:', patientId, 'type:', reportType)
    
    const context = this.getPatientContext(patientId)
    console.log('📋 [CONTEXT MANAGER] Current reports count before adding:', context.reports.length)
    
    // Generate summary for the report
    const summary = await this.summarizeReport(reportType, reportData)
    
    const newReport: PatientReport = {
      id: `report-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: reportType,
      data: typeof reportData === 'string' ? reportData : JSON.stringify(reportData),
      summary: summary.summary,
      timestamp: new Date().toISOString(),
      fullContent
    }

    context.reports.push(newReport)
    context.lastUpdated = new Date().toISOString()
    
    // Update the global store
    globalContextStore.set(patientId, context)
    
    console.log('📋 [CONTEXT MANAGER] Report added. New reports count:', context.reports.length)
    console.log('📋 [CONTEXT MANAGER] Report details:', {
      type: newReport.type,
      summary: newReport.summary.substring(0, 100) + '...',
      timestamp: newReport.timestamp
    })
    console.log('📋 [CONTEXT MANAGER] Global store updated. Total contexts:', globalContextStore.size)
    
    // Save to localStorage
    this.saveToLocalStorage(patientId, context)
    
    return newReport
  }

  /**
   * Summarize a medical report for context efficiency
   */
  private async summarizeReport(reportType: string, reportData: any): Promise<ReportSummary> {
    try {
      const reportText = typeof reportData === 'string' ? reportData : JSON.stringify(reportData)
      
      const { text } = await generateText({
        model: openai("gpt-4o-mini"),
        system: `You are a medical AI assistant that creates concise summaries of medical reports for clinical context.

Your task is to summarize medical reports into 1-2 concise paragraphs that capture:
1. Key clinical findings
2. Important measurements/values
3. Clinical significance
4. Any abnormal results

Keep the summary under 200 words and use medical terminology appropriately.`,
        prompt: `Summarize this ${reportType} report:

${reportText}

Provide a concise clinical summary focusing on key findings and their significance.`,
        temperature: 0.3,
        maxTokens: 300
      })

      return {
        summary: text,
        keyFindings: this.extractKeyFindings(text),
        clinicalSignificance: this.extractClinicalSignificance(text)
      }
    } catch (error) {
      console.error("Error summarizing report:", error)
      return {
        summary: `Summary: ${reportType} report generated with clinical findings.`,
        keyFindings: ["Report generated"],
        clinicalSignificance: "Requires clinical interpretation"
      }
    }
  }

  /**
   * Extract key findings from summary
   */
  private extractKeyFindings(summary: string): string[] {
    // Simple extraction - could be enhanced with NLP
    const findings = summary.match(/(?:findings?|shows?|indicates?|reveals?)[^.]*\./gi) || []
    return findings.slice(0, 3) // Limit to top 3 findings
  }

  /**
   * Extract clinical significance from summary
   */
  private extractClinicalSignificance(summary: string): string {
    const significance = summary.match(/(?:significant|important|notable|concerning)[^.]*\./gi)
    return significance?.[0] || "Requires clinical interpretation"
  }

  /**
   * Get context summary for LLM prompts
   */
  getContextSummary(patientId: string): string {
    const context = this.getPatientContext(patientId)
    
    if (context.reports.length === 0) {
      return ""
    }

    const reportSummaries = context.reports.map(report => 
      `🩻 ${report.type}: ${report.summary}`
    ).join('\n')

    return `--- BEGIN PREVIOUSLY GENERATED REPORTS ---
${reportSummaries}
--- END PREVIOUSLY GENERATED REPORTS ---

Use this information as part of your reasoning and decision-making for the next response.
Do not request tests that are already available unless there is a new medical reason.`
  }

  /**
   * Get enhanced context for doctor thoughts with explicit test availability
   */
  getDoctorThoughtContext(patientId: string): string {
    const context = this.getPatientContext(patientId)
    
    if (context.reports.length === 0) {
      return ""
    }

    const availableTests = context.reports.map(report => 
      `✅ ${report.type} - ${report.summary}`
    ).join('\n')

    const testTypes = context.reports.map(report => report.type).join(', ')

    return `EXISTING MEDICAL REPORTS ALREADY AVAILABLE:
${availableTests}

AVAILABLE TEST TYPES: ${testTypes}

CRITICAL: You have access to the above test results. DO NOT request these tests again.
Reference these findings in your clinical reasoning and only suggest NEW tests.`
  }

  /**
   * Check if a test type has already been generated
   */
  hasReportType(patientId: string, testType: string): boolean {
    const context = this.getPatientContext(patientId)
    return context.reports.some(report => 
      report.type.toLowerCase().includes(testType.toLowerCase()) ||
      testType.toLowerCase().includes(report.type.toLowerCase())
    )
  }

  /**
   * Get existing report of a specific type
   */
  getReportByType(patientId: string, testType: string): PatientReport | null {
    const context = this.getPatientContext(patientId)
    return context.reports.find(report => 
      report.type.toLowerCase().includes(testType.toLowerCase()) ||
      testType.toLowerCase().includes(report.type.toLowerCase())
    ) || null
  }

  /**
   * Generate system note for duplicate test requests
   */
  generateDuplicateTestNote(testType: string, existingReport: PatientReport): string {
    return `[SYSTEM NOTE: ${testType} report already available in patient records (${existingReport.timestamp}). Using existing data for further assessment.]`
  }

  /**
   * Update conversation history
   */
  updateConversationHistory(patientId: string, message: any): void {
    const context = this.getPatientContext(patientId)
    context.conversationHistory.push({
      ...message,
      timestamp: new Date().toISOString()
    })
    context.lastUpdated = new Date().toISOString()
    
    // Keep only last 50 messages to prevent memory bloat
    if (context.conversationHistory.length > 50) {
      context.conversationHistory = context.conversationHistory.slice(-50)
    }
    
    this.saveToLocalStorage(patientId, context)
  }

  /**
   * Save context to localStorage (client-side) or in-memory (server-side)
   */
  private saveToLocalStorage(patientId: string, context: PatientContext): void {
    if (typeof window !== "undefined") {
      // Client-side: use localStorage
      try {
        localStorage.setItem(`patientContext_${patientId}`, JSON.stringify(context))
        console.log('💾 [CONTEXT MANAGER] Saved to localStorage for patient:', patientId)
      } catch (error) {
        console.error("Error saving to localStorage:", error)
      }
    } else {
      // Server-side: context is already in memory Map
      console.log('💾 [CONTEXT MANAGER] Context saved in memory for patient:', patientId)
    }
  }

  /**
   * Load context from localStorage (client-side) or in-memory (server-side)
   */
  loadFromLocalStorage(patientId: string): PatientContext | null {
    if (typeof window !== "undefined") {
      // Client-side: load from localStorage
      try {
        const saved = localStorage.getItem(`patientContext_${patientId}`)
        if (saved) {
          const context = JSON.parse(saved)
          this.contexts.set(patientId, context)
          console.log('📂 [CONTEXT MANAGER] Loaded from localStorage for patient:', patientId)
          return context
        }
      } catch (error) {
        console.error("Error loading from localStorage:", error)
      }
    } else {
      // Server-side: context is already in memory Map
      const context = this.contexts.get(patientId)
      if (context) {
        console.log('📂 [CONTEXT MANAGER] Loaded from memory for patient:', patientId)
        return context
      }
    }
    return null
  }

  /**
   * Clear patient context
   */
  clearPatientContext(patientId: string): void {
    globalContextStore.delete(patientId)
    console.log('🗑️ [CONTEXT MANAGER] Cleared context for patient:', patientId)
    console.log('📋 [CONTEXT MANAGER] Remaining contexts in global store:', globalContextStore.size)
    if (typeof window !== "undefined") {
      localStorage.removeItem(`patientContext_${patientId}`)
    }
  }

  /**
   * Get all reports for a patient
   */
  getPatientReports(patientId: string): PatientReport[] {
    console.log('🔍 [CONTEXT MANAGER] Getting reports for patient:', patientId)
    const context = this.getPatientContext(patientId)
    console.log('📋 [CONTEXT MANAGER] Returning', context.reports.length, 'reports for patient:', patientId)
    return context.reports
  }

  /**
   * Get context for differential diagnosis
   */
  getDifferentialDiagnosisContext(patientId: string): string {
    const context = this.getPatientContext(patientId)
    
    if (context.reports.length === 0) {
      return ""
    }

    const reportContext = context.reports.map(report => 
      `- ${report.type}: ${report.summary}`
    ).join('\n')

    return `AVAILABLE MEDICAL REPORTS:
${reportContext}

IMPORTANT: Reference these available reports and interpret them clinically in your reasoning. The report findings should influence the probability and reasoning for each condition.`
  }

  /**
   * Get context for patient responses
   */
  getPatientResponseContext(patientId: string): string {
    const context = this.getPatientContext(patientId)
    
    if (context.reports.length === 0) {
      return ""
    }

    const reportContext = context.reports.map(report => 
      `- ${report.type}: ${report.summary}`
    ).join('\n')

    return `MEDICAL REPORTS AVAILABLE:
${reportContext}

IMPORTANT: As the patient, you are aware of these test results and can reference them naturally in your responses when appropriate.`
  }
}

export const contextManager = ContextManager.getInstance()
