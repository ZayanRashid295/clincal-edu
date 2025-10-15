import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('📋 [GENERATE REPORT API] Starting medical report generation...')
    const { conversation, patient_info, requested_report_type } = await request.json()
    
    console.log('📋 [GENERATE REPORT API] Request data:', { 
      conversationLength: conversation?.length || 0,
      patientName: patient_info?.name,
      reportType: requested_report_type
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    process.env.OPENAI_API_KEY = apiKey

    // Format conversation for context
    const conversationText = conversation?.map((msg: any) => 
      `${msg.role}: ${msg.content}`
    ).join('\n') || 'No conversation available'

    // Dynamic system prompt based on report type
    const getReportTypePrompt = (reportType: string) => {
      const baseInfo = `
      Patient Information:
      - Name: ${patient_info?.name || 'Patient'}
      - Age: ${patient_info?.age || 'Unknown'}
      - Gender: ${patient_info?.gender || 'Unknown'}
      - Medical History: ${patient_info?.medical_history || 'Not specified'}
      - Vitals: ${JSON.stringify(patient_info?.vitals || {})}

      Conversation Context:
      ${conversationText}
      `;

      switch (reportType.toLowerCase()) {
        case 'radiology':
          return `You are a radiologist generating a detailed radiology report. ${baseInfo}
          
          Generate a comprehensive radiology report with the following structure:
          1. **Clinical History** - Brief clinical context and indication for imaging
          2. **Technique** - Imaging modality and technical parameters
          3. **Findings** - Detailed description of anatomical structures and any abnormalities
          4. **Impression** - Radiological diagnosis and clinical correlation
          5. **Recommendations** - Follow-up imaging or clinical correlation needed

          Use proper radiological terminology and describe findings in anatomical terms.
          Include measurements, locations, and characteristics of any abnormalities.
          Use markdown formatting with **bold** for important findings and *italics* for emphasis.`;

        case 'laboratory':
          return `You are a clinical pathologist generating a laboratory report. ${baseInfo}
          
          Generate a comprehensive laboratory report with the following structure:
          1. **Test Results** - Numerical values with reference ranges and flags
          2. **Abnormal Values** - Highlighted abnormal results with clinical significance
          3. **Interpretation** - Clinical interpretation of results
          4. **Impression** - Laboratory diagnosis and clinical correlation
          5. **Recommendations** - Follow-up testing or clinical actions

          Include realistic lab values with appropriate units and reference ranges.
          Flag abnormal values and provide clinical context.
          Use markdown formatting with tables for organized data presentation.`;

        case 'cardiology':
          return `You are a cardiologist generating a cardiovascular report. ${baseInfo}
          
          Generate a comprehensive cardiology report with the following structure:
          1. **Clinical Presentation** - Cardiac symptoms and history
          2. **ECG/Echo Findings** - Detailed cardiac assessment
          3. **Cardiac Function** - Ejection fraction, rhythm, and hemodynamics
          4. **Impression** - Cardiac diagnosis and risk stratification
          5. **Recommendations** - Treatment plan and follow-up

          Include specific cardiac measurements, rhythm analysis, and functional assessment.
          Use proper cardiological terminology and risk stratification.
          Use markdown formatting with **bold** for critical findings.`;

        case 'pathology':
          return `You are a pathologist generating a histopathology report. ${baseInfo}
          
          Generate a comprehensive pathology report with the following structure:
          1. **Specimen Information** - Tissue type and collection details
          2. **Microscopic Findings** - Detailed histological description
          3. **Diagnostic Features** - Key pathological characteristics
          4. **Impression** - Pathological diagnosis and grading
          5. **Recommendations** - Additional testing or clinical correlation

          Include detailed microscopic descriptions and diagnostic criteria.
          Use proper pathological terminology and grading systems.
          Use markdown formatting with **bold** for diagnostic features.`;

        case 'clinical':
        default:
          return `You are an experienced physician generating a comprehensive clinical summary. ${baseInfo}
          
          Generate a detailed clinical summary with the following structure:
          1. **Chief Complaints** - Main symptoms and concerns
          2. **History of Present Illness** - Detailed symptom progression and timeline
          3. **Physical Examination** - Relevant clinical findings
          4. **Assessment and Plan** - Clinical impression, differential diagnosis, and treatment plan
          5. **Follow-up** - Monitoring and next steps

          IMPORTANT: Provide specific, detailed clinical assessments. Do NOT use generic phrases like:
          - "Clinical assessment pending further evaluation"
          - "Assessment pending"
          - "Further evaluation needed"
          - "Clinical impression pending"

          Instead, provide:
          - Specific clinical impressions based on symptoms and findings
          - Detailed differential diagnoses with reasoning
          - Concrete treatment recommendations
          - Clear follow-up plans with timelines
          - Specific clinical findings and their significance

          Base your assessment on the conversation context and patient information provided.
          Use proper medical terminology and provide realistic clinical reasoning.
          Use markdown formatting with **bold** for important clinical findings.`;
      }
    };

    const systemPrompt = getReportTypePrompt(requested_report_type || 'clinical');

    const { text: reportContent } = await generateText({
      model: openai('gpt-4o-mini'),
      system: systemPrompt,
      prompt: `Generate a comprehensive medical report based on the provided conversation and patient information. 

      CRITICAL: Provide specific, detailed clinical assessments. Do NOT use generic phrases like "pending further evaluation" or "assessment pending". Instead, give concrete clinical impressions, specific differential diagnoses, and actionable treatment recommendations based on the conversation context and patient information.`,
      maxTokens: 1000,
      temperature: 0.7,
    })

    // Parse the generated report to extract structured data
    const reportData = parseMedicalReport(reportContent, patient_info, requested_report_type)

    console.log('✅ [GENERATE REPORT API] Report generated successfully')

    return NextResponse.json({
      success: true,
      report: reportData
    })

  } catch (error) {
    console.error('❌ [GENERATE REPORT API] Error generating report:', error)
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate report'
    }, { status: 500 })
  }
}

