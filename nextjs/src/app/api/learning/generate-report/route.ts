import { NextRequest, NextResponse } from 'next/server'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'

export async function POST(request: NextRequest) {
  try {
    console.log('📋 [GENERATE REPORT API] Starting medical report generation...')
    const { 
      requestedReports,
      currentCase,
      patientInfo
    } = await request.json()
    
    console.log('📋 [GENERATE REPORT API] Request data:', { 
      requestedReportsCount: requestedReports?.length || 0,
      hasCase: !!currentCase,
      patientName: patientInfo?.name
    })

    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    // Generate reports for each requested test
    const reports = []
    
    for (const testType of requestedReports || []) {
      const { text: reportContent } = await generateText({
        model: openai('gpt-4o-mini'),
        system: `You are a professional medical report generator. Generate highly realistic, test-specific reports that follow medical formatting.

Patient Information:
- Name: ${patientInfo?.name || 'Patient'}
- Age: ${patientInfo?.age || 'Unknown'}
- Gender: ${patientInfo?.gender || 'Unknown'}
- Chief Complaint: ${currentCase?.chiefComplaint || 'Not specified'}
- Symptoms: ${(currentCase?.symptoms || []).join(', ')}

Generate a medical report for: **${testType}**

Follow this structure:
- **Report Title** (e.g., "ELECTROCARDIOGRAM (ECG) REPORT")
- **Patient Details** (name, age, gender, date)
- **Examination Type**
- **Findings**
- **Impression / Interpretation**
- **Remarks** (if applicable)

Ensure:
- ECG reports contain wave interpretations (e.g., "Sinus tachycardia, ST depression in V4-V6")
- Blood Test reports contain parameter tables (e.g., "Hemoglobin: 13.5 g/dL — Normal")
- X-ray reports describe radiological findings (e.g., "No pneumothorax, mild cardiomegaly")
- Use proper medical terminology and formatting.
- Use markdown formatting with **bold** for important findings and measurements.

Generate realistic test results based on the patient's symptoms and clinical context.`,
        prompt: `Generate a comprehensive medical report for ${testType} based on the patient's clinical presentation.`,
        maxTokens: 1000,
        temperature: 0.7,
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
    if (lowerLine.includes('findings') || lowerLine.includes('results') || 
        lowerLine.includes('examination') || lowerLine.includes('technique')) {
      currentSection = 'findings'
    } else if (lowerLine.includes('assessment') || lowerLine.includes('impression') || 
               lowerLine.includes('diagnosis') || lowerLine.includes('interpretation')) {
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
    type: reportType,
    summary: impression.trim() || 'Clinical assessment completed',
    fullReport: content,
    timestamp: new Date().toISOString()
  }
}