import { NextRequest, NextResponse } from 'next/server'
import { sampleCases } from '@/lib/data-models'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const caseId = searchParams.get('caseId')

    if (!caseId) {
      return NextResponse.json(
        { 
          success: false, 
          error: "Case ID is required" 
        },
        { status: 400 }
      )
    }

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
      caseData: caseData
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


