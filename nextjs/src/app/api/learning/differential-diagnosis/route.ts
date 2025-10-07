import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DIFFERENTIAL DIAGNOSIS API] Starting differential diagnosis generation...')
    const { context, conversation } = await request.json()
    console.log('📋 [DIFFERENTIAL DIAGNOSIS API] Request data:', { context, conversationLength: conversation?.length })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    const { disease, symptoms, patientProfile, conversationHistory } = context
    const conversationText = conversation?.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n') || ''

    const systemPrompt = `You are an experienced medical doctor analyzing a patient case for educational purposes. Generate a differential diagnosis based on the patient's presentation and conversation.

Patient Information:
- Age: ${patientProfile?.age || 'Not specified'}
- Gender: ${patientProfile?.gender || 'Not specified'}
- Chief Complaint: ${symptoms?.join(', ') || 'Not specified'}
- Known Disease: ${disease || 'Unknown'}

Conversation History:
${conversationText}

Generate a differential diagnosis with 4 conditions:
1. Primary Diagnosis (most likely based on symptoms and history)
2. Secondary Consideration (alternative diagnosis requiring further evaluation)
3. Rare Condition (less common but important to consider)
4. Rule Out (important differential requiring exclusion)

For each condition, provide:
- Specific medical condition name
- Probability percentage (realistic based on presentation)
- Clinical reasoning
- Category (primary/secondary/rare/rule-out)

Return ONLY a valid JSON array with this exact structure:
[
  {
    "condition": "Specific Medical Condition Name",
    "probability": 45,
    "reason": "Clinical reasoning based on symptoms and history",
    "category": "primary"
  },
  {
    "condition": "Alternative Condition Name", 
    "probability": 25,
    "reason": "Alternative diagnosis requiring further evaluation",
    "category": "secondary"
  },
  {
    "condition": "Rare Condition Name",
    "probability": 20,
    "reason": "Less common but important to consider",
    "category": "rare"
  },
  {
    "condition": "Rule Out Condition Name",
    "probability": 10,
    "reason": "Important differential requiring exclusion",
    "category": "rule-out"
  }
]

Ensure probabilities sum to 100 and use realistic medical conditions based on the patient's presentation.`

    const { text } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: `Generate a differential diagnosis for this patient case. Focus on realistic medical conditions based on the symptoms and conversation.`,
      maxTokens: 800,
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


