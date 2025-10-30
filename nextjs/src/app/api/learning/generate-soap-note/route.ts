import { NextRequest, NextResponse } from 'next/server';
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';

export async function POST(request: NextRequest) {
  try {
    console.log('📋 [SOAP NOTE API] Starting SOAP note generation...');
    
    const { 
      patientInfo,
      conversation,
      doctorThoughts,
      differentialDiagnosis,
      currentCase,
      reports
    } = await request.json();
    
    console.log('📋 [SOAP NOTE API] Request data:', { 
      conversationLength: conversation?.length || 0,
      thoughtsCount: doctorThoughts?.length || 0,
      diagnosisCount: differentialDiagnosis?.length || 0,
      reportsCount: reports?.length || 0,
      hasVitals: !!patientInfo?.vitals,
      vitalsData: patientInfo?.vitals
    });

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 });
    }

    // Build conversation summary
    const conversationText = conversation
      ?.map((msg: any) => `${msg.role === 'doctor' ? 'Doctor' : 'Patient'}: ${msg.content}`)
      .join('\n') || 'No conversation history';

    // Build thoughts summary
    const thoughtsSummary = doctorThoughts
      ?.map((t: any) => `- ${t.thought}`)
      .join('\n') || 'No clinical reasoning documented';

    // Build differential diagnosis summary
    const ddxSummary = differentialDiagnosis
      ?.map((dx: any) => `- ${dx.condition}: ${(dx.probability * 100).toFixed(0)}% (${dx.reasoning})`)
      .join('\n') || 'No differential diagnosis available';

    // Build reports summary
    const reportsSummary = reports && reports.length > 0
      ? reports.map((r: any) => `- ${r.type}: ${r.summary || r.impression || 'Report available'}`).join('\n')
      : 'No diagnostic tests performed yet';

    // Format vitals if available
    const vitalsData = patientInfo?.vitals;
    let vitalsText = 'Not documented during this encounter';
    
    if (vitalsData && Object.keys(vitalsData).length > 0) {
      const vitalsList: string[] = [];
      
      // Temperature (various field names)
      const temp = vitalsData.temperature || vitalsData.temp || vitalsData.Temperature;
      if (temp) vitalsList.push(`Temperature: ${temp}`);
      
      // Blood Pressure (various field names)
      const bp = vitalsData.bloodPressure || vitalsData.bp || vitalsData.blood_pressure || vitalsData.BloodPressure;
      if (bp) vitalsList.push(`Blood Pressure: ${bp}`);
      
      // Heart Rate (various field names)
      const hr = vitalsData.heartRate || vitalsData.pulse || vitalsData.heart_rate || vitalsData.HeartRate || vitalsData.Pulse;
      if (hr) vitalsList.push(`Heart Rate: ${hr} bpm`);
      
      // Respiratory Rate (various field names)
      const rr = vitalsData.respiratoryRate || vitalsData.respiratory_rate || vitalsData.RespiratoryRate || vitalsData.respRate;
      if (rr) vitalsList.push(`Respiratory Rate: ${rr} breaths/min`);
      
      // Oxygen Saturation (various field names)
      const o2 = vitalsData.oxygenSaturation || vitalsData.oxygen_saturation || vitalsData.SpO2 || vitalsData.spo2 || vitalsData.o2sat;
      if (o2) vitalsList.push(`Oxygen Saturation: ${o2}`);
      
      // Weight (various field names)
      const weight = vitalsData.weight || vitalsData.Weight;
      if (weight) vitalsList.push(`Weight: ${weight}`);
      
      // Height (various field names)
      const height = vitalsData.height || vitalsData.Height;
      if (height) vitalsList.push(`Height: ${height}`);
      
      // BMI (various field names)
      const bmi = vitalsData.bmi || vitalsData.BMI;
      if (bmi) vitalsList.push(`BMI: ${bmi}`);
      
      if (vitalsList.length > 0) {
        vitalsText = vitalsList.join(', ');
      }
    }
    
    console.log('💉 [SOAP NOTE API] Formatted vitals text:', vitalsText);

    const systemPrompt = `You are an experienced, board-certified physician completing a comprehensive SOAP note for a patient encounter.

PATIENT INFORMATION:
Name: ${patientInfo?.name || 'Patient'}
Age: ${patientInfo?.age || 'Unknown'}
Gender: ${patientInfo?.gender || 'Unknown'}
Occupation: ${patientInfo?.occupation || 'Not specified'}
Allergies: ${patientInfo?.allergies || 'NKDA'}

CHIEF COMPLAINT:
${patientInfo?.chiefComplaint || currentCase?.chiefComplaint || 'Not documented'}

SYMPTOMS:
${Array.isArray(patientInfo?.symptoms) && patientInfo.symptoms.length > 0 
  ? patientInfo.symptoms.join(', ') 
  : 'See conversation for symptoms'}

VITAL SIGNS OBTAINED:
${vitalsText}

CONVERSATION HISTORY:
${conversationText}

CLINICAL REASONING (Doctor's Thoughts):
${thoughtsSummary}

DIFFERENTIAL DIAGNOSIS:
${ddxSummary}

DIAGNOSTIC TESTS PERFORMED:
${reportsSummary}

INSTRUCTIONS:
Generate a comprehensive, professional SOAP note following standard U.S. medical documentation format.

**SOAP NOTE FORMAT (use exactly these headings):**

**SUBJECTIVE:**
- Chief complaint
- History of present illness (HPI) - onset, location, duration, character, aggravating/relieving factors, timing, severity
- Past medical history (PMH)
- Medications
- Allergies
- Social history (as relevant)
- Family history (as relevant)
- Review of systems (ROS) - only pertinent positives and negatives

**OBJECTIVE:**
- Vital signs: USE THE VITAL SIGNS PROVIDED ABOVE. If vitals were documented, include them here. If "Not documented", you may note "Vitals deferred" or estimate based on patient presentation.
- Physical examination findings from conversation
- Pertinent laboratory/diagnostic test results
- Any observable findings mentioned in the conversation

**ASSESSMENT:**
- Primary diagnosis with ICD-10 code (most likely based on presentation)
- Differential diagnoses (list 2-3 alternatives with reasoning)
- Clinical reasoning and synthesis

**PLAN:**
- Diagnostic tests needed (be specific: "ECG", "Chest X-Ray", "Complete Blood Count", "Lipid Profile", etc.)
  * List each test on a new line starting with "- "
  * Use standard medical test names
- Treatment recommendations (medications, dosages, duration)
- Patient education and lifestyle modifications
- Follow-up plan and timeline
- Red flags to watch for

CRITICAL FORMATTING REQUIREMENTS:
1. Use **bold markdown** for ALL section headers and subheadings - EVERY heading must be bold: **SUBJECTIVE:**, **OBJECTIVE:**, **ASSESSMENT:**, **PLAN:**
2. Make subheadings bold too (e.g., **Chief Complaint:**, **Physical Examination:**, **Vital Signs:**, etc.)
3. Write in complete sentences and paragraphs, not bullet points (except in Plan section)
4. Add proper spacing between sections - include 2 blank lines between each major section (SUBJECTIVE, OBJECTIVE, ASSESSMENT, PLAN) for better readability
5. Be specific and detailed - this is a legal medical document
6. Include all relevant information from the conversation
7. In the Plan section, list diagnostic tests clearly so they can be parsed
8. Be realistic and clinically appropriate
9. Do NOT include information not mentioned or implied in the conversation

Generate the SOAP note now:`;

    const { text: soapNote } = await generateText({
      model: openai('gpt-4o'),
      system: systemPrompt,
      prompt: 'Generate a comprehensive SOAP note based on the clinical encounter provided.',
      temperature: 0.5,
    });

    console.log('✅ [SOAP NOTE API] SOAP note generated successfully');
    console.log('📄 [SOAP NOTE API] Preview:', soapNote.substring(0, 200));

    return NextResponse.json({
      success: true,
      soapNote: soapNote,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ [SOAP NOTE API] Error generating SOAP note:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate SOAP note'
    }, { status: 500 });
  }
}



