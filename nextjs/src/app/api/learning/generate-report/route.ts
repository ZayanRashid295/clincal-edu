import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('📋 [GENERATE REPORT API] Starting medical report generation...')
    const { 
      requestedReports,
      currentCase,
      patientInfo,
      doctorThought,
      conversationContext
    } = await request.json()
    
    console.log('📋 [GENERATE REPORT API] Request data:', { 
      requestedReportsCount: requestedReports?.length || 0,
      hasCase: !!currentCase,
      patientName: patientInfo?.name,
      hasDoctorThought: !!doctorThought,
      hasConversation: !!conversationContext
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    // Generate reports for each requested test
    const reports = []
    
    for (const testType of requestedReports || []) {
      // Extract relevant conversation context
      const conversationSummary = conversationContext 
        ? conversationContext.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n')
        : 'No conversation history available'

      const { text: reportContent } = await generateText({
        model: openai('gpt-4o'),
        system: `You are an expert medical specialist (radiologist/pathologist/lab specialist) generating professional, test-specific medical reports. Create realistic, clinically accurate reports that follow the standard format and requirements for each specific type of medical test.

PATIENT CONTEXT:
- Name: ${patientInfo?.name || 'Patient'}
- Age: ${patientInfo?.age || 'Unknown'}
- Gender: ${patientInfo?.gender || 'Unknown'}
- Chief Complaint: ${currentCase?.chiefComplaint || 'Not specified'}
- Symptoms: ${(currentCase?.symptoms || []).join(', ') || 'Not specified'}
- Medical History: ${patientInfo?.medicalHistory || 'Not specified'}
- Current Disease: ${currentCase?.disease || 'Under investigation'}

CLINICAL CONTEXT FROM PHYSICIAN:
${doctorThought || 'No clinical notes provided'}

PATIENT INTERACTION HISTORY:
${conversationSummary}

TEST TO GENERATE: **${testType}**

CRITICAL REQUIREMENTS:
1. Generate a PROFESSIONAL, REALISTIC medical report using the standard format for this specific test type
2. Include ALL sections typically found in real ${testType} reports (e.g., for imaging: Clinical Indication, Technique, Findings, Impression; for lab tests: Test Name, Specimen Info, Results with reference ranges, Interpretation; for ECG: Rate, Rhythm, Axis, Intervals, ST/T changes, Interpretation)
3. Base findings on the patient's actual symptoms and clinical presentation
4. Use SPECIFIC, MEASURABLE values (not generic statements)
5. Include realistic abnormalities that correlate with the patient's condition
6. Use proper medical terminology and standard reference ranges
7. CRITICAL: Format ALL section headers AND subheadings with bold markdown (**text**) - EVERY heading must be bold, including main sections and subsections (e.g., **Clinical Indication:**, **Findings:**, **Heart:**, **Lungs:**, etc.)

FORMAT GUIDELINES:
- Use the standard professional format for ${testType} reports as typically seen in real clinical practice
- Include appropriate sections based on test type (imaging reports differ from lab reports, ECG reports, pathology reports, etc.)
- Use bold markdown (**text**) for ALL section headers AND subheadings - every heading must be bold
- Include specific measurements, values, and technical details relevant to the test
- Provide clear clinical interpretation and correlation with patient presentation
- DO NOT use generic templates - make it specific to this patient and test type

EXAMPLES OF TEST-SPECIFIC FORMATS (all section headers must be bold):
- Imaging (CT/MRI/X-ray): **Clinical Indication:**, **Technique:**, **Comparison:**, **Findings:** (with bold subheadings like **Brain:**, **Chest:**, etc.), **Impression:**
- Lab tests: **Specimen Type:**, **Test Results:** (with bold test names), **Critical Values:**, **Interpretation:**
- ECG: **Rate:**, **Rhythm:**, **Axis:**, **Intervals:**, **ST Segment:**, **T Waves:**, **Interpretation:**
- Pathology: **Specimen:**, **Gross Description:**, **Microscopic Findings:**, **Diagnosis:**
- Ultrasound: **Clinical Indication:**, **Technique:**, **Findings:** (with bold organ names), **Measurements:**, **Doppler Findings:**, **Impression:**

CRITICAL: DO NOT INCLUDE THE FOLLOWING PLACEHOLDER FIELDS:
- Date: [Insert Date] or similar date placeholders
- Referring Physician: [Insert Physician Name] or similar physician placeholders
- Facility: [Insert Facility Name] or similar facility placeholders
- Contact Information: [Insert Contact Information] or any contact details
- Signature: [Name of interpreting physician] or any signature fields
- Provider information or credentials
- Any other administrative placeholder fields

Focus ONLY on the clinical content of the report. Generate a complete, professional report appropriate for ${testType}.`,
        prompt: `Generate a comprehensive, clinically accurate ${testType} report for this patient. Use the standard professional format typically used for ${testType} reports in real clinical practice. Base all findings on the patient's symptoms and clinical context. Include specific measurements and correlate with their presentation.`,
        temperature: 0.8,
      })

      // Parse the generated report to extract structured data
      const reportData = parseMedicalReport(reportContent, patientInfo, testType)
      reports.push(reportData)
    }

    console.log('✅ [GENERATE REPORT API] Report generated successfully')

    return NextResponse.json({
      success: true,
      reports: reports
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
  console.log('📄 [PARSE] Processing report content...')
  console.log('📄 [PARSE] Report type:', reportType)
  console.log('📄 [PARSE] Content length:', content.length)
  console.log('📄 [PARSE] Content preview:', content.substring(0, 150))
  
  // Extract a brief summary/impression for quick reference
  // Look for common impression/conclusion/interpretation sections
  const impressionPatterns = [
    /\*\*Impression:\*\*\s*([\s\S]*?)(?=\*\*|$)/i,
    /\*\*Clinical Impression:\*\*\s*([\s\S]*?)(?=\*\*|$)/i,
    /\*\*Interpretation:\*\*\s*([\s\S]*?)(?=\*\*|$)/i,
    /\*\*Conclusion:\*\*\s*([\s\S]*?)(?=\*\*|$)/i,
    /\*\*Diagnosis:\*\*\s*([\s\S]*?)(?=\*\*|$)/i
  ]
  
  let summary = ''
  for (const pattern of impressionPatterns) {
    const match = content.match(pattern)
    if (match && match[1]) {
      summary = match[1].trim().substring(0, 200) // First 200 chars of impression
      console.log('📄 [PARSE] Extracted summary from impression section')
      break
    }
  }
  
  // If no impression section found, use first 200 characters as summary
  if (!summary) {
    const cleanContent = content.replace(/\*\*/g, '').trim()
    summary = cleanContent.substring(0, 200)
    if (cleanContent.length > 200) {
      summary += '...'
    }
    console.log('📄 [PARSE] Using first 200 chars as summary')
  }

  console.log('📄 [PARSE] Summary extracted:', summary.substring(0, 100))

  return {
    type: reportType,
    summary: summary || 'Medical report generated',
    fullReport: content,
    reportContent: content, // Full LLM-generated content with all sections
    timestamp: new Date().toISOString()
  }
}