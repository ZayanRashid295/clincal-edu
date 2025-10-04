import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR QUESTION API] Starting doctor question generation...')
    const { context, conversation } = await request.json()
    console.log('📋 [DOCTOR QUESTION API] Request data:', { context, conversationLength: conversation.length })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    const { symptoms, patientProfile } = context
    const conversationContext = conversation.map((msg: any) => `${msg.role}: ${msg.content}`).join("\n")

    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      maxTokens: 200,
      system: `You are an experienced doctor conducting a patient interview for educational purposes. You do NOT know the patient's diagnosis - you must investigate and deduce it through questioning.

Patient Profile:
- Name: ${patientProfile.name}
- Age: ${patientProfile.age}
- Gender: ${patientProfile.gender}
- Occupation: ${patientProfile.occupation}
- Known symptoms: ${symptoms.join(", ")}

IMPORTANT: You are investigating an unknown condition. Ask questions that help narrow down differential diagnoses and gather diagnostic information. Do not assume you know the diagnosis.

Your task is to ask the next logical question to gather information for diagnosis. After each question, provide an educational explanation for students about why you asked that specific question.

Format your response as:
QUESTION: [Your question to the patient]
EXPLANATION: [Educational explanation for students about why this question is important for differential diagnosis]

Previous conversation:
${conversationContext}`,
      prompt: `Based on the conversation so far, what is the next most important question to ask this patient to help narrow down the differential diagnosis? Include your educational explanation. Keep responses concise.`,
    })

    const lines = text.split("\n")
    const questionLine = lines.find((line) => line.startsWith("QUESTION:"))
    const explanationLine = lines.find((line) => line.startsWith("EXPLANATION:"))

    const question = questionLine?.replace("QUESTION:", "").trim() || text.split("EXPLANATION:")[0].trim()
    const explanation = explanationLine?.replace("EXPLANATION:", "").trim() || `This question helps gather important diagnostic information for differential diagnosis.`

    console.log('✅ [DOCTOR QUESTION API] Generated question:', question)
    console.log('📝 [DOCTOR QUESTION API] Generated explanation:', explanation)

    return NextResponse.json({ question, explanation })
  } catch (error) {
    console.error("Error generating doctor question:", error)
    return NextResponse.json({ error: "Failed to generate doctor question" }, { status: 500 })
  }
}