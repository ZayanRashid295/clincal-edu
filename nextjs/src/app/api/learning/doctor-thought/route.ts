import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR THOUGHT API] Starting doctor thought generation...')
    const body = await request.json()
    const { currentCase, patientInfo, conversation = [], instruction } = body
    const reports = body.reports || []
    const mode = body.mode as ('initial' | 'follow-up' | undefined)
    const isFollowUp = mode === 'follow-up' || body.isFollowUp === true
    
    console.log('📋 [DOCTOR THOUGHT API] Request data:', { 
      conversationLength: conversation.length,
      reportsCount: reports.length,
      hasCase: !!currentCase,
      mode: mode || (body.isFollowUp ? 'follow-up' : 'initial')
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    // Use reports from request body (sequential flow) - this is our single source of truth
    const effectiveReports = Array.isArray(reports) ? reports : [];
    
    const reportsContextBlock = effectiveReports.length > 0 ? `
EXISTING GENERATED REPORTS (available for your clinical reasoning):
${effectiveReports.map((r: any) => `- ${r.type}: ${r.summary || r.fullReport || ''}`).join('\n')}
` : ''

    const patientBlock = `PATIENT
Name: ${patientInfo?.name || 'Patient'}
Age/Gender: ${patientInfo?.age ?? 'Unknown'}/${patientInfo?.gender ?? 'Unknown'}
Chief Complaint: ${currentCase?.chiefComplaint || 'N/A'}
Symptoms: ${(currentCase?.symptoms || []).join(', ')}`

    const conversationText = conversation.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n')
    const conversationBlock = `RECENT CONVERSATION (most recent last)
${conversationText || 'No prior turns.'}`

    const rulesBlock = `CLINICAL REASONING GUIDELINES
1) You DO NOT know the diagnosis; reason step-by-step with clinical discipline.
2) Consider all existing reports and integrate them into your clinical reasoning.
3) Be concise but comprehensive - provide 2 lines of focused clinical reasoning.
4) Never reveal hidden ground-truth; infer only from provided context.
5) Build on previous reasoning - avoid repeating the same clinical observations.
6) Focus on NEW information or evolving clinical picture.
7) Consider differential diagnoses and their likelihood based on current findings.
8) Think like an experienced clinician - use your medical knowledge effectively.
9) Synthesize all available data (conversation, patient info, reports) into focused insights.
10) Continue the conversation until you are confident you can diagnose the patient.`

    const outputFormatBlock = `OUTPUT FORMAT (JSON format)
You must respond with a valid JSON object in this exact format:
{
  "reasoning": "Provide exactly 2 lines of focused clinical reasoning that synthesizes the patient's presentation, symptoms, available test results, and conversation history. Be concise but comprehensive in your analysis.",
  "redFlags": "List any concerning symptoms, vital signs, or clinical findings that require immediate attention."
}

CRITICAL: Respond ONLY with valid JSON. No additional text, explanations, or formatting outside the JSON object.
NOTE: DO NOT suggest tests here. Test ordering will be handled separately after diagnosis is complete.`

    const systemPrompt = `You are an experienced, board-certified physician. Generate focused 2-line clinical reasoning that synthesizes all available patient data.

${patientBlock}

${reportsContextBlock}

${conversationBlock}

${rulesBlock}

${outputFormatBlock}

${isFollowUp ? `FOLLOW-UP CONTEXT\n- This is a follow-up consultation; avoid restating prior reasoning unless it's a new synthesis.\n- Integrate report findings into your clinical reasoning where relevant.\n` : ''}

IMPORTANT: Provide exactly 2 lines of focused clinical reasoning that considers all available data (conversation history, patient info, reports). Be concise but comprehensive - think like a senior attending physician making a quick but thorough assessment.`

    const { text: rawResponse } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: instruction || "Generate your clinical reasoning for the current patient situation.",
      temperature: 0.7,
    })

    console.log('✅ [DOCTOR THOUGHT API] Raw response:', rawResponse)

    // Parse JSON response
    let parsedThought;
    try {
      // Clean the response to extract JSON
      const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedThought = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No JSON object found in response");
      }
    } catch (parseError) {
      console.error('❌ [DOCTOR THOUGHT API] JSON parse error:', parseError);
      // Fallback to plain text format
      parsedThought = {
        reasoning: rawResponse,
        redFlags: "None"
      };
    }

    console.log('✅ [DOCTOR THOUGHT API] Parsed thought:', parsedThought)

    return NextResponse.json({
      success: true,
      thought: parsedThought.reasoning,
      redFlags: parsedThought.redFlags,
      fullResponse: parsedThought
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