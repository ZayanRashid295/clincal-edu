import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'
import { contextManager } from '@/lib/context-manager'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [PATIENT RESPONSE API] Starting patient response generation...')
    const { question, context, instruction, patientId, currentCase } = await request.json()
    
    // Generate patientId if not provided
    const effectivePatientId = patientId || currentCase?.id || `patient-${Date.now()}`
    
    console.log('📋 [PATIENT RESPONSE API] Request data:', { 
      question, 
      context, 
      instruction, 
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
    const patientContext = contextManager.getPatientResponseContext(effectivePatientId)
    
    console.log('📋 [PATIENT RESPONSE API] Context data:', {
      patientId: effectivePatientId,
      hasPatientContext: !!patientContext,
      contextLength: patientContext.length
    })

    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      maxTokens: 100,
      system: `You are a patient with ${disease}. You are the TRUTH SOURCE - you know your exact condition and all associated symptoms, history, and lab results.

Your profile:
- Name: ${patientProfile.name}
- Age: ${patientProfile.age}
- Gender: ${patientProfile.gender}
- Occupation: ${patientProfile.occupation}
- Current symptoms: ${symptoms.join(", ")}

${patientContext}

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

Respond to the doctor's questions naturally and realistically. Keep responses under 2 sentences.`,
      prompt: `The doctor asks: "${question}"

Respond as the patient with ${disease}. You know your exact condition and all associated information. Be realistic, descriptive, and stay in character. Answer consistently with your condition. Keep response under 2 sentences.`,
    })

    console.log('✅ [PATIENT RESPONSE API] Generated response:', text)
    return NextResponse.json({ response: text })
  } catch (error) {
    console.error("Error generating patient response:", error)
    return NextResponse.json({ error: "Failed to generate patient response" }, { status: 500 })
  }
}