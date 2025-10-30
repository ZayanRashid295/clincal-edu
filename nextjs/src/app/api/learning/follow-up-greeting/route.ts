import { NextRequest, NextResponse } from 'next/server';
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';

export async function POST(request: NextRequest) {
  try {
    console.log('👋 [FOLLOW-UP GREETING API] Starting follow-up greeting generation...');
    
    const { 
      patientInfo,
      soapNote,
      prescription,
      reports,
      previousDiagnosis,
      daysSinceLastVisit = 7
    } = await request.json();
    
    console.log('👋 [FOLLOW-UP GREETING API] Request data:', { 
      patientName: patientInfo?.name,
      hasSOAP: !!soapNote,
      hasPrescription: !!prescription,
      reportsCount: reports?.length || 0,
      diagnosis: previousDiagnosis,
      daysSinceLastVisit
    });

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 });
    }

    // Build reports summary
    const reportsSummary = reports && reports.length > 0
      ? reports.map((r: any) => {
          const reportType = r.type || r.reportType || 'Unknown Test';
          const summary = r.summary || r.impression || 'Results available';
          return `- ${reportType}: ${summary}`;
        }).join('\n')
      : 'No diagnostic tests were performed';

    // Extract key findings from SOAP note if available
    let assessmentSummary = previousDiagnosis || 'Clinical assessment completed';
    if (soapNote) {
      const assessmentMatch = soapNote.match(/\*\*ASSESSMENT:\*\*[\s\S]*?Primary diagnosis[:\s]+(.*?)(?:\n|with|$)/i);
      if (assessmentMatch && assessmentMatch[1]) {
        assessmentSummary = assessmentMatch[1].trim();
      }
    }

    const systemPrompt = `You are an experienced, board-certified physician welcoming back a patient for a follow-up consultation after ${daysSinceLastVisit} days.

PATIENT INFORMATION:
Name: ${patientInfo?.name || 'Patient'}
Age: ${patientInfo?.age || 'Unknown'}
Gender: ${patientInfo?.gender || 'Unknown'}

PREVIOUS VISIT SUMMARY:
Primary Diagnosis: ${assessmentSummary}

TEST RESULTS RECEIVED:
${reportsSummary}

CONTEXT:
During the initial consultation ${daysSinceLastVisit} days ago, you examined the patient and ordered diagnostic tests. The patient has now returned with their test results. You have reviewed all the reports before this follow-up visit.

INSTRUCTIONS:
Generate a warm, professional greeting for this follow-up consultation (2-4 sentences) that:

1. **Welcomes the patient back** - Use their name and acknowledge the time that has passed
2. **Acknowledges receipt and review of results** - Mention that you've reviewed their test results
3. **References specific tests** - Mention 1-2 key tests by name (e.g., "your ECG and blood work")
4. **Sets a collaborative tone** - Indicate you want to discuss the findings together
5. **Maintains appropriate medical professionalism** - Be warm but professional

CRITICAL REQUIREMENTS:
- Keep it natural and conversational (avoid overly formal language)
- Do NOT reveal test results or diagnosis in the greeting (save that for the conversation)
- Do NOT make the patient anxious - maintain a balanced, reassuring tone
- Do NOT use phrases like "I hope you're doing well" (they're here because they're unwell)
- Focus on the purpose: reviewing results and discussing next steps

EXAMPLE GOOD GREETINGS:
- "Welcome back, [Name]. I've had a chance to review your ECG and blood test results from last week. Let's discuss what we found and talk about the next steps for your care."
- "Good to see you again, [Name]. Your test results came in, and I've reviewed your chest X-ray and lab work. I'd like to go over the findings with you today."
- "Hello [Name], thanks for coming back in. I've looked at your MRI and blood panel results. Let's review them together and discuss your treatment plan."

Generate the follow-up greeting now:`;

    const { text: greeting } = await generateText({
      model: openai('gpt-4o'),
      system: systemPrompt,
      prompt: 'Generate a warm, professional follow-up consultation greeting based on the patient information and test results provided.',
      temperature: 0.7, // Slightly higher for natural variation
    });

    console.log('✅ [FOLLOW-UP GREETING API] Greeting generated successfully');
    console.log('📄 [FOLLOW-UP GREETING API] Preview:', greeting.substring(0, 100));

    return NextResponse.json({
      success: true,
      greeting: greeting.trim(),
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ [FOLLOW-UP GREETING API] Error generating greeting:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate follow-up greeting'
    }, { status: 500 });
  }
}


