import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR EXPLANATION API] Starting explanation generation...')
    const { question, context, conversation } = await request.json()
    console.log('📋 [DOCTOR EXPLANATION API] Request data:', { question, context, conversationLength: conversation.length })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured. Please set OPENAI_API_KEY in your .env.local file" }, { status: 500 })
    }

    const { symptoms, patientProfile } = context
    const conversationContext = conversation.map((msg: any) => `${msg.role}: ${msg.content}`).join("\n")

    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      system: `You are an experienced doctor providing educational explanations for medical students. You must explain why specific questions are important for differential diagnosis.

Patient Profile:
- Name: ${patientProfile.name}
- Age: ${patientProfile.age}
- Gender: ${patientProfile.gender}
- Occupation: ${patientProfile.occupation}
- Known symptoms: ${symptoms.join(", ")}

Your task is to provide a concise, one-line educational explanation for why the doctor asked this specific question. Focus on the diagnostic value and what information it helps gather.

Previous conversation:
${conversationContext}`,
      prompt: `Why did the doctor ask this question: "${question}"? Provide a concise one-line explanation focusing on its diagnostic value.`,
    })

    const explanation = text.trim()

    console.log('✅ [DOCTOR EXPLANATION API] Generated explanation:', explanation)

    return NextResponse.json({ explanation })
  } catch (error) {
    console.error("Error generating doctor explanation:", error)
    return NextResponse.json({ error: "Failed to generate doctor explanation" }, { status: 500 })
  }
}



