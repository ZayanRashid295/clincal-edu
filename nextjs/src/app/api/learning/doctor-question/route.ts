import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR QUESTION API] Starting doctor question generation...')
    const { context, conversation, medicalReport } = await request.json()
    console.log('📋 [DOCTOR QUESTION API] Request data:', { context, conversationLength: conversation.length, hasReport: !!medicalReport })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    const { symptoms, patientProfile } = context
    const conversationContext = conversation.map((msg: any) => `${msg.role}: ${msg.content}`).join("\n")

    // Include medical report context if available
    const reportContext = medicalReport ? `
MEDICAL REPORT CONTEXT:
- Report Type: ${medicalReport.report_type}
- Findings: ${medicalReport.findings}
- Impression: ${medicalReport.impression}
- Recommendations: ${medicalReport.recommendations}
- Generated: ${medicalReport.generated_at}

IMPORTANT: Use this medical report information to inform your next question. The report provides additional clinical context that should guide your questioning strategy.
` : ''

    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      maxTokens: 100,
      system: `You are an experienced doctor conducting a patient interview for educational purposes. You do NOT know the patient's diagnosis - you must investigate and deduce it through questioning.

Patient Profile:
- Name: ${patientProfile.name}
- Age: ${patientProfile.age}
- Gender: ${patientProfile.gender}
- Occupation: ${patientProfile.occupation}
- Known symptoms: ${symptoms.join(", ")}

${reportContext}

IMPORTANT: You are investigating an unknown condition. Ask questions that help narrow down differential diagnoses and gather diagnostic information. Do not assume you know the diagnosis.

Your task is to ask the next logical question to gather information for diagnosis. Keep the question concise and focused.

Previous conversation:
${conversationContext}`,
      prompt: `Based on the conversation so far${medicalReport ? ' and the medical report findings' : ''}, what is the next most important question to ask this patient to help narrow down the differential diagnosis? Keep the question concise and focused.`,
    })

    const question = text.trim()

    console.log('✅ [DOCTOR QUESTION API] Generated question:', question)

    return NextResponse.json({ question })
  } catch (error) {
    console.error("Error generating doctor question:", error)
    return NextResponse.json({ error: "Failed to generate doctor question" }, { status: 500 })
  }
}