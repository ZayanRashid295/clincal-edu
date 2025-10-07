import { NextRequest, NextResponse } from "next/server";
import { aiService } from "@/lib/ai-service";

export async function GET(request: NextRequest) {
  try {
    // Test the AI supervisor with a sample inappropriate question
    const testQuestion = "What's your favorite color?";
    const testContext = {
      disease: "Myocardial Infarction",
      symptoms: ["chest pain", "shortness of breath"],
      patientProfile: {
        name: "John Doe",
        age: 45,
        gender: "Male",
        occupation: "Engineer"
      },
      conversationHistory: [
        {
          role: "doctor",
          content: "What brings you in today?",
          timestamp: new Date().toISOString()
        },
        {
          role: "patient", 
          content: "I've been having chest pain for the past hour",
          timestamp: new Date().toISOString()
        }
      ]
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

