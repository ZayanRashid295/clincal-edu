import { NextRequest, NextResponse } from 'next/server'
import { streamText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DIFFERENTIAL DIAGNOSIS STREAM API] Starting streaming differential diagnosis generation...')
    const { context, conversation, medicalReport } = await request.json()
    
    // Optimize: Only use recent context (last 3 exchanges)
    const recentConversation = conversation?.slice(-6) || []
    const conversationText = recentConversation.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n')
    
    console.log('📋 [DIFFERENTIAL DIAGNOSIS STREAM API] Optimized request data:', { 
      conversationLength: recentConversation.length,
      context: context?.disease || 'Unknown'
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    const { disease, symptoms, patientProfile } = context

    // Include medical report context if available
    const reportContext = medicalReport ? `
MEDICAL REPORT CONTEXT:
- Report Type: ${medicalReport.report_type}
- Findings: ${medicalReport.findings}
- Impression: ${medicalReport.impression}
- Recommendations: ${medicalReport.recommendations}

IMPORTANT: Use this medical report information to inform your differential diagnosis. The report findings should influence the probability and reasoning for each condition.
` : ''

    // Optimized lightweight prompt
    const systemPrompt = `You are a medical doctor generating a differential diagnosis. Return ONLY a valid JSON array with exactly this format:

[{"condition": "Specific Medical Condition", "probability": 45, "reason": "Clinical reasoning", "category": "primary"}, {"condition": "Alternative Condition", "probability": 25, "reason": "Alternative diagnosis", "category": "secondary"}, {"condition": "Rare Condition", "probability": 20, "reason": "Less common but important", "category": "rare"}, {"condition": "Rule Out Condition", "probability": 10, "reason": "Important to exclude", "category": "rule-out"}]

Patient: ${patientProfile?.age || 'Unknown'} year old ${patientProfile?.gender || 'patient'}
Chief Complaint: ${symptoms?.join(', ') || 'Not specified'}
Known Disease: ${disease || 'Unknown'}

${reportContext}

Recent conversation:
${conversationText}

Generate 4 realistic medical conditions with probabilities that sum to 100. Return ONLY the JSON array, no markdown formatting.`

    // Add timeout handling
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 8000) // 8 second timeout

    const result = await streamText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: `Generate differential diagnosis.`,
      maxTokens: 600, // Reduced from 800
      temperature: 0.7,
    })

    clearTimeout(timeoutId)

    console.log('✅ [DIFFERENTIAL DIAGNOSIS STREAM API] Starting stream...')

    return result.toTextStreamResponse()

  } catch (error) {
    console.error("Error in differential-diagnosis stream API:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to generate streaming differential diagnosis",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
