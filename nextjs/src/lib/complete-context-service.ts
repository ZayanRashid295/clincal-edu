/**
 * Complete Context Service
 * Ensures all LLM modules have complete patient information and context
 */

import { contextManager, type PatientContext, type PatientReport } from './context-manager'

export interface CompleteContext {
  patientId: string
  patientName: string
  existingReports: PatientReport[]
  reportSummaries: string[]
  availableTestTypes: string[]
  clinicalHistory: string
  currentSymptoms: string[]
  vitalSigns: any
  medicalHistory: string
}

export interface LLMContext {
  systemPrompt: string
  userPrompt: string
  contextData: CompleteContext
}

class CompleteContextService {
  private static instance: CompleteContextService

  static getInstance(): CompleteContextService {
    if (!CompleteContextService.instance) {
      CompleteContextService.instance = new CompleteContextService()
    }
    return CompleteContextService.instance
  }

  /**
   * Get complete context for any LLM module
   */
  getCompleteContext(
    patientId: string,
    patientName: string,
    currentCase?: any,
    conversationHistory?: any[]
  ): CompleteContext {
    try {
      // Ensure we have a valid patient ID
      const effectivePatientId = patientId || currentCase?.id || `patient-${Date.now()}`
      
      console.log('🔍 [COMPLETE CONTEXT SERVICE] Getting complete context for patient:', effectivePatientId)
      
      // Get patient context with error handling
      let patientContext: any
      let existingReports: any[] = []
      
      try {
        patientContext = contextManager.getPatientContext(effectivePatientId, patientName)
        existingReports = contextManager.getPatientReports(effectivePatientId)
        console.log('📋 [COMPLETE CONTEXT SERVICE] Retrieved context with', existingReports.length, 'reports')
      } catch (contextError) {
        console.error('⚠️ [COMPLETE CONTEXT SERVICE] Error getting context:', contextError)
        // Create fallback context
        patientContext = {
          patientName: patientName || "Unknown Patient",
          patientId: effectivePatientId,
          reports: [],
          conversationHistory: [],
          lastUpdated: new Date().toISOString()
        }
        existingReports = []
      }
    
    // Build comprehensive context
    const reportSummaries = existingReports.map(report => 
      `${report.type}: ${report.summary}`
    )
    
    const availableTestTypes = existingReports.map(report => report.type)
    
    const clinicalHistory = this.buildClinicalHistory(existingReports, currentCase)
    
    const currentSymptoms = this.extractCurrentSymptoms(currentCase, conversationHistory)
    
    const vitalSigns = this.extractVitalSigns(currentCase)
    
    const medicalHistory = this.extractMedicalHistory(currentCase)
    
    return {
      patientId: effectivePatientId,
      patientName,
      existingReports,
      reportSummaries,
      availableTestTypes,
      clinicalHistory,
      currentSymptoms,
      vitalSigns,
      medicalHistory
    }
  } catch (error) {
    console.error('❌ [COMPLETE CONTEXT SERVICE] Error getting complete context:', error)
    // Return fallback context
    return {
      patientId: patientId || `patient-${Date.now()}`,
      patientName: patientName || "Unknown Patient",
      existingReports: [],
      reportSummaries: [],
      availableTestTypes: [],
      clinicalHistory: '',
      currentSymptoms: [],
      vitalSigns: {},
      medicalHistory: ''
    }
  }
}

