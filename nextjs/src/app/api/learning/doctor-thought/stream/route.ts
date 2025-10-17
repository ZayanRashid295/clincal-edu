import { NextRequest, NextResponse } from 'next/server'
import { streamText } from 'ai'
import { openai } from '@ai-sdk/openai'
import { contextManager } from '@/lib/context-manager'
import { completeContextService } from '@/lib/complete-context-service'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR THOUGHT STREAM API] Starting streaming doctor thought generation...')
    const { context, conversation, currentCase, patientInfo, instruction, medicalReport, patientId } = await request.json()
    
    // Generate patientId if not provided
    const effectivePatientId = patientId || currentCase?.id || `patient-${Date.now()}`
    
    // Optimize: Only use recent context (last 2 exchanges)
    const recentConversation = conversation?.slice(-4) || []
    const conversationText = recentConversation.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n')
    
    console.log('📋 [DOCTOR THOUGHT STREAM API] Optimized request data:', { 
      conversationLength: recentConversation.length, 
      currentCase: currentCase?.chiefComplaint,
      patientInfo: `${patientInfo?.age}/${patientInfo?.gender}`,
      patientId: effectivePatientId,
      hasPatientId: !!effectivePatientId
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured. Please set OPENAI_API_KEY in your .env.local file" }, { status: 500 })
    }

    // Get complete context for doctor thoughts
    const llmContext = completeContextService.getDoctorThoughtContext(
      effectivePatientId,
      patientInfo?.name || 'Patient',
      currentCase,
      conversation
    )
    
    // Log context information
    completeContextService.logContextInfo(llmContext.contextData, 'DOCTOR THOUGHT STREAM API')
    
    console.log('📋 [DOCTOR THOUGHT STREAM API] Complete context data:', {
      patientId: effectivePatientId,
      existingReportsCount: llmContext.contextData.existingReports.length,
      availableTestTypes: llmContext.contextData.availableTestTypes,
      currentSymptoms: llmContext.contextData.currentSymptoms,
      hasClinicalHistory: !!llmContext.contextData.clinicalHistory
    })
    
    // Include medical report context if available
    const reportContext = medicalReport ? `
MEDICAL REPORT CONTEXT:
- Report Type: ${medicalReport.report_type}
- Findings: ${medicalReport.findings}
- Impression: ${medicalReport.impression}
- Recommendations: ${medicalReport.recommendations}

IMPORTANT: Consider this medical report information in your clinical reasoning.
` : ''

    // Use the complete context service system prompt
    const systemPrompt = `${llmContext.systemPrompt}

${reportContext}

Recent exchange:
${conversationText}`

    // Add timeout handling
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 6000) // 6 second timeout

    const result = await streamText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: llmContext.userPrompt,
      temperature: 0.7,
    })

    clearTimeout(timeoutId)

    console.log('✅ [DOCTOR THOUGHT STREAM API] Starting stream...')

    return result.toTextStreamResponse()

  } catch (error) {
    console.error("Error in doctor-thought stream API:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to generate streaming doctor thought",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
