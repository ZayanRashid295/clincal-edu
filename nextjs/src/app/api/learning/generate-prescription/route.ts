import { NextRequest, NextResponse } from 'next/server';
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';

export async function POST(request: NextRequest) {
  try {
    console.log('💊 [PRESCRIPTION API] Starting prescription generation...');
    
    const { 
      patientInfo,
      soapNote,
      diagnosis,
      currentCase
    } = await request.json();
    
    console.log('💊 [PRESCRIPTION API] Request data:', { 
      hasSOAP: !!soapNote,
      diagnosis: diagnosis,
      patientName: patientInfo?.name
    });

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 });
    }

    const systemPrompt = `You are an experienced, board-certified physician writing a prescription for a patient.

PATIENT INFORMATION:
Name: ${patientInfo?.name || 'Patient'}
Age: ${patientInfo?.age || 'Unknown'}
Gender: ${patientInfo?.gender || 'Unknown'}
Weight: ${patientInfo?.weight || 'Not specified'}
Allergies: ${patientInfo?.allergies || 'NKDA (No Known Drug Allergies)'}

PRIMARY DIAGNOSIS:
${diagnosis || 'Based on clinical assessment'}

SOAP NOTE REFERENCE:
${soapNote || 'Not available'}

INSTRUCTIONS:
Generate a professional, realistic prescription following standard U.S. medical prescription format.

**PRESCRIPTION FORMAT (use exactly these sections):**

**PATIENT INFORMATION**
Name: [Full name]
Age: [Age] years
Gender: [Gender]
Allergies: [List or NKDA]

**DIAGNOSIS**
[Primary diagnosis with ICD-10 code]

**MEDICATIONS PRESCRIBED**

For each medication, use this format:
Rx: [Drug name - Generic (Brand)]
Dosage: [Specific dose] [Route]
Frequency: [How often]
Duration: [How long]
Quantity: [Number of pills/units]
Refills: [Number]
Special Instructions: [Any specific guidance]

[Add 1-4 medications as clinically appropriate]

**NON-PHARMACOLOGICAL RECOMMENDATIONS**
- [Lifestyle modifications]
- [Diet recommendations]
- [Activity restrictions or recommendations]
- [Home care instructions]

**FOLLOW-UP**
- [When to return]
- [What to monitor]
- [When to seek immediate care]

**WARNINGS AND PRECAUTIONS**
- [Important side effects to watch for]
- [Drug interactions to avoid]
- [Activities to avoid]

CRITICAL REQUIREMENTS:
1. Use **bold markdown** for ALL section headers and subheadings - EVERY heading must be bold (e.g., **PATIENT INFORMATION**, **DIAGNOSIS**, **MEDICATIONS PRESCRIBED**, **Rx:**, etc.)
2. Be clinically appropriate - doses, frequencies, and durations must be realistic
3. Include generic names with brand names in parentheses
4. Specify route of administration (PO, IV, IM, topical, etc.)
5. Include appropriate warnings and precautions
6. Do NOT prescribe controlled substances without clear indication
7. Consider patient age, weight, and any mentioned allergies
8. Keep it concise but complete - this is a legal medical document
9. Only prescribe medications that are indicated for the diagnosis

Generate the prescription now:`;

    const { text: prescription } = await generateText({
      model: openai('gpt-4o'),
      system: systemPrompt,
      prompt: 'Generate a comprehensive, clinically appropriate prescription based on the patient information and diagnosis.',
      temperature: 0.4,
    });

    console.log('✅ [PRESCRIPTION API] Prescription generated successfully');
    console.log('📄 [PRESCRIPTION API] Preview:', prescription.substring(0, 200));

    return NextResponse.json({
      success: true,
      prescription: prescription,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ [PRESCRIPTION API] Error generating prescription:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate prescription'
    }, { status: 500 });
  }
}