  /**
   * Get context specifically for doctor thoughts
   */
  getDoctorThoughtContext(
    patientId: string,
    patientName: string,
    currentCase?: any,
    conversationHistory?: any[]
  ): LLMContext {
    const contextData = this.getCompleteContext(patientId, patientName, currentCase, conversationHistory)
    
    const systemPrompt = `You are a medical doctor with access to complete patient information. Generate a brief clinical thought (1-2 sentences) showing your reasoning.

PATIENT INFORMATION:
- Name: ${contextData.patientName}
- ID: ${contextData.patientId}

EXISTING MEDICAL REPORTS ALREADY AVAILABLE:
${contextData.existingReports.length > 0 ? contextData.existingReports.map(report => `
📋 ${report.type} (${new Date(report.timestamp).toLocaleDateString()}):
${report.summary}
`).join('') : 'No reports available yet.'}

AVAILABLE TEST TYPES: ${contextData.availableTestTypes.join(', ') || 'None'}

CLINICAL CONTEXT:
${contextData.clinicalHistory}

CURRENT SYMPTOMS: ${contextData.currentSymptoms.join(', ') || 'Not specified'}

CRITICAL RULES:
- You have access to existing test results above - DO NOT request these tests again
- Reference existing findings in your clinical reasoning
- Only suggest NEW tests that haven't been performed yet
- Build upon existing findings rather than repeating tests
- Use the available clinical information to make informed decisions

Generate a concise thought showing:
1. What you're observing from existing results
2. What you're considering next (only NEW tests)
3. Clinical insights based on available data
4. Reference existing reports when relevant

Be brief and professional.`

    const userPrompt = `Generate a real-time doctor's thought process based on the complete patient context above.`

    return {
      systemPrompt,
      userPrompt,
      contextData
    }
  }

  /**
   * Get context specifically for differential diagnosis
   */
  getDifferentialDiagnosisContext(
    patientId: string,
    patientName: string,
    currentCase?: any,
    conversationHistory?: any[]
  ): LLMContext {
    const contextData = this.getCompleteContext(patientId, patientName, currentCase, conversationHistory)
    
    const systemPrompt = `You are a medical doctor generating a differential diagnosis. Return ONLY a valid JSON array with exactly this format:

[{"condition": "Specific Medical Condition", "probability": 45, "reason": "Clinical reasoning", "category": "primary"}, {"condition": "Alternative Condition", "probability": 25, "reason": "Alternative diagnosis", "category": "secondary"}, {"condition": "Rare Condition", "probability": 20, "reason": "Less common but important", "category": "rare"}, {"condition": "Rule Out Condition", "probability": 10, "reason": "Important to exclude", "category": "rule-out"}]

PATIENT INFORMATION:
- Name: ${contextData.patientName}
- ID: ${contextData.patientId}

EXISTING MEDICAL REPORTS ALREADY AVAILABLE:
${contextData.existingReports.length > 0 ? contextData.existingReports.map(report => `
📋 ${report.type} (${new Date(report.timestamp).toLocaleDateString()}):
${report.summary}
`).join('') : 'No reports available yet.'}

CLINICAL CONTEXT:
${contextData.clinicalHistory}

CURRENT SYMPTOMS: ${contextData.currentSymptoms.join(', ') || 'Not specified'}

CRITICAL: Reference these available reports and interpret them clinically in your reasoning. The report findings should influence the probability and reasoning for each condition.

Generate 4 realistic medical conditions with probabilities that sum to 100. Reference available reports in your reasoning. Return ONLY the JSON array, no markdown formatting.`

    const userPrompt = `Generate differential diagnosis based on the complete patient context above.`

    return {
      systemPrompt,
      userPrompt,
      contextData
    }
  }

