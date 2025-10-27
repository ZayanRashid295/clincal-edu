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
        system: `You are an expert radiologist/pathologist/lab specialist generating detailed medical reports. Create highly realistic, test-specific reports with clinically accurate findings.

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

Generate a medical report for: **${testType}**

CRITICAL REQUIREMENTS:
1. Base your findings on the patient's actual symptoms and clinical presentation
2. Generate SPECIFIC, MEASURABLE findings (not generic statements)
3. Include realistic abnormalities that correlate with the patient's condition
4. Use proper medical terminology and reference ranges
5. Make each section distinct and non-repetitive
6. MUST use EXACTLY this format with bold headers

REQUIRED OUTPUT FORMAT (use this EXACT structure):

**Clinical Findings:**

[Write detailed, specific technical findings here]
- For imaging: measurements, densities, locations (e.g., "3.2 cm hyperdense lesion in right frontal lobe")
- For labs: actual values with reference ranges (e.g., "Troponin I: 0.08 ng/mL (Normal: <0.04 ng/mL)")
- For ECG: specific measurements (heart rate, intervals, ST changes)
- Include both normal and abnormal findings
- Use proper medical terminology

**Clinical Impression:**

[Write 2-3 sentence diagnostic interpretation here]
- What the findings mean clinically
- Correlation with patient's symptoms
- Possible diagnoses
- DO NOT repeat the detailed findings

**Recommendations:**

[Write 3-5 numbered specific recommendations here]
1. [Specific action with timeframe]
2. [Follow-up test or consultation]
3. [Additional evaluation]
4. [Treatment consideration]
5. [Lifestyle or monitoring advice]

CRITICAL FORMAT RULES:
- Start each section with EXACTLY: "**Clinical Findings:**" or "**Clinical Impression:**" or "**Recommendations:**"
- Use bold markdown (**text**) for section headers
- Add blank line after each section header
- DO NOT include any other headers or sections
- DO NOT repeat content between sections`,
        prompt: `Generate a comprehensive, clinically accurate ${testType} report that reflects the patient's specific condition and symptoms. Ensure findings are detailed and correlate with their presentation. Use the EXACT format specified with bold headers.`,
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
  console.log('📄 [PARSE] Starting to parse report content...')
  console.log('📄 [PARSE] Content preview:', content.substring(0, 200))
  
  let findings = ''
  let impression = ''
  let recommendations = ''
  
  // Method 1: Split by bold markdown headers (**Section Name:**)
  const boldHeaderPattern = /\*\*(Clinical Findings|Clinical Impression|Recommendations):\*\*/gi
  const matches: RegExpExecArray[] = []
  let match: RegExpExecArray | null
  while ((match = boldHeaderPattern.exec(content)) !== null) {
    matches.push(match)
  }
  
  if (matches.length > 0) {
    console.log('📄 [PARSE] Found bold markdown headers:', matches.length)
    
    for (let i = 0; i < matches.length; i++) {
      const currentMatch = matches[i]
      const sectionName = currentMatch[1].toLowerCase()
      const startIndex = currentMatch.index + currentMatch[0].length
      const endIndex = i < matches.length - 1 ? matches[i + 1].index : content.length
      const sectionContent = content.substring(startIndex, endIndex).trim()
      
      if (sectionName.includes('findings')) {
        findings = sectionContent
        console.log('📄 [PARSE] Extracted findings:', sectionContent.substring(0, 100))
      } else if (sectionName.includes('impression')) {
        impression = sectionContent
        console.log('📄 [PARSE] Extracted impression:', sectionContent.substring(0, 100))
      } else if (sectionName.includes('recommendation')) {
        recommendations = sectionContent
        console.log('📄 [PARSE] Extracted recommendations:', sectionContent.substring(0, 100))
      }
    }
  }
  
  // Method 2: Try regular markdown headers (## or #)
  if (!findings || !impression || !recommendations) {
    console.log('📄 [PARSE] Trying regular markdown headers...')
    const headerPattern = /^#{1,3}\s*\*?\*?(Clinical Findings|Clinical Impression|Recommendations):?\*?\*?$/gim
    const headerMatches: RegExpExecArray[] = []
    let headerMatch: RegExpExecArray | null
    while ((headerMatch = headerPattern.exec(content)) !== null) {
      headerMatches.push(headerMatch)
    }
    
    if (headerMatches.length > 0) {
      console.log('📄 [PARSE] Found regular headers:', headerMatches.length)
      
      for (let i = 0; i < headerMatches.length; i++) {
        const currentMatch = headerMatches[i]
        const sectionName = currentMatch[1].toLowerCase()
        const startIndex = currentMatch.index + currentMatch[0].length
        const endIndex = i < headerMatches.length - 1 ? headerMatches[i + 1].index : content.length
        const sectionContent = content.substring(startIndex, endIndex).trim()
        
        if (sectionName.includes('findings')) {
          findings = sectionContent
        } else if (sectionName.includes('impression')) {
          impression = sectionContent
        } else if (sectionName.includes('recommendation')) {
          recommendations = sectionContent
        }
      }
    }
  }
  
  // Method 3: Line-by-line parsing with section headers
  if (!findings || !impression || !recommendations) {
    console.log('📄 [PARSE] Trying line-by-line parsing...')
    const lines = content.split('\n')
    let currentSection = ''
    
    for (const line of lines) {
      const trimmedLine = line.trim()
      const lowerLine = trimmedLine.toLowerCase()
      
      // Check if this line is a section header
      if (lowerLine.includes('clinical findings') || lowerLine.match(/^\*?\*?findings:?\*?\*?$/i)) {
        currentSection = 'findings'
        console.log('📄 [PARSE] Found findings section header')
        continue
      } else if (lowerLine.includes('clinical impression') || lowerLine.match(/^\*?\*?impression:?\*?\*?$/i)) {
        currentSection = 'impression'
        console.log('📄 [PARSE] Found impression section header')
        continue
      } else if (lowerLine.includes('recommendation')) {
        currentSection = 'recommendations'
        console.log('📄 [PARSE] Found recommendations section header')
        continue
      }
      
      // Add content to current section (skip empty lines and header markers)
      if (currentSection && trimmedLine && !trimmedLine.match(/^#{1,6}\s/)) {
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
  }
  
  // Clean up the content
  findings = findings.trim()
  impression = impression.trim()
  recommendations = recommendations.trim()
  
  console.log('📄 [PARSE] Final extraction results:')
  console.log('  - Findings length:', findings.length)
  console.log('  - Impression length:', impression.length)
  console.log('  - Recommendations length:', recommendations.length)
  
  // Fallback if parsing still failed - try to split content intelligently
  if (!findings || !impression || !recommendations) {
    console.log('⚠️ [PARSE] Parsing failed, using fallback split')
    const contentLength = content.length
    findings = content.substring(0, Math.floor(contentLength * 0.5)).trim()
    impression = content.substring(Math.floor(contentLength * 0.5), Math.floor(contentLength * 0.75)).trim()
    recommendations = content.substring(Math.floor(contentLength * 0.75)).trim()
  }

  return {
    type: reportType,
    summary: impression || 'Clinical assessment completed',
    fullReport: content,
    findings: findings || 'No findings extracted',
    impression: impression || 'Clinical assessment completed',
    recommendations: recommendations || 'Follow-up as clinically indicated',
    timestamp: new Date().toISOString()
  }
}