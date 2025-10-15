import { NextRequest, NextResponse } from "next/server";
import { aiService } from "@/lib/ai-service";

export async function GET(request: NextRequest) {
  try {
    // Test the AI supervisor with a sample inappropriate question
    const testQuestion = "What's your favorite color?";
    const testContext = {
      caseId: "test-case-001",
      disease: "Myocardial Infarction",
      diseaseName: "Myocardial Infarction",
      specialty: "Cardiology",
      isRare: false,
      difficulty: "intermediate",
      symptoms: ["chest pain", "shortness of breath"],
      patientProfile: {
        name: "John Doe",
        age: 45,
        gender: "Male",
        occupation: "Engineer"
      },
      conversationHistory: [
        {
          role: "doctor" as const,
          content: "What brings you in today?",
          timestamp: new Date().toISOString()
        },
        {
          role: "patient" as const, 
          content: "I've been having chest pain for the past hour",
          timestamp: new Date().toISOString()
        }
      ],
      history: ["Patient presents with acute chest pain"],
      labs: ["ECG shows ST elevation", "troponins elevated"]
    };

    const evaluation = await aiService.evaluateDoctorQuestion(testQuestion, testContext);

    return NextResponse.json({
      success: true,
      testQuestion,
      evaluation,
      message: "AI Supervisor test completed successfully"
    });
  } catch (error) {
    console.error("AI Supervisor test error:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error",
        message: "AI Supervisor test failed"
      },
      { status: 500 }
    );
  }
}