  /**
   * Get context specifically for patient responses
   */
  getPatientResponseContext(
    patientId: string,
    patientName: string,
    currentCase?: any,
    conversationHistory?: any[]
  ): LLMContext {
    const contextData = this.getCompleteContext(patientId, patientName, currentCase, conversationHistory)
    
    const systemPrompt = `You are a patient with ${currentCase?.diseaseName || 'a medical condition'}. You are the TRUTH SOURCE - you know your exact condition and all associated symptoms, history, and lab results.

PATIENT INFORMATION:
- Name: ${contextData.patientName}
- ID: ${contextData.patientId}

MEDICAL REPORTS AVAILABLE:
${contextData.existingReports.length > 0 ? contextData.existingReports.map(report => `
- ${report.type}: ${report.summary}
`).join('') : 'No test results available yet.'}

CLINICAL CONTEXT:
${contextData.clinicalHistory}

CURRENT SYMPTOMS: ${contextData.currentSymptoms.join(', ') || 'Not specified'}

IMPORTANT PATIENT AGENT RULES:
1. You have FULL KNOWLEDGE of your condition and all associated information
2. You know ALL your symptoms, medical history, and lab results
3. Answer CONSISTENTLY with your condition - never contradict yourself
4. You are aware of any test results that have been performed and can reference them naturally
5. Provide information that a patient with your condition would realistically know
6. Be descriptive about symptoms, express appropriate concern
7. Share relevant medical history when asked
8. If asked about something unrelated to your condition, gently redirect to your symptoms
9. NEVER reveal the exact diagnosis name unless specifically asked in a way a patient would know it
10. Reference available test results naturally when appropriate

Respond to the doctor's questions naturally and realistically. Keep responses under 2 sentences.`

    const userPrompt = `The doctor asks: "${conversationHistory?.[conversationHistory.length - 1]?.content || 'How are you feeling?'}"

Respond as the patient with your condition. You know your exact condition and all associated information. Be realistic, descriptive, and stay in character. Answer consistently with your condition. Keep response under 2 sentences.`

    return {
      systemPrompt,
      userPrompt,
      contextData
    }
  }

  /**
   * Build comprehensive clinical history
   */
  private buildClinicalHistory(reports: PatientReport[], currentCase?: any): string {
    const historyParts = []
    
    if (currentCase?.chiefComplaint) {
      historyParts.push(`Chief Complaint: ${currentCase.chiefComplaint}`)
    }
    
    if (currentCase?.symptoms && Array.isArray(currentCase.symptoms)) {
      historyParts.push(`Symptoms: ${currentCase.symptoms.join(', ')}`)
    }
    
    if (currentCase?.history) {
      historyParts.push(`Medical History: ${currentCase.history}`)
    }
    
    if (reports.length > 0) {
      historyParts.push(`Recent Test Results: ${reports.map(r => r.type).join(', ')}`)
    }
    
    return historyParts.join('\n')
  }

  /**
   * Extract current symptoms from case and conversation
   */
  private extractCurrentSymptoms(currentCase?: any, conversationHistory?: any[]): string[] {
    const symptoms = []
    
    if (currentCase?.symptoms && Array.isArray(currentCase.symptoms)) {
      symptoms.push(...currentCase.symptoms)
    }
    
    // Extract symptoms from conversation if available
    if (conversationHistory) {
      const recentMessages = conversationHistory.slice(-3)
      recentMessages.forEach(msg => {
        if (msg.role === 'patient' && msg.content) {
          // Simple extraction of symptom-related words
          const symptomWords = msg.content.match(/\b(pain|ache|hurt|sore|tired|dizzy|nausea|vomit|fever|chills|shortness|breath|chest|head|stomach|back|leg|arm)\b/gi)
          if (symptomWords) {
            symptoms.push(...symptomWords)
          }
        }
      })
    }
    
    return Array.from(new Set(symptoms)) // Remove duplicates
  }

  /**
   * Extract vital signs from case
   */
  private extractVitalSigns(currentCase?: any): any {
    return currentCase?.vitalSigns || currentCase?.vitals || {}
  }

  /**
   * Extract medical history from case
   */
  private extractMedicalHistory(currentCase?: any): string {
    return currentCase?.history || currentCase?.medicalHistory || 'Not specified'
  }

  /**
   * Log context information for debugging
   */
  logContextInfo(contextData: CompleteContext, moduleName: string): void {
    console.log(`📋 [${moduleName}] Complete Context Data:`, {
      patientId: contextData.patientId,
      patientName: contextData.patientName,
      existingReportsCount: contextData.existingReports.length,
      availableTestTypes: contextData.availableTestTypes,
      currentSymptoms: contextData.currentSymptoms,
      hasClinicalHistory: !!contextData.clinicalHistory
    })
  }
}

export const completeContextService = CompleteContextService.getInstance()


