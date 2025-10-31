import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 [DOCTOR QUESTION API] Starting doctor question generation...')
    const body = await request.json()
    const { currentCase, patientInfo, conversation = [], isConclusion = false, instruction = '' } = body
    const incomingReports = body.reports || []
    const mode = body.mode as ('initial' | 'follow-up' | undefined)
    const isFollowUp = mode === 'follow-up' || body.isFollowUp === true
    const conversationLength = Array.isArray(conversation) ? conversation.length : 0;
    console.log('📋 [DOCTOR QUESTION API] Request data:', { 
      hasCase: !!currentCase,
      reportsCount: Array.isArray(incomingReports) ? incomingReports.length : 0,
      conversationLength: conversationLength,
      isConclusion,
      mode: mode || (body.isFollowUp ? 'follow-up' : 'initial'),
      isFollowUp: isFollowUp
    });
    
    if (isFollowUp && conversationLength < 10) {
      console.warn(`⚠️ [DOCTOR QUESTION API] Follow-up session with low conversation length (${conversationLength}). Expected merged conversation (initial + follow-up).`);
    }

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    // Use reports from request body (sequential flow) - this is our single source of truth
    const effectiveReports = Array.isArray(incomingReports) ? incomingReports : [];
    
    const reportsContextBlock = effectiveReports.length > 0 ? `
EXISTING GENERATED REPORTS (DO NOT REQUEST AGAIN UNLESS NEW FINDINGS NEEDED):
${effectiveReports.map((r: any) => `- ${r.type}: ${r.summary || r.fullReport || ''}`).join('\n')}

Use these reports when reasoning and avoid asking to generate them again unless you explicitly need a follow-up or different modality.
` : ''

    // Build conversation context
    const conversationContext = conversation.map((msg: any) => `${msg.role}: ${msg.content}`).join("\n")
    
    // Handle conclusion generation differently
    if (isConclusion) {
      console.log('🎬 [DOCTOR QUESTION API] Generating conclusion statement...')
      
      const { text } = await generateText({
        model: openai("gpt-4o"),
        system: `You are an experienced doctor who has just completed a comprehensive patient interview.

Patient Profile:
- Name: ${patientInfo?.name || 'Patient'}
- Age: ${patientInfo?.age || 'Unknown'}
- Gender: ${patientInfo?.gender || 'Unknown'}
- Chief Complaint: ${currentCase?.chiefComplaint || 'N/A'}

Full conversation:
${conversationContext}

${instruction || 'You have gathered sufficient clinical information to make a diagnosis. Generate a brief, professional conclusion statement (2-3 sentences) that:'}
- Acknowledges the comprehensive information gathered during the interview
- References specific key symptoms or findings discussed
- Expresses readiness to formulate a clinical assessment
- Maintains an empathetic, professional tone
- Does NOT ask any more questions

Example format: "Thank you for providing such detailed information about [key symptoms]. Based on what you've shared about [relevant findings], I have sufficient clinical data to formulate a comprehensive assessment of your condition. Let me now conclude our consultation with a detailed evaluation."`,
        prompt: `Generate a conclusion statement for this patient interview.`,
        temperature: 0.7,
      })

      const conclusion = text.trim()
      console.log('✅ [DOCTOR QUESTION API] Generated conclusion:', conclusion)
      return NextResponse.json({ question: conclusion })
    }
    
    // Extract what's already been mentioned about reports from conversation
    const mentionedReports = new Set<string>();
    const mentionedFindings = new Set<string>();
    conversation.forEach((msg: any) => {
      if (msg.role === 'doctor' && msg.content) {
        const content = msg.content.toLowerCase();
        // Detect report types mentioned
        ['ct scan', 'ultrasound', 'blood test', 'x-ray', 'mri', 'ekg', 'ecg'].forEach(test => {
          if (content.includes(test)) mentionedReports.add(test);
        });
        // Detect findings mentioned
        ['leukocytosis', 'neutrophilia', 'enlarged appendix', 'inflammatory changes', 'appendicitis'].forEach(finding => {
          if (content.includes(finding)) mentionedFindings.add(finding);
        });
      }
    });

    const mentionedReportsList = Array.from(mentionedReports).join(', ');
    const mentionedFindingsList = Array.from(mentionedFindings).join(', ');

    // Regular question generation
    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      system: `You are an experienced doctor conducting a patient interview for educational purposes. You do NOT know the patient's diagnosis - you must investigate and deduce it through questioning.

Patient Profile:
- Name: ${patientInfo?.name || 'Patient'}
- Age: ${patientInfo?.age || 'Unknown'}
- Gender: ${patientInfo?.gender || 'Unknown'}
- Chief Complaint: ${currentCase?.chiefComplaint || 'N/A'}
- Symptoms: ${(currentCase?.symptoms || []).join(", ")}

${reportsContextBlock}

${isFollowUp ? `FOLLOW-UP VISIT RULES - CRITICAL:
- This is a FOLLOW-UP consultation AFTER test results have been obtained and reviewed.
- The patient has returned WITH their test reports. Your questions MUST focus on discussing these reports and their findings.
- DO NOT ask general history-taking questions that were already covered in the initial consultation.
- Your questions should be REPORT-FOCUSED, such as:
  * Asking about the patient's understanding of the test results
  * Discussing specific findings from the reports (e.g., "I see your CT scan showed X, how do you feel about that?")
  * Asking about symptoms in relation to the test findings
  * Discussing treatment options based on the report results
  * Asking about follow-up concerns related to the reports
