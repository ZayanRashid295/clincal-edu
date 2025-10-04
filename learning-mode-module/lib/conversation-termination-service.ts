import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'
import type { LearningConversationMessage } from './learning-service'

export interface ConversationTerminationContext {
  caseId: string
  disease: string
  symptoms: string[]
  patientProfile: {
    name: string
    age: number
    gender: string
    occupation: string
  }
  conversationHistory: LearningConversationMessage[]
  nurseReport?: {
    vitalSigns?: any
    observations?: string[]
    notes?: string
  }
}

export interface TerminationDecision {
  shouldTerminate: boolean
  confidence: number
  reason: string
  diagnosticClarity: 'insufficient' | 'partial' | 'sufficient' | 'complete'
  missingInformation?: string[]
}

class ConversationTerminationService {
  private checkAPIKey(): void {
    const apiKey = "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey
  }

  async shouldTerminateConversation(context: ConversationTerminationContext): Promise<TerminationDecision> {
    this.checkAPIKey()

    const { disease, symptoms, patientProfile, conversationHistory, nurseReport } = context

    // Hard minimum: Never terminate before 10 conversations
    if (conversationHistory.length < 10) {
      return {
        shouldTerminate: false,
        confidence: 0.1,
        reason: `Insufficient conversations (${conversationHistory.length}/10). Need more clinical information.`,
        diagnosticClarity: 'insufficient',
        missingInformation: ['Additional clinical details needed']
      }
    }

    // Only check for critical red flags if we have enough conversations
    if (conversationHistory.length >= 5) {
      const redFlagDecision = this.checkForRedFlags(conversationHistory, disease)
      if (redFlagDecision.shouldTerminate) {
        return redFlagDecision
      }
    }

    try {
      // Build conversation context
      const conversationContext = conversationHistory
        .map((msg) => `${msg.role}: ${msg.content}`)
        .join('\n')

      // Build nurse report context
      const nurseContext = nurseReport ? `
Nurse Report:
- Vital Signs: ${nurseReport.vitalSigns ? JSON.stringify(nurseReport.vitalSigns) : 'Not available'}
- Observations: ${nurseReport.observations?.join(', ') || 'Not available'}
- Notes: ${nurseReport.notes || 'Not available'}
` : ''

      const { text } = await generateText({
        model: openai("gpt-4o-mini"),
        maxTokens: 200,
        system: `You are an expert medical diagnostician evaluating whether sufficient clinical information has been gathered to establish a working differential diagnosis.

Patient Information:
- Age: ${patientProfile.age}
- Gender: ${patientProfile.gender}
- Occupation: ${patientProfile.occupation}
- Chief Complaint: ${symptoms.join(', ')}
- Known Disease: ${disease}

${nurseContext}

Conversation History:
${conversationContext}

Evaluate if the conversation has gathered sufficient clinical information for differential diagnosis. Only terminate if comprehensive clinical information has been gathered.

TERMINATE ONLY if ALL of these are present:
1. COMPREHENSIVE HISTORY: chief complaint, onset, duration, progression, associated symptoms
2. SYSTEM REVIEW: relevant systems have been thoroughly reviewed
3. RISK FACTORS: age, occupation, lifestyle, family history, medications assessed
4. DIAGNOSTIC CLARITY: enough information to form a working differential diagnosis
5. MINIMUM CONVERSATIONS: at least 10 meaningful clinical exchanges

For the disease ${disease}, determine if enough information has been gathered to reasonably establish a differential diagnosis.

BE CONSERVATIVE: Only stop questioning when you have comprehensive clinical information. Allow thorough history-taking and system review.

IMPORTANT: Return ONLY valid JSON without any markdown formatting, code blocks, or additional text.

Format your response as JSON:
{
  "shouldTerminate": true/false,
  "confidence": 0.85,
  "reason": "Brief explanation of decision",
  "diagnosticClarity": "sufficient",
  "missingInformation": ["specific missing details if any"]
}

Diagnostic clarity levels:
- "insufficient": Not enough information for any diagnosis
- "partial": Some information but key details missing
- "sufficient": Enough information for working differential diagnosis
- "complete": Comprehensive information for definitive diagnosis`,
        prompt: `Based on the conversation so far, should the doctor-patient dialogue be terminated? Has sufficient clinical information been gathered to establish a working differential diagnosis for a patient with ${disease}?`
      })

      try {
        // Extract JSON from markdown code blocks if present
        let jsonText = text.trim()
        
        // Remove markdown code blocks
        if (jsonText.includes('```json')) {
          const jsonMatch = jsonText.match(/```json\s*([\s\S]*?)\s*```/)
          if (jsonMatch) {
            jsonText = jsonMatch[1].trim()
          }
        } else if (jsonText.includes('```')) {
          const jsonMatch = jsonText.match(/```\s*([\s\S]*?)\s*```/)
          if (jsonMatch) {
            jsonText = jsonMatch[1].trim()
          }
        }
        
        // Find JSON object in the text if it's embedded
        const jsonMatch = jsonText.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          jsonText = jsonMatch[0]
        }
        
        const parsed = JSON.parse(jsonText)
        
        return {
          shouldTerminate: parsed.shouldTerminate || false,
          confidence: Math.max(0, Math.min(1, parsed.confidence || 0.5)),
          reason: parsed.reason || 'Insufficient information gathered',
          diagnosticClarity: parsed.diagnosticClarity || 'insufficient',
          missingInformation: parsed.missingInformation || []
        }
      } catch (parseError) {
        console.error('Error parsing termination decision JSON:', parseError)
        console.error('Raw text received:', text)
      }

      // Fallback decision
      return this.getDefaultDecision(conversationHistory.length)
    } catch (error) {
      console.error("Error evaluating conversation termination:", error)
      return this.getDefaultDecision(conversationHistory.length)
    }
  }

  private getDefaultDecision(conversationLength: number): TerminationDecision {
    // Ensure minimum 10 conversations before termination
    const shouldTerminate = conversationLength >= 10
    
    return {
      shouldTerminate,
      confidence: shouldTerminate ? 0.9 : 0.3,
      reason: shouldTerminate 
        ? 'Sufficient clinical information gathered through conversation'
        : 'More clinical information needed for differential diagnosis',
      diagnosticClarity: shouldTerminate ? 'sufficient' : 'partial',
      missingInformation: shouldTerminate ? [] : ['Additional clinical details needed']
    }
  }

  private checkForRedFlags(conversationHistory: LearningConversationMessage[], disease: string): TerminationDecision {
    // Red flag symptoms with user-friendly descriptions
    const redFlagPatterns = [
      // Neurological red flags
      { pattern: /\b(?:sudden|acute)\s+(?:weakness|paralysis|numbness)\b/i, description: "Sudden weakness or paralysis" },
      { pattern: /\b(?:confusion|disorientation|altered mental status)\b/i, description: "Confusion or altered mental status" },
      { pattern: /\b(?:slurred speech|difficulty speaking|aphasia)\b/i, description: "Speech difficulties" },
      { pattern: /\b(?:severe headache|thunderclap headache)\b/i, description: "Severe headache" },
      { pattern: /\b(?:vision changes|blurred vision|double vision|vision loss)\b/i, description: "Vision changes or loss" },
      
      // Cardiovascular red flags
      { pattern: /\b(?:chest pain|chest pressure|angina)\b/i, description: "Chest pain or pressure" },
      { pattern: /\b(?:shortness of breath|difficulty breathing|dyspnea)\b/i, description: "Difficulty breathing" },
      { pattern: /\b(?:palpitations|irregular heartbeat)\b/i, description: "Heart palpitations" },
      
      // Other critical symptoms
      { pattern: /\b(?:severe pain|intense pain|unbearable pain)\b/i, description: "Severe pain" },
      { pattern: /\b(?:fever with rash|high fever)\b/i, description: "High fever with rash" },
      { pattern: /\b(?:blood in urine|blood in stool|hemoptysis)\b/i, description: "Blood in urine, stool, or sputum" },
      { pattern: /\b(?:severe nausea|vomiting blood)\b/i, description: "Severe nausea or vomiting blood" }
    ]

    // Check if any red flags are mentioned in the conversation
    const conversationText = conversationHistory
      .map(msg => msg.content)
      .join(' ')
      .toLowerCase()

    // Only terminate immediately for truly critical red flags
    const criticalRedFlags = redFlagPatterns.slice(0, 5) // First 5 are most critical
    
    for (const redFlag of criticalRedFlags) {
      if (redFlag.pattern.test(conversationText)) {
        return {
          shouldTerminate: true,
          confidence: 0.95,
          reason: `Critical red flag symptoms detected: ${redFlag.description}. Immediate diagnostic assessment required.`,
          diagnosticClarity: 'sufficient',
          missingInformation: []
        }
      }
    }
    
    // For other red flags, require more conversation context
    for (const redFlag of redFlagPatterns.slice(5)) {
      if (redFlag.pattern.test(conversationText) && conversationHistory.length >= 5) {
        return {
          shouldTerminate: true,
          confidence: 0.9,
          reason: `Red flag symptoms detected: ${redFlag.description}. Sufficient information for differential diagnosis.`,
          diagnosticClarity: 'sufficient',
          missingInformation: []
        }
      }
    }

    // Check for key diagnostic features specific to the disease
    const diseaseSpecificPatterns = this.getDiseaseSpecificPatterns(disease)
    for (const diseasePattern of diseaseSpecificPatterns) {
      if (diseasePattern.pattern.test(conversationText) && conversationHistory.length >= 6) {
        return {
          shouldTerminate: true,
          confidence: 0.9,
          reason: `Key diagnostic features detected: ${diseasePattern.description}. Sufficient information for differential diagnosis.`,
          diagnosticClarity: 'sufficient',
          missingInformation: []
        }
      }
    }

    // Check if sufficient basic information is gathered
    const basicInfoPatterns = [
      { pattern: /\b(?:chief complaint|main symptom|primary concern)\b/i, description: "Chief complaint" },
      { pattern: /\b(?:when did it start|how long|duration)\b/i, description: "Symptom duration" },
      { pattern: /\b(?:family history|medical history)\b/i, description: "Medical/family history" },
      { pattern: /\b(?:medications|current medications)\b/i, description: "Current medications" }
    ]

    const detectedBasicInfo = basicInfoPatterns.filter(info => info.pattern.test(conversationText))
    
    if (detectedBasicInfo.length >= 3 && conversationHistory.length >= 8) {
      const detectedInfo = detectedBasicInfo.map(info => info.description).join(', ')
      return {
        shouldTerminate: true,
        confidence: 0.85,
        reason: `Sufficient basic clinical information gathered: ${detectedInfo}. Ready for differential diagnosis.`,
        diagnosticClarity: 'sufficient',
        missingInformation: []
      }
    }

    return {
      shouldTerminate: false,
      confidence: 0.3,
      reason: 'Insufficient clinical information for differential diagnosis',
      diagnosticClarity: 'partial',
      missingInformation: ['Additional clinical details needed']
    }
  }

  private getDiseaseSpecificPatterns(disease: string): Array<{pattern: RegExp, description: string}> {
    const diseasePatterns: { [key: string]: Array<{pattern: RegExp, description: string}> } = {
      'stroke': [
        { pattern: /\b(?:facial droop|arm weakness|speech difficulty)\b/i, description: "Facial droop, arm weakness, or speech difficulty" },
        { pattern: /\b(?:sudden onset|acute onset)\b/i, description: "Sudden or acute onset of symptoms" }
      ],
      'myocardial infarction': [
        { pattern: /\b(?:chest pain|chest pressure|crushing chest pain)\b/i, description: "Chest pain or pressure" },
        { pattern: /\b(?:radiating pain|pain in arm|pain in jaw)\b/i, description: "Radiating pain to arm or jaw" }
      ],
      'diabetes': [
        { pattern: /\b(?:excessive thirst|frequent urination|weight loss)\b/i, description: "Excessive thirst, frequent urination, or weight loss" },
        { pattern: /\b(?:blurred vision|diabetic symptoms)\b/i, description: "Blurred vision or diabetic symptoms" }
      ],
      'pneumonia': [
        { pattern: /\b(?:cough with sputum|chest pain with breathing)\b/i, description: "Cough with sputum or chest pain with breathing" },
        { pattern: /\b(?:fever with cough|productive cough)\b/i, description: "Fever with cough or productive cough" }
      ],
      'appendicitis': [
        { pattern: /\b(?:right lower quadrant pain|abdominal pain)\b/i, description: "Right lower quadrant or abdominal pain" },
        { pattern: /\b(?:nausea with pain|vomiting with pain)\b/i, description: "Nausea or vomiting with pain" }
      ]
    }

    return diseasePatterns[disease.toLowerCase()] || []
  }
}

export const conversationTerminationService = new ConversationTerminationService()
