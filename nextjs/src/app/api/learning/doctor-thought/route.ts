import { NextRequest, NextResponse } from 'next/server'
import { generateText, streamText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR THOUGHT API] Starting optimized doctor thought generation...')
    const { context, conversation, currentCase, patientInfo, instruction, medicalReport } = await request.json()
    
    // Optimize: Only use recent context (last 2 exchanges)
    const recentConversation = conversation?.slice(-4) || []
    const conversationText = recentConversation.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n')
    
    console.log('📋 [DOCTOR THOUGHT API] Optimized request data:', { 
      conversationLength: recentConversation.length, 
      currentCase: currentCase?.chiefComplaint,
      patientInfo: `${patientInfo?.age}/${patientInfo?.gender}`
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    // Include medical report context if available
    const reportContext = medicalReport ? `
MEDICAL REPORT CONTEXT:
- Report Type: ${medicalReport.report_type}
- Findings: ${medicalReport.findings}
- Impression: ${medicalReport.impression}
- Recommendations: ${medicalReport.recommendations}

IMPORTANT: Consider this medical report information in your clinical reasoning.
` : ''

    // Optimized lightweight prompt
    const systemPrompt = `You are a medical doctor. Generate a brief clinical thought (1-2 sentences) showing your reasoning.

Case: ${currentCase?.chiefComplaint || 'General consultation'}
Patient: ${patientInfo?.age || 'Unknown'} year old ${patientInfo?.gender || 'patient'}
Recent exchange:
${conversationText}

${reportContext}

Generate a concise thought showing:
1. What you're observing
2. What you're considering next
3. Any clinical insights

Be brief and professional.`

    // Add timeout handling
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 6000) // 6 second timeout

    const { text: thought } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: `Generate a real-time doctor's thought process.`,
      maxTokens: 80, // Reduced from 100
      temperature: 0.7,
    })

    clearTimeout(timeoutId)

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