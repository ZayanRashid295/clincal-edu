import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR QUESTION API] Starting doctor question generation...')
    const body = await request.json()
    const { currentCase, patientInfo, conversation = [], isConclusion = false, instruction = '' } = body
    const incomingReports = body.reports || []
    const mode = body.mode as ('initial' | 'follow-up' | undefined)
    const isFollowUp = mode === 'follow-up' || body.isFollowUp === true
    console.log('📋 [DOCTOR QUESTION API] Request data:', { 
      hasCase: !!currentCase,
      reportsCount: Array.isArray(incomingReports) ? incomingReports.length : 0,
      conversationLength: Array.isArray(conversation) ? conversation.length : 0,
      isConclusion,
      mode: mode || (body.isFollowUp ? 'follow-up' : 'initial')
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    // Use reports from request body (sequential flow) - this is our single source of truth
    const effectiveReports = Array.isArray(incomingReports) ? incomingReports : [];
    
    const reportsContextBlock = effectiveReports.length > 0 ? `
EXISTING GENERATED REPORTS (DO NOT REQUEST AGAIN UNLESS NEW FINDINGS NEEDED):
${effectiveReports.map((r: any) => `- ${r.type}: ${r.summary || r.fullReport || ''}`).join('\n')}

Use these reports when reasoning and avoid asking to generate them again unless you explicitly need a follow-up or different modality.
` : ''

    // Build conversation context
    const conversationContext = conversation.map((msg: any) => `${msg.role}: ${msg.content}`).join("\n")
    
    // Handle conclusion generation differently
    if (isConclusion) {
      console.log('🎬 [DOCTOR QUESTION API] Generating conclusion statement...')
      
      const { text } = await generateText({
        model: openai("gpt-4o"),
        system: `You are an experienced doctor who has just completed a comprehensive patient interview.

Patient Profile:
- Name: ${patientInfo?.name || 'Patient'}
- Age: ${patientInfo?.age || 'Unknown'}
- Gender: ${patientInfo?.gender || 'Unknown'}
- Chief Complaint: ${currentCase?.chiefComplaint || 'N/A'}

Full conversation:
${conversationContext}

${instruction || 'You have gathered sufficient clinical information to make a diagnosis. Generate a brief, professional conclusion statement (2-3 sentences) that:'}
- Acknowledges the comprehensive information gathered during the interview
- References specific key symptoms or findings discussed
- Expresses readiness to formulate a clinical assessment
- Maintains an empathetic, professional tone
- Does NOT ask any more questions

Example format: "Thank you for providing such detailed information about [key symptoms]. Based on what you've shared about [relevant findings], I have sufficient clinical data to formulate a comprehensive assessment of your condition. Let me now conclude our consultation with a detailed evaluation."`,
        prompt: `Generate a conclusion statement for this patient interview.`,
        temperature: 0.7,
      })

      const conclusion = text.trim()
      console.log('✅ [DOCTOR QUESTION API] Generated conclusion:', conclusion)
      return NextResponse.json({ question: conclusion })
    }
    
    // Regular question generation
    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      system: `You are an experienced doctor conducting a patient interview for educational purposes. You do NOT know the patient's diagnosis - you must investigate and deduce it through questioning.

Patient Profile:
- Name: ${patientInfo?.name || 'Patient'}
- Age: ${patientInfo?.age || 'Unknown'}
- Gender: ${patientInfo?.gender || 'Unknown'}
- Chief Complaint: ${currentCase?.chiefComplaint || 'N/A'}
- Symptoms: ${(currentCase?.symptoms || []).join(", ")}

${reportsContextBlock}

${isFollowUp ? `FOLLOW-UP VISIT RULES\n- This is a follow-up consultation. Do not repeat questions already asked in the prior session.\n- Build upon prior conversation and available reports to ask the next NEW, most informative question.\n- When relevant, reference findings from the available reports to focus questioning.\n` : ''}

IMPORTANT: You are investigating an unknown condition. Ask questions that help narrow down differential diagnoses and gather diagnostic information. Do not assume you know the diagnosis.

Your task is to ask the next logical question to gather information for diagnosis. Keep the question concise and focused.

CRITICAL: Build on the conversation - do NOT repeat questions already asked. Focus on gathering NEW information that will help narrow down the diagnosis.

Previous conversation (includes any prior session if provided):
${conversationContext}`,
      prompt: `Based on the conversation so far, and considering the existing generated reports (do not request duplicates), what is the next most important question to ask this patient to help narrow down the differential diagnosis? Keep the question concise and focused.`,
    })

    const question = text.trim()
    console.log('✅ [DOCTOR QUESTION API] Generated question:', question)

    return NextResponse.json({ question })
  } catch (error) {
    console.error("Error generating doctor question:", error)
    return NextResponse.json({ error: "Failed to generate doctor question" }, { status: 500 })
  }
}