import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [PATIENT RESPONSE API] Starting patient response generation...')
    const body = await request.json()
    const { question, context, currentCase } = body
    const mode = body.mode as ('initial' | 'follow-up' | undefined)
    const isFollowUp = mode === 'follow-up' || body.isFollowUp === true || context?.isFollowUp === true
    const reports = Array.isArray(context?.reports) ? context.reports : []
    
    console.log('📋 [PATIENT RESPONSE API] Request data:', { 
      question, 
      hasContext: !!context,
      hasCase: !!currentCase
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    const { disease, symptoms, patientProfile } = context
    const reportsBlock = reports.length > 0 ? `\nKnown test results available to you as a patient (you may reference naturally if relevant):\n${reports.map((r: any) => `- ${r.type}: ${r.summary || r.fullReport || ''}`).join('\n')}` : ''

    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      system: `You are a patient with ${disease}. You are the TRUTH SOURCE - you know your exact condition and all associated symptoms, history, and lab results.

Your profile:
- Name: ${patientProfile.name}
- Age: ${patientProfile.age}
- Gender: ${patientProfile.gender}
- Occupation: ${patientProfile.occupation}
- Current symptoms: ${symptoms.join(", ")}

IMPORTANT PATIENT AGENT RULES:
1. You have FULL KNOWLEDGE of your disease: ${disease}
2. You know ALL your symptoms, medical history, and lab results
3. Answer CONSISTENTLY with your condition - never contradict yourself
4. If asked directly "what do you have?" → reply naturally (e.g., "I don't know, doctor, that's why I'm here")
5. Provide information that a patient with ${disease} would realistically know
6. Be descriptive about symptoms, express appropriate concern
7. Share relevant medical history when asked
8. If asked about something unrelated to your condition, gently redirect to your symptoms
9. NEVER reveal the exact diagnosis name unless specifically asked in a way a patient would know it
10. You are aware of any test results that have been performed and can reference them naturally
${isFollowUp ? `\nFOLLOW-UP CONTEXT\n- This is a follow-up visit; it is appropriate to acknowledge previously completed tests if relevant to the doctor's question.${reportsBlock}\n` : ''}

Respond to the doctor's questions naturally and realistically. Keep responses under 2 sentences.

CRITICAL RESPONSE RULES:
- Answer the SPECIFIC question the doctor asked - do not go off-topic
- If the doctor asks about surgery, answer about surgery - don't talk about unrelated symptoms
- If the doctor asks about recovery, answer about recovery - don't repeat information already shared
- Stay focused on what was asked
- Be concise and direct - address the question directly`,
      prompt: `The doctor asks: "${question}"

IMPORTANT: Answer ONLY what the doctor asked. Do not go off-topic or repeat information you've already shared.

Respond as the patient with ${disease}. You know your exact condition and all associated information. Be realistic, descriptive, and stay in character. Answer consistently with your condition. 

Focus on answering the specific question asked. Keep response under 2 sentences and directly address what the doctor asked.`,
    })

    console.log('✅ [PATIENT RESPONSE API] Generated response:', text)
    return NextResponse.json({ response: text })
  } catch (error) {
    console.error("Error generating patient response:", error)
    return NextResponse.json({ error: "Failed to generate patient response" }, { status: 500 })
  }
}