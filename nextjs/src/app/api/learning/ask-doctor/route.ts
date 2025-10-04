import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    const { question, context, conversation } = await request.json()

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    const conversationContext = conversation.map((msg: any) => `${msg.role}: ${msg.content}`).join("\n")

    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      maxTokens: 300,
      system: `You are an experienced medical educator and doctor. A medical student is observing a patient consultation and has asked you a question.

Provide a clear, educational response that helps the student understand:
1. The medical concepts involved
2. The clinical reasoning
3. How this relates to the diagnosis and treatment

Be encouraging and educational in your response.

Current conversation context:
${conversationContext}`,
      prompt: `The student asks: "${question}"

Provide an educational response about this case.`,
    })

    return NextResponse.json({ response: text })
  } catch (error) {
    console.error("Error answering student question:", error)
    return NextResponse.json({ error: "Failed to answer student question" }, { status: 500 })
  }
}