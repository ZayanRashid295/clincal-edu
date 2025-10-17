import { NextRequest, NextResponse } from 'next/server'
import { generateText, streamText } from 'ai'
import { openai } from '@ai-sdk/openai'
import { contextManager } from '@/lib/context-manager'
import { completeContextService } from '@/lib/complete-context-service'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR THOUGHT API] Starting optimized doctor thought generation...')
    const { context, conversation, currentCase, patientInfo, instruction, medicalReport, patientId } = await request.json()
    
    // Generate patientId if not provided
    const effectivePatientId = patientId || currentCase?.id || `patient-${Date.now()}`
    
    // Optimize: Only use recent context (last 2 exchanges)
    const recentConversation = conversation?.slice(-4) || []
    const conversationText = recentConversation.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n')
    
    console.log('📋 [DOCTOR THOUGHT API] Optimized request data:', { 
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
    completeContextService.logContextInfo(llmContext.contextData, 'DOCTOR THOUGHT API')
    
    console.log('📋 [DOCTOR THOUGHT API] Complete context data:', {
      patientId: effectivePatientId,
      existingReportsCount: llmContext.contextData.existingReports.length,
      availableTestTypes: llmContext.contextData.availableTestTypes,
      currentSymptoms: llmContext.contextData.currentSymptoms,
      hasClinicalHistory: !!llmContext.contextData.clinicalHistory
    })
    
    // DEBUG: Log the actual system prompt being sent to the LLM
    console.log('🧠 [DOCTOR THOUGHT API] System prompt preview:', llmContext.systemPrompt.substring(0, 500) + '...')
    
    // DEBUG: Log existing reports details
    if (llmContext.contextData.existingReports.length > 0) {
      console.log('📋 [DOCTOR THOUGHT API] Existing reports details:', llmContext.contextData.existingReports.map(r => ({
        type: r.type,
        summary: r.summary.substring(0, 100) + '...',
        timestamp: r.timestamp
      })))
    } else {
      console.log('⚠️ [DOCTOR THOUGHT API] No existing reports found for patient:', effectivePatientId)
    }
    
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

    const { text: thought } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: llmContext.userPrompt,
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