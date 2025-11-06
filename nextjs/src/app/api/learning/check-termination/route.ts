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

    // Count exchanges for follow-up sessions
    const conversationArray = Array.isArray(conversationHistory) ? conversationHistory : [];
    const doctorMessages = conversationArray.filter((msg: any) => msg.role === 'doctor').length;
    const patientMessages = conversationArray.filter((msg: any) => msg.role === 'patient').length;
    const exchanges = Math.min(doctorMessages, patientMessages);
    const totalMessages = conversationArray.length;

    // Enforce minimum exchanges for follow-up sessions before allowing termination
    if (isFollowUpSession && (totalMessages < 6 || exchanges < 3)) {
      console.log(`⏸️ [TERMINATION API] Follow-up session too short: ${totalMessages} messages, ${exchanges} exchanges. Minimum 6 messages (3 exchanges) required.`);
      return NextResponse.json({
        success: true,
        shouldTerminate: false,
        diagnosticClarity: "insufficient",
        reasoning: `Follow-up session needs more exchanges (currently ${exchanges} exchanges, ${totalMessages} messages). Minimum 3 exchanges (6 messages) required for proper discussion of test results and patient concerns.`,
        confidence: 0.3
      });
    }

    const followUpContext = isFollowUpSession ? `
FOLLOW-UP SESSION CONTEXT:
- This is a FOLLOW-UP consultation AFTER test results have been reviewed
- The initial consultation has already been completed
- The doctor should discuss test results, treatment options, and patient concerns
- DO NOT require comprehensive history-taking again - that was done in the initial session
- Follow-up sessions typically require 3-6 exchanges (6-12 messages) to properly discuss results
- Current session: ${exchanges} exchanges, ${totalMessages} messages
- Terminate ONLY when ALL of the following are met:
  1. At least 3 exchanges have occurred (doctor has asked questions, patient has responded)
  2. Test results have been adequately discussed with specific findings referenced
  3. Patient concerns about the findings have been addressed
  4. Treatment options or next steps have been discussed
  5. The patient's questions have been answered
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
Current session status: ${exchanges} exchanges completed, ${totalMessages} total messages

IMPORTANT: Do NOT terminate if fewer than 3 exchanges have occurred (fewer than 6 messages total).

For termination, ALL of the following must be TRUE:
1. At least 3 doctor-patient exchanges have occurred (minimum 6 messages)
2. The doctor has discussed the test results with SPECIFIC findings referenced (e.g., "I see your CT scan showed X...", "Your blood test indicates Y...")
3. The doctor has addressed the patient's concerns about the findings
4. The doctor has discussed treatment options or next steps based on the results
5. The doctor has answered the patient's questions about their condition
6. The patient appears to understand their situation and the plan moving forward

Follow-up sessions should be TERMINATED ONLY when:
- Minimum 3 exchanges (6 messages) have occurred AND
- Test results have been adequately discussed with specific findings AND
- Patient concerns have been addressed AND
- Treatment plan or next steps have been discussed AND
- The conversation feels complete and comprehensive

Do NOT terminate prematurely. Follow-up consultations require substantive discussion of test results, not just a greeting and one response.

Use confidence threshold of 0.95 for follow-up sessions (higher than initial consultations).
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
- For FOLLOW-UP sessions: 
  * REQUIRED: Minimum 3 exchanges (6 messages) must have occurred before considering termination
  * Set shouldTerminate to true ONLY when ALL criteria are met: minimum exchanges completed, test results discussed with specific findings, patient concerns addressed, treatment discussed, and patient questions answered
  * Use confidence threshold of 0.95 for follow-up sessions (higher than initial consultations)
  * diagnosticClarity should be "sufficient" if ALL requirements are met (results discussed, concerns addressed, treatment discussed, questions answered)
  * DO NOT terminate after just a greeting and one patient response - follow-up requires substantive discussion
  * Current session: ${exchanges} exchanges, ${totalMessages} messages - ensure minimum requirements are met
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
        // For follow-up, require:
        // 1. Minimum 3 exchanges (already checked above, but double-check)
        // 2. Confidence >= 0.95
        // 3. Diagnostic clarity is sufficient
        if (exchanges >= 3 && totalMessages >= 6 && decision.confidence >= 0.95 && decision.diagnosticClarity === 'sufficient') {
          decision.shouldTerminate = true;
          console.log(`✅ [TERMINATION API] Follow-up session meets requirements: ${exchanges} exchanges, ${totalMessages} messages, confidence ${decision.confidence}`);
        } else {
          // Even if AI says terminate, enforce minimum requirements
          if (exchanges < 3 || totalMessages < 6) {
            decision.shouldTerminate = false;
            decision.reasoning = `Follow-up session needs more exchanges. Currently ${exchanges} exchanges (${totalMessages} messages). Minimum 3 exchanges (6 messages) required.`;
            decision.confidence = 0.3;
            console.log(`⏸️ [TERMINATION API] Overriding termination decision - minimum exchanges not met: ${exchanges} exchanges, ${totalMessages} messages`);
          } else if (decision.confidence < 0.95 || decision.diagnosticClarity !== 'sufficient') {
            decision.shouldTerminate = false;
            console.log(`⏸️ [TERMINATION API] Follow-up session doesn't meet confidence/clarity threshold: confidence ${decision.confidence}, clarity ${decision.diagnosticClarity}`);
          }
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