- Reference specific report findings when asking questions, but VARY YOUR WORDING and avoid repeating the exact same phrasing.
- Build upon the previous consultation conversation - do NOT repeat questions already asked.
- The conversation length includes BOTH the initial consultation AND this follow-up session.

CRITICAL ANTI-REPETITION RULES:
${mentionedReportsList ? `- You have ALREADY mentioned these tests: ${mentionedReportsList}. Do NOT keep repeating these same test names in every question.` : ''}
${mentionedFindingsList ? `- You have ALREADY mentioned these findings: ${mentionedFindingsList}. Vary how you reference them or move on to discussing treatment/concerns/recovery instead.` : ''}
- Do NOT repeatedly state "I see your CT scan and ultrasound confirm..." - this is repetitive. Reference findings naturally and vary your phrasing.
- Instead of repeating test findings, focus on: patient understanding, concerns, treatment options, recovery expectations, or other aspects of care.
- Each question should ADD NEW VALUE - do not restate what you've already said.
` : ''}

IMPORTANT: You are investigating an unknown condition. Ask questions that help narrow down differential diagnoses and gather diagnostic information. Do not assume you know the diagnosis.

Your task is to ask the next logical question to gather information for diagnosis. Keep the question concise and focused.

CRITICAL QUESTION RULES:
- Ask ONLY ONE question at a time. NEVER ask multiple questions in a single response.
- Do NOT use compound questions like "How do you feel about X, and what are your concerns about Y?"
- Do NOT use questions with multiple parts separated by commas or "and/or"
- Keep it simple: one question, one focus. Wait for the patient's response before asking the next question.
- Example of BAD: "How do you feel about surgery, and what concerns do you have about recovery?"
- Example of GOOD: "How do you feel about proceeding with surgery?"

CRITICAL: Build on the conversation - do NOT repeat questions already asked. Focus on gathering NEW information that will help narrow down the diagnosis.

ANTI-REPETITION GUIDELINES:
- Vary your question structure and phrasing - avoid using the same sentence patterns repeatedly.
- If you've already discussed test results, move on to discussing implications, treatment, patient concerns, or recovery.
- Reference findings naturally without repeating the exact same wording each time.
- Each question should feel fresh and add new clinical value.

Previous conversation (includes any prior session if provided):
${conversationContext}`,
      prompt: isFollowUp 
        ? `Based on the FULL conversation history (initial consultation + follow-up) and the test reports that have been reviewed, ask ONE SINGLE question that DISCUSSES THE REPORT FINDINGS OR MOVES THE CONVERSATION FORWARD.

CRITICAL: Ask ONLY ONE question. Do NOT combine multiple questions with "and" or "or". 

IMPORTANT: ${mentionedReportsList ? `You have already mentioned ${mentionedReportsList}. ` : ''}${mentionedFindingsList ? `You have already discussed ${mentionedFindingsList}. ` : ''}Vary your approach:

- If you've already referenced specific test findings multiple times, focus on treatment options, recovery expectations, patient concerns, or next steps instead.
- If you need to reference reports, use DIFFERENT wording than previous questions (e.g., instead of "I see your CT scan and ultrasound confirm...", try "The imaging results we reviewed show..." or "Based on what we found in your tests...").
- Move the conversation forward - don't keep asking variations of the same question about test results.
- Keep the question concise, natural, and focused on advancing the clinical discussion.
- Ask ONE focused question that the patient can answer directly.

DO NOT ask general history questions. DO NOT ask multiple questions. Keep it to ONE concise, report-focused or treatment-focused question.`
        : `Based on the conversation so far, and considering the existing generated reports (do not request duplicates), what is the next most important SINGLE question to ask this patient to help narrow down the differential diagnosis? 

CRITICAL: Ask ONLY ONE question. Do NOT combine multiple questions.

Ensure your question:
- Is a SINGLE, focused question (not multiple questions)
- Builds on previous questions without repeating them
- Uses varied phrasing and structure
- Focuses on gathering NEW information
- Is concise and focused

Keep it to ONE question only.`,
      temperature: 0.8, // Increased temperature for more variety
    })

    const question = text.trim()
    console.log('✅ [DOCTOR QUESTION API] Generated question:', question)

    return NextResponse.json({ question })
  } catch (error) {
    console.error("Error generating doctor question:", error)
    return NextResponse.json({ error: "Failed to generate doctor question" }, { status: 500 })
  }
}