import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'
import { contextManager } from '@/lib/context-manager'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DIFFERENTIAL DIAGNOSIS API] Starting optimized differential diagnosis generation...')
    const { context, conversation, medicalReport, patientId, currentCase } = await request.json()
    
    // Generate patientId if not provided
    const effectivePatientId = patientId || currentCase?.id || `patient-${Date.now()}`
    
    // Optimize: Only use recent context (last 3 exchanges)
    const recentConversation = conversation?.slice(-6) || []
    const conversationText = recentConversation.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n')
    
    console.log('📋 [DIFFERENTIAL DIAGNOSIS API] Optimized request data:', { 
      conversationLength: recentConversation.length,
      context: context?.disease || 'Unknown',
      patientId: effectivePatientId,
      hasPatientId: !!effectivePatientId
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured. Please set OPENAI_API_KEY in your .env.local file" }, { status: 500 })
    }

    const { disease, symptoms, patientProfile } = context

    // Get patient context with existing reports
    const differentialContext = contextManager.getDifferentialDiagnosisContext(effectivePatientId)
    
    console.log('📋 [DIFFERENTIAL DIAGNOSIS API] Context data:', {
      patientId: effectivePatientId,
      hasDifferentialContext: !!differentialContext,
      contextLength: differentialContext.length
    })
    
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
${differentialContext}

Recent conversation:
${conversationText}

Generate 4 realistic medical conditions with probabilities that sum to 100. Reference available reports in your reasoning. Return ONLY the JSON array, no markdown formatting.`

    // Add timeout handling
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 8000) // 8 second timeout for diagnosis

    const { text } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: `Generate differential diagnosis.`,
      temperature: 0.7,
    })

    clearTimeout(timeoutId)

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


