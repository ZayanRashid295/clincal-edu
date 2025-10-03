import { type NextRequest, NextResponse } from "next/server"
import { caseGenerationService } from "@/lib/case-generation-service"
import { llmCaseGenerationService } from "@/lib/llm-case-generation-service"

export async function POST(request: NextRequest) {
  try {
    const { 
      count = 1, 
      specialty, 
      difficulty, 
      forceRare, 
      rareProbability,
      caseType,
      caseId,
      useLLM = true
    }: {
      count?: number
      specialty?: string
      difficulty?: "beginner" | "intermediate" | "advanced"
      forceRare?: boolean
      rareProbability?: number
      caseType?: "emergency" | "outpatient" | "chronic"
      caseId?: string
      useLLM?: boolean
    } = await request.json()

    console.log('Generating cases with options:', {
      count,
      specialty,
      difficulty,
      forceRare,
      rareProbability,
      caseType,
      useLLM
    })

    let cases
    if (useLLM) {
      // Use LLM for high-quality case generation
      cases = await llmCaseGenerationService.generateLLMCases(count, {
        specialty,
        difficulty,
        forceRare,
        caseType
      })
    } else {
      // Use traditional case generation only when explicitly requested
      cases = caseGenerationService.generateCases(count, {
        specialty,
        difficulty,
        forceRare,
        rareProbability,
        caseType
      })
    }

    console.log(`Successfully generated ${cases.length} cases`)

    return NextResponse.json({ cases })
  } catch (error) {
    console.error("Error generating cases:", error)
    return NextResponse.json(
      { 
        error: "Failed to generate cases",
        details: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined
      }, 
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'Case generation API endpoint',
    methods: ['POST'],
    description: 'Generate medical cases using LLM'
  })
}
