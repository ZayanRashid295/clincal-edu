import { NextRequest, NextResponse } from 'next/server'
import { nurseReportService } from '@/lib/nurse-report-service'

export async function POST(request: NextRequest) {
  console.log("🔍 [NURSE REPORT API] Starting nurse report generation...")
  
  try {
    const body = await request.json()
    const { medicalCase, mode = "learning" } = body

    console.log("📋 [NURSE REPORT API] Request data:")
    console.log("- Mode:", mode)
    console.log("- Medical Case ID:", medicalCase?.id)
    console.log("- Disease:", medicalCase?.diseaseName)
    console.log("- Specialty:", medicalCase?.specialty)
    console.log("- Difficulty:", medicalCase?.difficulty)
    console.log("- Patient:", medicalCase?.patientProfile?.name, medicalCase?.patientProfile?.age, medicalCase?.patientProfile?.gender)
    console.log("- Symptoms:", medicalCase?.symptoms)
    console.log("- History:", medicalCase?.history)

    if (!medicalCase) {
      console.error("❌ [NURSE REPORT API] No medical case data provided")
      return NextResponse.json(
        { 
          success: false, 
          error: "Medical case data is required" 
        },
        { status: 400 }
      )
    }

    console.log("🤖 [NURSE REPORT API] Calling LLM service...")
    const startTime = Date.now()
    
    // Generate nurse report using the LLM-based service
    const nurseReportData = await nurseReportService.generateNurseReport(medicalCase, mode)
    
    const endTime = Date.now()
    const duration = endTime - startTime
    
    console.log("✅ [NURSE REPORT API] LLM generation completed!")
    console.log("- Duration:", duration + "ms")
    console.log("- Clinical Notes Length:", nurseReportData?.clinicalNotes?.length || 0)
    console.log("- Initial Assessment Length:", nurseReportData?.initialAssessment?.length || 0)
    console.log("- Practice Guidelines Length:", nurseReportData?.practiceGuidelines?.length || 0)
    console.log("- Vital Signs:", nurseReportData?.vitalSigns)
    
    console.log("📝 [NURSE REPORT API] Generated Clinical Notes Preview:")
    console.log(nurseReportData?.clinicalNotes?.substring(0, 200) + "...")
    
    console.log("🎯 [NURSE REPORT API] Generated Initial Assessment Preview:")
    console.log(nurseReportData?.initialAssessment?.substring(0, 200) + "...")

    return NextResponse.json({
      success: true,
      nurseReport: nurseReportData,
      message: "Nurse report generated successfully"
    })

  } catch (error) {
    console.error("❌ [NURSE REPORT API] Error generating nurse report:")
    console.error("- Error Type:", error instanceof Error ? error.constructor.name : typeof error)
    console.error("- Error Message:", error instanceof Error ? error.message : String(error))
    console.error("- Error Stack:", error instanceof Error ? error.stack : 'N/A')
    
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to generate nurse report",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
