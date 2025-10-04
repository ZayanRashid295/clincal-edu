import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export interface DifferentialDiagnosisItem {
  condition: string
  probability: number
  reason: string
  category: 'primary' | 'secondary' | 'rare' | 'rule-out'
}

interface DifferentialDiagnosisContext {
  caseId: string
  disease: string
  symptoms: string[]
  patientProfile: any
  conversationHistory: any[]
  nurseReport?: any
}

class DifferentialDiagnosisService {
  private checkAPIKey(): void {
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey
  }

  async generateDifferentialDiagnosis(context: DifferentialDiagnosisContext): Promise<DifferentialDiagnosisItem[]> {
    this.checkAPIKey()
    
    try {
      const { caseId, disease, symptoms, patientProfile, conversationHistory, nurseReport } = context
      
      const conversationContext = conversationHistory
        .slice(-5) 
        .map((msg: any) => `${msg.role}: ${msg.content}`)
        .join('\n')
      
      const nurseContext = nurseReport 
        ? `Nurse Report: ${nurseReport}`
        : 'No nurse report available'
      
      const { text } = await generateText({
        model: openai("gpt-4o-mini"),
        maxTokens: 500,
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
        prompt: `Based on the conversation so far, update the differential diagnosis probabilities. The patient has ${disease} as the primary condition. Generate realistic medical conditions that could be confused with or related to ${disease}.`
      })

      const parsedResponse = JSON.parse(text)
      const diagnoses = parsedResponse.diagnoses || parsedResponse
      
      const total = diagnoses.reduce((sum: number, item: any) => sum + item.probability, 0)
      if (total !== 100) {
        const factor = 100 / total
        diagnoses.forEach((item: any) => {
          item.probability = Math.round(item.probability * factor)
        })
      }
      
      return diagnoses
      
    } catch (error) {
      console.error('Error generating differential diagnosis:', error)
      
      const fallbackDiagnosis: DifferentialDiagnosisItem[] = [
        { 
          condition: context.disease || 'Primary Diagnosis', 
          probability: 60, 
          reason: 'Most likely based on presenting symptoms and history', 
          category: 'primary' 
        },
        { 
          condition: 'Secondary Consideration', 
          probability: 25, 
          reason: 'Alternative diagnosis requiring further evaluation', 
          category: 'secondary' 
        },
        { 
          condition: 'Rare Condition', 
          probability: 10, 
          reason: 'Less common but important to consider', 
          category: 'rare' 
        },
        { 
          condition: 'Rule Out', 
          probability: 5, 
          reason: 'Important differential requiring exclusion', 
          category: 'rule-out' 
        }
      ]
      
      return fallbackDiagnosis
    }
  }
}

export const differentialDiagnosisService = new DifferentialDiagnosisService()