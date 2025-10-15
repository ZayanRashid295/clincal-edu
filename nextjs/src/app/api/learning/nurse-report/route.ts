import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    const { medicalCase, mode } = await request.json()

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    const { text } = await generateText({
      model: openai("gpt-4o"),
      system: `You are an experienced registered nurse with 15+ years of clinical experience creating comprehensive nursing reports. You excel at documenting patient assessments with clinical accuracy and attention to detail.

Your task is to create a detailed nursing report based on the actual medical case data provided. This report will be used by medical students as their initial patient information.

CRITICAL REQUIREMENTS:
- Use the ACTUAL case data provided (symptoms, patient profile, vital signs, etc.)
- Generate realistic clinical notes based on the specific condition
- Create appropriate vital signs that match the patient's condition
- Include relevant nursing assessments and observations
- Make the report clinically accurate and educational
- Ensure consistency with the case data

CRITICAL: You MUST return ONLY valid JSON. Do NOT wrap your response in markdown code blocks. Do NOT include any explanatory text before or after the JSON. Return ONLY the JSON object.

Respond in this EXACT JSON format:
{
  "clinicalNotes": "Detailed nursing assessment notes based on the actual case",
  "initialAssessment": "Specific initial assessment based on the patient's condition",
  "practiceGuidelines": "Mode-specific guidelines for the student",
  "vitalSigns": {
    "bloodPressure": "realistic_BP_for_condition",
    "heartRate": realistic_HR_number,
    "temperature": "realistic_temp_for_condition", 
    "respiratoryRate": realistic_RR_number,
    "oxygenSaturation": realistic_SpO2_number
  }
}`,
      prompt: `Generate a comprehensive nursing report for this medical case:

**PATIENT INFORMATION:**
- Name: ${medicalCase.patientProfile?.name || 'Patient'}
- Age: ${medicalCase.patientProfile?.age || 'Not specified'}
- Gender: ${medicalCase.patientProfile?.gender || 'Not specified'}
- Chief Complaint: ${medicalCase.symptoms?.[0] || 'Not specified'}
- Disease: ${medicalCase.disease || 'Not specified'}
- Specialty: ${medicalCase.specialty || 'General Medicine'}
- Difficulty: ${medicalCase.difficulty || 'Intermediate'}

**SYMPTOMS:**
${medicalCase.symptoms?.join(', ') || 'Not specified'}

**MEDICAL HISTORY:**
${medicalCase.history?.join(', ') || 'Not specified'}

**CASE DETAILS:**
- Title: ${medicalCase.title || 'Medical Case'}
- Description: ${medicalCase.description || 'Not specified'}

Generate a comprehensive nursing report that includes:
1. Clinical notes based on the patient's presentation
2. Initial assessment findings
3. Appropriate vital signs for the condition
4. Learning guidelines for medical students
5. Practice recommendations

Make it realistic and educational for medical training.`,
      maxTokens: 1000,
      temperature: 0.7,
    })

    // Clean the response text to extract JSON
    let cleanedText = text.trim()
    
    // Remove markdown code blocks if present
    if (cleanedText.startsWith('```json')) {
      cleanedText = cleanedText.replace(/^```json\s*/, '').replace(/\s*```$/, '')
    } else if (cleanedText.startsWith('```')) {
      cleanedText = cleanedText.replace(/^```\s*/, '').replace(/\s*```$/, '')
    }
    
    // Parse the cleaned JSON response
    let reportData
    try {
      reportData = JSON.parse(cleanedText)
    } catch (parseError) {
      console.error('JSON parse error:', parseError)
      console.error('Cleaned text:', cleanedText)
      
      // Fallback data if JSON parsing fails
      reportData = {
        clinicalNotes: "Patient presents with the reported symptoms. Initial assessment shows stable vital signs. Patient appears alert and responsive.",
        initialAssessment: "Patient requires further evaluation based on presenting symptoms. Monitor vital signs and patient comfort.",
        practiceGuidelines: "Focus on gathering comprehensive history and performing thorough physical examination. Consider differential diagnosis based on symptoms.",
        vitalSigns: {
          bloodPressure: "120/80",
          heartRate: 72,
          temperature: "98.6°F",
          respiratoryRate: 16,
          oxygenSaturation: 98
        }
      }
    }

    return NextResponse.json(reportData)
  } catch (error) {
    console.error('Error generating nurse report:', error)
    return NextResponse.json(
      { 
        error: "Failed to generate nurse report",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
