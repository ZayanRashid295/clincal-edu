import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR THOUGHT API] Starting doctor thought generation...')
    const { context, conversation, currentCase, patientInfo, instruction } = await request.json()
    console.log('📋 [DOCTOR THOUGHT API] Request data:', { context, conversationLength: conversation?.length, currentCase, patientInfo })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    const systemPrompt = `You are an experienced medical doctor analyzing a patient case in real-time. 
    Generate a brief, professional thought process that shows your clinical reasoning.
    
    Current Case Context:
    - Specialty: ${currentCase?.specialty || 'General Medicine'}
    - Difficulty: ${currentCase?.difficulty || 'Intermediate'}
    - Chief Complaint: ${currentCase?.chiefComplaint || 'Not specified'}
    - Symptoms: ${currentCase?.symptoms?.join(', ') || 'Not specified'}
    
    Patient Information:
    - Age: ${patientInfo?.age || 'Not specified'}
    - Gender: ${patientInfo?.gender || 'Not specified'}
    - Medical History: ${currentCase?.history?.join(', ') || 'Not specified'}
    
    Conversation Context: ${context}
    
    Recent Conversation:
    ${conversation?.slice(-3).map((msg: any) => `${msg.role}: ${msg.content}`).join('\n') || 'No conversation yet'}
    
    Generate a brief, professional doctor's thought process (1-2 sentences) that shows:
    1. What you're observing from the patient's responses
    2. What you're considering for your next question or assessment
    3. Any clinical insights or concerns
    
    Be concise, professional, and show real-time clinical reasoning.`

    const { text: thought } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: `Generate a real-time doctor's thought process based on the current conversation and patient presentation.`,
      maxTokens: 100,
      temperature: 0.7,
    })

    console.log('✅ [DOCTOR THOUGHT API] Generated thought:', thought)

    return NextResponse.json({
      success: true,
      thought: thought
    })

  } catch (error) {
    console.error("Error in doctor-thought API:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to generate doctor thought",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}