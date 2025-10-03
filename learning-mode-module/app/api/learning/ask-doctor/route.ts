import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const { question, context, conversation } = await req.json()

    if (!question || !question.trim()) {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 })
    }

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    // Build conversation history for context
    const conversationHistory = conversation?.map((msg: any) => 
      `${msg.speaker === 'doctor' ? 'Doctor' : 'Patient'}: ${msg.text}`
    ).join('\n') || 'No conversation yet'

    // Build comprehensive patient information
    const patientInfo = `
Patient Demographics:
- Age: ${context?.patientAge || 'Not specified'}
- Gender: ${context?.patientGender || 'Not specified'}  
- Occupation: ${context?.patientOccupation || 'Not specified'}

Clinical Information:
- Specialty: ${context?.specialty || 'General Medicine'}
- Difficulty Level: ${context?.difficulty || 'Intermediate'}
- Chief Complaint: ${context?.chiefComplaint || 'Not specified'}
- Presenting Symptoms: ${context?.symptoms?.join(', ') || 'Not specified'}
- Medical History: ${context?.medicalHistory?.join(', ') || 'Not specified'}

${context?.vitalSigns ? `Vital Signs:
- Blood Pressure: ${context.vitalSigns.bloodPressure || 'Not recorded'}
- Heart Rate: ${context.vitalSigns.heartRate || 'Not recorded'} bpm
- Temperature: ${context.vitalSigns.temperature || 'Not recorded'}
- Respiratory Rate: ${context.vitalSigns.respiratoryRate || 'Not recorded'} /min
- Oxygen Saturation: ${context.vitalSigns.oxygenSaturation || 'Not recorded'}%` : ''}

${context?.physicalExam ? `Physical Examination Findings:
- General: ${context.physicalExam.general || 'Not examined'}
- Cardiovascular: ${context.physicalExam.cardiovascular || 'Not examined'}
- Respiratory: ${context.physicalExam.respiratory || 'Not examined'}
- Abdominal: ${context.physicalExam.abdominal || 'Not examined'}
- Neurological: ${context.physicalExam.neurological || 'Not examined'}` : ''}

${context?.labResults ? `Laboratory Results: ${JSON.stringify(context.labResults)}` : ''}
    `.trim()

    const systemPrompt = `You are an experienced medical doctor conducting a patient interview. A medical student has paused the conversation to ask you a question about your clinical approach.

CURRENT CASE DETAILS:
${patientInfo}

CONVERSATION SO FAR:
${conversationHistory}

STUDENT'S QUESTION: "${question}"

Provide a helpful, educational response that:
1. Directly answers the student's question based on the specific case context
2. References relevant patient information (demographics, symptoms, exam findings, etc.)
3. Explains your clinical reasoning considering the conversation so far
4. Offers specific teaching points relevant to this case and specialty
5. Maintains a supportive, mentoring tone
6. Keeps the response concise but informative (2-4 sentences maximum)

IMPORTANT: Base your response on the actual patient information and conversation history provided. Reference specific details from the case when relevant to the student's question.`

    const { text: response } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: `Based on the case details and conversation history, provide a concise, educational response to: "${question}"`,
      maxTokens: 150,
      temperature: 0.6,
    })

    return NextResponse.json({ response })
  } catch (error) {
    console.error('Error in aREMOVEDdoctor API:', error)
    return NextResponse.json(
      { error: 'Failed to generate doctor response' },
      { status: 500 }
    )
  }
}
