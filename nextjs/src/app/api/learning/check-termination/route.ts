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
      nurseReport,
      mode,
      isFollowUp
    } = await request.json();
    
    const isFollowUpSession = mode === 'follow-up' || isFollowUp === true;

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 });
    }

    const conversationText = conversationHistory
      ?.map((msg: any) => `${msg.role}: ${msg.content}`)
      .join('\n') || 'No conversation history';

    const followUpContext = isFollowUpSession ? `
FOLLOW-UP SESSION CONTEXT:
- This is a FOLLOW-UP consultation AFTER test results have been reviewed
- The initial consultation has already been completed
- The doctor should discuss test results, treatment options, and patient concerns
- DO NOT require comprehensive history-taking again - that was done in the initial session
- Follow-up sessions are typically SHORTER (3-6 exchanges) and focus on discussing results/treatment
- Terminate when the doctor has adequately discussed the test findings and addressed patient concerns
` : '';

    const systemPrompt = `You are an experienced clinical supervisor evaluating whether a doctor has gathered enough information to make a confident diagnosis.

PATIENT INFORMATION:
- Disease/Condition: ${disease || 'Unknown'}
- Chief Complaint: ${symptoms?.join(', ') || 'Not specified'}
- Patient Profile: ${JSON.stringify(patientProfile || {})}
${isFollowUpSession ? '- Session Type: FOLLOW-UP (test results have been reviewed)' : '- Session Type: INITIAL CONSULTATION'}

CONVERSATION HISTORY:
${conversationText}

NURSE REPORT:
${nurseReport ? JSON.stringify(nurseReport) : 'Not available'}

${isFollowUpSession ? `
FOLLOW-UP SESSION EVALUATION CRITERIA:
1. Has the doctor discussed the test results with the patient?
2. Has the doctor addressed the patient's concerns about the findings?
3. Has the doctor discussed treatment options or next steps?
4. Has the doctor answered the patient's questions about their condition?
5. Is the patient comfortable with the plan moving forward?

Follow-up sessions should be TERMINATED when:
- Test results have been adequately discussed (typically 3-6 exchanges)
- Patient concerns have been addressed
- Treatment plan or next steps have been discussed
- The conversation feels complete and the patient understands their situation

Use LOWER confidence thresholds for follow-up sessions (0.6-0.7 is sufficient vs 0.8+ for initial).
` : `
INITIAL CONSULTATION EVALUATION CRITERIA:
1. Has the doctor obtained a comprehensive history of presenting illness?
2. Has the doctor asked about relevant past medical history?
3. Has the doctor inquired about medications and allergies?
4. Has the doctor explored relevant systems review?
5. Has the doctor asked about social and family history when relevant?
6. Does the doctor have enough information to formulate a differential diagnosis?
7. Has the doctor ruled out red flag conditions?
`}

Respond with a JSON object in this EXACT format:
{
  "shouldTerminate": true/false,
  "diagnosticClarity": "insufficient" | "sufficient" | "complete",
  "reasoning": "Brief explanation of your decision",
  "confidence": 0.0 to 1.0
}

Guidelines:
${isFollowUpSession ? `
- For FOLLOW-UP sessions: Set shouldTerminate to true when test results have been discussed and patient concerns addressed (typically 3-6 exchanges)
- Use confidence threshold of 0.6-0.7 for follow-up sessions (lower than initial consultations)
- diagnosticClarity should be "sufficient" if results have been discussed and patient questions answered
- Follow-up sessions are SHORTER by nature - don't require extensive conversation
` : `
- Set shouldTerminate to true ONLY when the doctor has gathered comprehensive information
- diagnosticClarity should be "complete" if diagnosis can be made with high confidence
- diagnosticClarity should be "sufficient" if enough data exists for working diagnosis
- diagnosticClarity should be "insufficient" if critical information is still missing
- Consider quality over quantity - a focused 6-8 question conversation can be sufficient
- Don't force prolonged conversations if key information has been obtained
`}`;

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
      
      // Adjust confidence threshold for follow-up sessions
      if (isFollowUpSession) {
        // For follow-up, be more lenient - lower threshold
        // If confidence is >= 0.6 and diagnosticClarity is sufficient, allow termination
        if (decision.confidence >= 0.6 && decision.diagnosticClarity === 'sufficient') {
          decision.shouldTerminate = true;
          console.log('✅ [TERMINATION API] Adjusted for follow-up session - allowing termination with lower threshold');
        }
      } else {
        // For initial sessions, require higher confidence (0.75+)
        if (decision.confidence < 0.75 && decision.diagnosticClarity !== 'complete') {
          decision.shouldTerminate = false;
          console.log('✅ [TERMINATION API] Initial session requires higher confidence - continuing conversation');
        }
      }
      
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

