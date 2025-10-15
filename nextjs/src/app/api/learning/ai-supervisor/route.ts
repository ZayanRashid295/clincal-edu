import { NextRequest, NextResponse } from "next/server";
import { aiService } from "@/lib/ai-service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { question, role, context } = body;

    if (!question || !role || !context) {
      return NextResponse.json(
        { error: "Missing required fields: question, role, context" },
        { status: 400 }
      );
    }

    let evaluation;
    
    if (role === "doctor") {
      evaluation = await aiService.evaluateDoctorQuestion(question, context);
    } else if (role === "student") {
      evaluation = await aiService.evaluateStudentQuestion(question, context);
    } else {
      return NextResponse.json(
        { error: "Invalid role. Must be 'doctor' or 'student'" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      evaluation,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error in AI supervisor evaluation:", error);
    return NextResponse.json(
      { error: "Failed to evaluate question" },
      { status: 500 }
    );
  }
}

