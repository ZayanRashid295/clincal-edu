import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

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
  private checkAPIKey(): void {
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey
  }

  async shouldTerminateConversation(context: ConversationTerminationContext): Promise<TerminationDecision> {
    this.checkAPIKey()
    
    try {
      const { caseId, disease, symptoms, patientProfile, conversationHistory, nurseReport } = context
      
      const conversationContext = conversationHistory
        .map((msg: any) => `${msg.role}: ${msg.content}`)
        .join('\n')
      
      const nurseContext = nurseReport 
        ? `Nurse Report: ${nurseReport}`
        : 'No nurse report available'
      
      const { text } = await generateText({
        model: openai("gpt-4o-mini"),
        maxTokens: 300,
        system: `You are an expert medical educator evaluating when a clinical conversation has gathered sufficient information for diagnosis.

Patient Information:
- Age: ${patientProfile.age}
- Gender: ${patientProfile.gender}
- Chief Complaint: ${symptoms.join(', ')}
- Known Disease: ${disease}

${nurseContext}

Conversation History:
${conversationContext}

Evaluate whether the conversation has gathered sufficient clinical information to make a diagnosis. Consider:

1. **Key Clinical Information Gathered:**
   - Patient's chief complaint and symptoms
   - Medical history and risk factors
   - Physical examination findings (if mentioned)
   - Patient's responses to clinical questions

2. **Diagnostic Clarity Assessment:**
   - **Insufficient**: Missing critical information (symptoms, history, risk factors)
   - **Sufficient**: Have enough information to make a reasonable diagnosis
   - **Complete**: Comprehensive information gathered, ready for final diagnosis

3. **Termination Criteria:**
   - At least 5 questions must be asked by the doctor before considering termination
   - Key symptoms and history have been explored
   - Patient has provided relevant clinical information
   - Doctor has asked appropriate diagnostic questions

IMPORTANT: Return ONLY valid JSON without any markdown formatting, code blocks, or additional text.

Format your response as JSON:
{
  "shouldTerminate": true/false,
  "diagnosticClarity": "insufficient/sufficient/complete",
  "reasoning": "Brief explanation of why conversation should/shouldn't terminate",
  "confidence": 0.0-1.0
}

Guidelines:
- NEVER terminate before 5 doctor questions have been asked
- Count doctor messages to ensure minimum of 5 questions
- Terminate only if you have sufficient information AND at least 5 questions asked
- Consider the complexity of the case
- Base decision on actual conversation content, not just length`,
        prompt: `Based on the conversation so far, determine if sufficient clinical information has been gathered to make a diagnosis for ${disease}. The conversation has ${conversationHistory.length} exchanges. Doctor questions asked: ${conversationHistory.filter((msg: any) => msg.role === 'doctor').length}.`
      })

      const parsedResponse = JSON.parse(text)
      
      const doctorQuestions = conversationHistory.filter((msg: any) => msg.role === 'doctor').length
      console.log(`Doctor questions asked: ${doctorQuestions}`)
      
      if (doctorQuestions < 5) {
        console.log(`Not enough questions asked (${doctorQuestions}/5). Continuing conversation.`)
        return {
          shouldTerminate: false,
          diagnosticClarity: 'insufficient',
          reasoning: `Need at least 5 questions asked. Currently at ${doctorQuestions}/5.`,
          confidence: 1.0
        }
      }
      
      const decision: TerminationDecision = {
        shouldTerminate: Boolean(parsedResponse.shouldTerminate),
        diagnosticClarity: parsedResponse.diagnosticClarity || 'insufficient',
        reasoning: parsedResponse.reasoning || 'Analysis in progress',
        confidence: Math.max(0, Math.min(1, parseFloat(parsedResponse.confidence) || 0.5))
      }
      
      console.log('Conversation termination decision:', decision)
      return decision
      
    } catch (error) {
      console.error('Error evaluating conversation termination:', error)
      
      const doctorQuestions = context.conversationHistory.filter((msg: any) => msg.role === 'doctor').length
      const shouldTerminate = doctorQuestions >= 5 
      
      return {
        shouldTerminate,
        diagnosticClarity: shouldTerminate ? 'sufficient' : 'insufficient',
        reasoning: shouldTerminate 
          ? `Sufficient clinical information gathered through ${doctorQuestions} doctor questions`
          : `Need at least 5 doctor questions. Currently at ${doctorQuestions}/5`,
        confidence: shouldTerminate ? 0.8 : 0.3
      }
    }
  }
}

export const conversationTerminationService = new ConversationTerminationService()