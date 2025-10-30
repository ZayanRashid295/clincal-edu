import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DIFFERENTIAL DIAGNOSIS API] Starting differential diagnosis generation...')
    const body = await request.json()
    const { currentCase, patientInfo, doctorQuestion, doctorThought, patientResponse } = body
    const reports = body.reports || []
    const mode = body.mode as ('initial' | 'follow-up' | undefined)
    const isFollowUp = mode === 'follow-up' || body.isFollowUp === true
    
    console.log('📋 [DIFFERENTIAL DIAGNOSIS API] Request data:', { 
      hasCase: !!currentCase,
      hasQuestion: !!doctorQuestion,
      hasThought: !!doctorThought,
      hasResponse: !!patientResponse,
      reportsCount: Array.isArray(reports) ? reports.length : 0,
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
EXISTING GENERATED REPORTS:
${effectiveReports.map((r: any) => `- ${r.type}: ${r.summary || r.fullReport || ''}`).join('\n')}

Incorporate these findings into your probabilities and reasons, and avoid recommending the same tests again unless clinically justified.
` : ''

    const systemPrompt = `You are a medical doctor generating a differential diagnosis. Return ONLY a valid JSON array with exactly this format:

[{"condition": "Specific Medical Condition", "probability": 45, "reason": "Clinical reasoning", "category": "primary"}, {"condition": "Alternative Condition", "probability": 25, "reason": "Alternative diagnosis", "category": "secondary"}, {"condition": "Rare Condition", "probability": 20, "reason": "Less common but important", "category": "rare"}, {"condition": "Rule Out Condition", "probability": 10, "reason": "Important to exclude", "category": "rule-out"}]

Patient: ${patientInfo?.age || 'Unknown'} year old ${patientInfo?.gender || 'patient'}
Chief Complaint: ${currentCase?.chiefComplaint || 'Not specified'}
Symptoms: ${(currentCase?.symptoms || []).join(', ')}

${reportsContextBlock}

Recent clinical interaction:
- Doctor Question: ${doctorQuestion || 'N/A'}
- Doctor's Clinical Reasoning: ${doctorThought || 'N/A'}
- Patient Response: ${patientResponse || 'N/A'}

${isFollowUp ? `FOLLOW-UP CONTEXT\n- This is a follow-up visit; integrate available report findings into your probabilities and reasons.\n- Do not recommend generating the same tests unless a clinically new rationale exists.\n` : ''}

Generate 4 realistic medical conditions with probabilities that sum to 100. Reference available reports in your reasoning. Return ONLY the JSON array, no markdown formatting.`

    const { text } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: `Generate differential diagnosis based on the clinical interaction.`,
      temperature: 0.7,
    })

    console.log('🤖 [DIFFERENTIAL DIAGNOSIS API] Raw AI response:', text)

    // Parse the JSON response
    let diagnosis
    try {
      // Clean the response in case it has markdown formatting
      const cleanedText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
      diagnosis = JSON.parse(cleanedText)
    } catch (parseError) {
      console.error('❌ [DIFFERENTIAL DIAGNOSIS API] JSON parse error:', parseError)
      console.log('📝 [DIFFERENTIAL DIAGNOSIS API] Raw text that failed to parse:', text)
      
      // Fallback to mock data if parsing fails
      diagnosis = [
        {
          condition: "Primary Diagnosis",
          probability: 45,
          reason: "Most likely based on presenting symptoms and history",
          category: "primary"
        },
        {
          condition: "Secondary Consideration", 
          probability: 25,
          reason: "Alternative diagnosis requiring further evaluation",
          category: "secondary"
        },
        {
          condition: "Rare Condition",
          probability: 20,
          reason: "Less common but important to consider", 
          category: "rare"
        },
        {
          condition: "Rule Out",
          probability: 10,
          reason: "Important differential requiring exclusion",
          category: "rule-out"
        }
      ]
    }

    console.log('✅ [DIFFERENTIAL DIAGNOSIS API] Generated diagnosis:', diagnosis)

    return NextResponse.json({ diagnosis })

  } catch (error) {
    console.error("Error in differential-diagnosis API:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to generate differential diagnosis",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}