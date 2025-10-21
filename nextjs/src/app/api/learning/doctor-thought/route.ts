import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR THOUGHT API] Starting doctor thought generation...')
    const { currentCase, patientInfo, conversation = [], reports = [], instruction } = await request.json()
    
    console.log('📋 [DOCTOR THOUGHT API] Request data:', { 
      conversationLength: conversation.length,
      reportsCount: reports.length,
      hasCase: !!currentCase
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    // Use reports from request body (sequential flow) - this is our single source of truth
    const effectiveReports = Array.isArray(reports) ? reports : [];
    
    const reportsContextBlock = effectiveReports.length > 0 ? `
EXISTING GENERATED REPORTS (DO NOT REQUEST AGAIN UNLESS NEW FINDINGS NEEDED):
${effectiveReports.map((r: any) => `- ${r.type}: ${r.summary || r.fullReport || ''}`).join('\n')}

Avoid suggesting duplicate tests unless you explicitly need new data.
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
2) ALWAYS consider existing reports; DO NOT suggest the same test again unless you need a different modality or follow-up with a clear justification.
3) Prefer low-cost, high-yield next steps, but prioritize patient safety and diagnostic accuracy.
4) Be concise but comprehensive - provide 2 lines of focused clinical reasoning.
5) Never reveal hidden ground-truth; infer only from provided context.
6) Build on previous reasoning - avoid repeating the same clinical observations.
7) Focus on NEW information or evolving clinical picture.
8) Consider differential diagnoses and their likelihood based on current findings.
9) Think like an experienced clinician - use your medical knowledge effectively.
10) Synthesize all available data (conversation, patient info, reports) into focused insights.`

    const outputFormatBlock = `OUTPUT FORMAT (JSON format)
You must respond with a valid JSON object in this exact format:
{
  "reasoning": "Provide exactly 2 lines of focused clinical reasoning that synthesizes the patient's presentation, symptoms, available test results, and conversation history. Be concise but comprehensive in your analysis.",
  "suggestedTests": "comma-separated test names ONLY IF NEW tests are warranted (otherwise write 'None'). Each must be justified with clear clinical reasoning.",
  "redFlags": "List any concerning symptoms, vital signs, or clinical findings that require immediate attention."
}

CRITICAL: Respond ONLY with valid JSON. No additional text, explanations, or formatting outside the JSON object.`

    const systemPrompt = `You are an experienced, board-certified physician. Generate focused 2-line clinical reasoning that synthesizes all available patient data.

${patientBlock}

${reportsContextBlock}

${conversationBlock}

${rulesBlock}

${outputFormatBlock}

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
        suggestedTests: "None",
        redFlags: "None"
      };
    }

    console.log('✅ [DOCTOR THOUGHT API] Parsed thought:', parsedThought)

    return NextResponse.json({
      success: true,
      thought: parsedThought.reasoning,
      suggestedTests: parsedThought.suggestedTests,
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