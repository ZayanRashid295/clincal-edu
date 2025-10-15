import { NextRequest, NextResponse } from 'next/server'
import { sampleCases } from '@/lib/data-models'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ caseId: string }> }
) {
  try {
    const { caseId } = await params

    // Find the case in sample cases
    const caseData = sampleCases.find(c => c.id === caseId)

    if (!caseData) {
      return NextResponse.json(
        { 
          success: false, 
          error: "Case not found" 
        },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      case: caseData
    })

  } catch (error) {
    console.error("Error fetching case:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to fetch case",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}


