export interface TerminationDecision {
  shouldTerminate: boolean
  diagnosticClarity: 'insufficient' | 'sufficient' | 'complete'
  reasoning: string
  confidence: number
}

interface ConversationTerminationContext {
  caseId: string
  disease: string
  symptoms: string[]
  patientProfile: any
  conversationHistory: any[]
  nurseReport?: any
}

class ConversationTerminationService {
  async shouldTerminateConversation(context: ConversationTerminationContext): Promise<TerminationDecision> {
    try {
      // Call the server-side API route instead of directly calling OpenAI
      const response = await fetch('/api/learning/check-termination', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(context)
      })

      if (!response.ok) {
        throw new Error(`Termination check API failed: ${response.status}`)
      }

      const data = await response.json()
      
      // Return the decision from the API
      const decision: TerminationDecision = {
        shouldTerminate: Boolean(data.shouldTerminate),
        diagnosticClarity: data.diagnosticClarity || 'insufficient',
        reasoning: data.reasoning || 'Analysis in progress',
        confidence: Math.max(0, Math.min(1, parseFloat(data.confidence) || 0.5))
      }
      
      console.log('✅ [TERMINATION SERVICE] Decision from API:', decision)
      return decision
      
    } catch (error) {
      console.error('❌ [TERMINATION SERVICE] Error calling termination API:', error)
      
      // Conservative fallback - don't terminate on error
      const doctorQuestions = context.conversationHistory.filter((msg: any) => msg.role === 'doctor').length
      const shouldTerminate = doctorQuestions >= 8 // Conservative threshold
      
      return {
        shouldTerminate: false, // Be conservative on error
        diagnosticClarity: 'insufficient',
        reasoning: 'Error checking termination criteria - continuing conversation to be safe',
        confidence: 0.3
      }
    }
  }
}

export const conversationTerminationService = new ConversationTerminationService()