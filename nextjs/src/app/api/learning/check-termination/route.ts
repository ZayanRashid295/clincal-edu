import { NextRequest, NextResponse } from 'next/server';
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [TERMINATION API] Checking conversation termination...');
    
    const { 
      caseId,
      disease,
      symptoms,
      patientProfile,
      conversationHistory,
      nurseReport
    } = await request.json();

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 });
    }

    const conversationText = conversationHistory
      ?.map((msg: any) => `${msg.role}: ${msg.content}`)
      .join('\n') || 'No conversation history';

    const systemPrompt = `You are an experienced clinical supervisor evaluating whether a doctor has gathered enough information to make a confident diagnosis.

PATIENT INFORMATION:
- Disease/Condition: ${disease || 'Unknown'}
- Chief Complaint: ${symptoms?.join(', ') || 'Not specified'}
- Patient Profile: ${JSON.stringify(patientProfile || {})}

CONVERSATION HISTORY:
${conversationText}

NURSE REPORT:
${nurseReport ? JSON.stringify(nurseReport) : 'Not available'}

EVALUATION CRITERIA:
1. Has the doctor obtained a comprehensive history of presenting illness?
2. Has the doctor asked about relevant past medical history?
3. Has the doctor inquired about medications and allergies?
4. Has the doctor explored relevant systems review?
5. Has the doctor asked about social and family history when relevant?
6. Does the doctor have enough information to formulate a differential diagnosis?
7. Has the doctor ruled out red flag conditions?

Respond with a JSON object in this EXACT format:
{
  "shouldTerminate": true/false,
  "diagnosticClarity": "insufficient" | "sufficient" | "complete",
  "reasoning": "Brief explanation of your decision",
  "confidence": 0.0 to 1.0
}

Guidelines:
- Set shouldTerminate to true ONLY when the doctor has gathered comprehensive information
- diagnosticClarity should be "complete" if diagnosis can be made with high confidence
- diagnosticClarity should be "sufficient" if enough data exists for working diagnosis
- diagnosticClarity should be "insufficient" if critical information is still missing
- Consider quality over quantity - a focused 6-8 question conversation can be sufficient
- Don't force prolonged conversations if key information has been obtained`;

    const { text: rawResponse } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: 'Evaluate whether the conversation should be terminated based on the information gathered.',
      temperature: 0.3,
    });

    console.log('🔍 [TERMINATION API] Raw AI response:', rawResponse);

    // Parse JSON response
    const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const decision = JSON.parse(jsonMatch[0]);
      console.log('✅ [TERMINATION API] Parsed decision:', decision);
      
      return NextResponse.json({
        success: true,
        ...decision
      });
    } else {
      throw new Error('No JSON found in response');
    }
  } catch (error) {
    console.error('❌ [TERMINATION API] Error:', error);
    
    return NextResponse.json({
      success: false,
      shouldTerminate: false,
      diagnosticClarity: "insufficient",
      reasoning: `AI evaluation failed - continuing conversation`,
      confidence: 0.5,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