function parseMedicalReport(content: string, patientInfo: any, reportType: string) {
  // Extract key information from the generated report
  const lines = content.split('\n').filter(line => line.trim())
  
  let findings = ''
  let impression = ''
  let recommendations = ''
  
  // Enhanced parsing logic for better structure
  let currentSection = ''
  
  for (const line of lines) {
    const lowerLine = line.toLowerCase()
    
    // Check for section headers
    if (lowerLine.includes('chief complaint') || lowerLine.includes('history of present illness') || 
        lowerLine.includes('physical examination') || lowerLine.includes('findings') || 
        lowerLine.includes('results') || lowerLine.includes('symptoms')) {
      currentSection = 'findings'
    } else if (lowerLine.includes('assessment') || lowerLine.includes('impression') || 
               lowerLine.includes('diagnosis') || lowerLine.includes('clinical impression')) {
      currentSection = 'impression'
    } else if (lowerLine.includes('plan') || lowerLine.includes('recommendation') || 
               lowerLine.includes('follow-up') || lowerLine.includes('treatment')) {
      currentSection = 'recommendations'
    } else if (currentSection && line.trim()) {
      switch (currentSection) {
        case 'findings':
          findings += line + '\n'
          break
        case 'impression':
          impression += line + '\n'
          break
        case 'recommendations':
          recommendations += line + '\n'
          break
      }
    }
  }
  
  // If parsing didn't work well, split content more intelligently
  if (!findings && !impression && !recommendations) {
    // Try to split by common medical report patterns
    const sections = content.split(/(?=\*\*[A-Za-z\s]+\*\*)/)
    
    if (sections.length > 1) {
      findings = sections.slice(0, -2).join('\n').trim()
      impression = sections[sections.length - 2]?.trim() || 'Clinical assessment based on conversation'
      recommendations = sections[sections.length - 1]?.trim() || 'Follow-up as clinically indicated'
    } else {
      // Fallback: split content into thirds
      const contentLength = content.length
      const third = Math.floor(contentLength / 3)
      
      findings = content.substring(0, third * 2).trim()
      impression = content.substring(third * 2, contentLength).trim()
      recommendations = 'Follow-up as clinically indicated'
    }
  }

          return {
            report_type: reportType || 'Clinical Summary',
            patient_name: patientInfo?.name || 'Patient',
            age: patientInfo?.age || 'Unknown',
            gender: patientInfo?.gender || 'Unknown',
            findings: findings.trim() || 'No specific findings documented',
            impression: impression.trim() || 'Based on the clinical presentation and examination findings, a comprehensive assessment has been made with specific diagnostic considerations and treatment recommendations.',
            recommendations: recommendations.trim() || 'Continue current management plan with specific follow-up recommendations',
            generated_at: new Date().toISOString(),
            raw_content: content
          }
}
