import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'
import type { LearningConversationMessage } from './learning-service'

export interface DifferentialDiagnosisItem {
  condition: string
  probability: number
  reason: string
  category: 'primary' | 'secondary' | 'rare' | 'rule-out'
}

export interface DifferentialDiagnosisContext {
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

class DifferentialDiagnosisService {
  private checkAPIKey(): void {
    const apiKey = "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey
  }

  async generateDifferentialDiagnosis(context: DifferentialDiagnosisContext): Promise<DifferentialDiagnosisItem[]> {
    this.checkAPIKey()

    const { disease, symptoms, patientProfile, conversationHistory, nurseReport } = context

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
        maxTokens: 300,
        system: `You are an expert medical diagnostician analyzing a patient case in real-time. Based on the conversation history, patient information, and nurse report, generate a differential diagnosis with updated probabilities.

Patient Information:
- Age: ${patientProfile.age}
- Gender: ${patientProfile.gender}
- Occupation: ${patientProfile.occupation}
- Chief Complaint: ${symptoms.join(', ')}
- Known Disease: ${disease}

${nurseContext}

Conversation History:
${conversationContext}

Generate 4 differential diagnoses with updated probabilities based on the conversation so far. The probabilities should reflect how the conversation has influenced the diagnostic thinking.

IMPORTANT: Return ONLY valid JSON without any markdown formatting, code blocks, or additional text. Your response must be parseable JSON.

Format your response as JSON:
{
  "diagnoses": [
    {
      "condition": "Primary Diagnosis Name",
      "probability": 45,
      "reason": "Brief explanation based on conversation",
      "category": "primary"
    },
    {
      "condition": "Secondary Consideration Name", 
      "probability": 30,
      "reason": "Brief explanation based on conversation",
      "category": "secondary"
    },
    {
      "condition": "Rare Condition Name",
      "probability": 15,
      "reason": "Brief explanation based on conversation", 
      "category": "rare"
    },
    {
      "condition": "Rule Out Condition Name",
      "probability": 10,
      "reason": "Brief explanation based on conversation",
      "category": "rule-out"
    }
  ]
}

Important:
- Probabilities must add up to 100%
- Base conditions on the actual disease: ${disease}
- Update probabilities based on conversation progression
- Make conditions medically accurate and realistic
- Keep reasons concise but informative`,
        prompt: `Based on the conversation so far, update the differential diagnosis probabilities. The patient has ${disease}. Consider what information has been revealed in the conversation and how it affects the likelihood of different conditions.`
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
        if (parsed.diagnoses && Array.isArray(parsed.diagnoses)) {
          return parsed.diagnoses.map((d: any) => ({
            condition: d.condition || 'Unknown Condition',
            probability: Math.max(0, Math.min(100, d.probability || 0)),
            reason: d.reason || 'Requires further evaluation',
            category: d.category || 'secondary'
          }))
        }
      } catch (parseError) {
        console.error('Error parsing differential diagnosis JSON:', parseError)
        console.error('Raw text received:', text)
      }

      // Fallback if JSON parsing fails
      return this.getDefaultDiagnosis(disease)
    } catch (error) {
      console.error("Error generating differential diagnosis:", error)
      return this.getDefaultDiagnosis(disease)
    }
  }

  private getDefaultDiagnosis(disease: string): DifferentialDiagnosisItem[] {
    return [
      {
        condition: disease,
        probability: 0,
        reason: 'Most likely based on presenting symptoms and history',
        category: 'primary'
      },
      {
        condition: 'Alternative Diagnosis',
        probability: 0,
        reason: 'Alternative diagnosis requiring further evaluation',
        category: 'secondary'
      },
      {
        condition: 'Rare Condition',
        probability: 0,
        reason: 'Less common but important to consider',
        category: 'rare'
      },
      {
        condition: 'Rule Out Condition',
        probability: 0,
        reason: 'Important differential requiring exclusion',
        category: 'rule-out'
      }
    ]
  }
}

export const differentialDiagnosisService = new DifferentialDiagnosisService()
