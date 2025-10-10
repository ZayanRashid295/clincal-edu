import { MedicalCase } from "./data-models"
import { generateText } from "ai"
import { openai } from "@ai-sdk/openai"

export interface NurseReportData {
  clinicalNotes: string
  initialAssessment: string
  practiceGuidelines: string
  vitalSigns: {
    bloodPressure: string
    heartRate: number
    temperature: string
    respiratoryRate: number
    oxygenSaturation: number
  }
}

class NurseReportService {
  private checkAPIKey(): void {
    // Hardcoded API key for development
    const apiKey = "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    if (!apiKey) {
      throw new Error("OpenAI API key not configured")
    }
    process.env.OPENAI_API_KEY = apiKey
  }

  async generateNurseReport(medicalCase: MedicalCase, mode: "learning" | "practice"): Promise<NurseReportData> {
    console.log("🏥 [NURSE REPORT SERVICE] Starting LLM generation...")
    console.log("📊 [NURSE REPORT SERVICE] Case details:")
    console.log("- Patient:", medicalCase.patientProfile.name, medicalCase.patientProfile.age, medicalCase.patientProfile.gender)
    console.log("- Disease:", medicalCase.diseaseName)
    console.log("- Specialty:", medicalCase.specialty)
    console.log("- Difficulty:", medicalCase.difficulty)
    console.log("- Mode:", mode)
    
    this.checkAPIKey()

    try {
      console.log("🤖 [NURSE REPORT SERVICE] Calling OpenAI GPT-4o...")
      const llmStartTime = Date.now()
      
      const { text } = await generateText({
        model: openai("gpt-4o"),
        system: `You are an experienced registered nurse with 15+ years of clinical experience creating comprehensive nursing reports. You excel at documenting patient assessments with clinical accuracy and attention to detail.

Your task is to create a detailed nursing report based on the actual medical case data provided. This report will be used by medical students as their initial patient information.

CRITICAL REQUIREMENTS:
- Use the ACTUAL case data provided (symptoms, patient profile, vital signs, etc.)
- Generate realistic clinical notes based on the specific condition
- Create appropriate vital signs that match the patient's condition
- Include relevant nursing assessments and observations
- Make the report clinically accurate and educational
- Ensure consistency with the case data

Respond in this EXACT JSON format:
{
  "clinicalNotes": "Detailed nursing assessment notes based on the actual case",
  "initialAssessment": "Specific initial assessment based on the patient's condition",
  "practiceGuidelines": "Mode-specific guidelines for the student",
  "chiefComplaint": "Primary complaint as reported by the patient",
  "vitalSigns": {
    "bloodPressure": "realistic_BP_for_condition",
    "heartRate": realistic_HR_number,
    "temperature": "realistic_temp_for_condition", 
    "respiratoryRate": realistic_RR_number,
    "oxygenSaturation": realistic_SpO2_number
  }
}`,
        prompt: `Generate a comprehensive nursing report for this medical case:

**PATIENT INFORMATION:**
- Name: ${medicalCase.patientProfile.name}
- Age: ${medicalCase.patientProfile.age} years old
- Gender: ${medicalCase.patientProfile.gender}
- Occupation: ${medicalCase.patientProfile.occupation}

**CASE DETAILS:**
- Disease: ${medicalCase.diseaseName}
- Specialty: ${medicalCase.specialty}
- Difficulty: ${medicalCase.difficulty}
- Rare Disease: ${medicalCase.isRare ? "Yes" : "No"}
- Symptoms: ${Array.isArray(medicalCase.symptoms) ? medicalCase.symptoms.join(", ") : medicalCase.symptoms || "Various symptoms"}
- Medical History: ${Array.isArray(medicalCase.history) ? medicalCase.history.join(", ") : medicalCase.history || "No significant medical history"}

**AVAILABLE CLINICAL DATA:**
- Lab Results: ${JSON.stringify(medicalCase.labs)}
- Vital Signs: ${medicalCase.vitalSigns ? JSON.stringify(medicalCase.vitalSigns) : "Not provided"}
- Physical Exam: ${medicalCase.physicalExam ? JSON.stringify(medicalCase.physicalExam) : "Not provided"}

**MODE:** ${mode.toUpperCase()}

Generate a realistic nursing report that:
1. Uses the actual patient data and condition
2. Creates appropriate vital signs for this specific condition
3. Includes relevant clinical observations
4. Provides mode-specific guidance for the student
5. Maintains clinical accuracy and educational value

Make the report detailed, professional, and consistent with the case data.`,
      })

      const llmEndTime = Date.now()
      const llmDuration = llmEndTime - llmStartTime
      
      console.log("✅ [NURSE REPORT SERVICE] LLM response received!")
      console.log("- LLM Duration:", llmDuration + "ms")
      console.log("- Response Length:", text.length + " characters")
      console.log("📝 [NURSE REPORT SERVICE] Raw LLM Response Preview:")
      console.log(text.substring(0, 300) + "...")

      // Parse the JSON response
      let cleanedText = text.trim()
      
      // Remove markdown code blocks if present
      cleanedText = cleanedText.replace(/```json|```/g, '').trim()
      
      console.log("🔧 [NURSE REPORT SERVICE] Parsing JSON response...")
      console.log("- Cleaned text length:", cleanedText.length)
      
      const reportData = JSON.parse(cleanedText)
      
      console.log("✅ [NURSE REPORT SERVICE] JSON parsed successfully!")
      console.log("- Clinical Notes:", reportData.clinicalNotes ? "✅ Present" : "❌ Missing")
      console.log("- Initial Assessment:", reportData.initialAssessment ? "✅ Present" : "❌ Missing")
      console.log("- Practice Guidelines:", reportData.practiceGuidelines ? "✅ Present" : "❌ Missing")
      console.log("- Vital Signs:", reportData.vitalSigns ? "✅ Present" : "❌ Missing")
      
      // Validate required fields
      if (!reportData.clinicalNotes || !reportData.initialAssessment || !reportData.vitalSigns || !reportData.chiefComplaint) {
        console.error("❌ [NURSE REPORT SERVICE] Invalid nurse report data structure")
        throw new Error("Invalid nurse report data structure")
      }

      console.log("🎯 [NURSE REPORT SERVICE] Final report data:")
      console.log("- Clinical Notes Length:", reportData.clinicalNotes.length)
      console.log("- Initial Assessment Length:", reportData.initialAssessment.length)
      console.log("- Practice Guidelines Length:", reportData.practiceGuidelines.length)
      console.log("- Vital Signs:", JSON.stringify(reportData.vitalSigns))

      return reportData
    } catch (error) {
      console.error("❌ [NURSE REPORT SERVICE] Error generating nurse report:")
      console.error("- Error Type:", error?.constructor?.name)
      console.error("- Error Message:", error?.message)
      console.error("- Falling back to generated report...")
      
      // Return fallback data based on the case
      return this.generateFallbackReport(medicalCase, mode)
    }
  }

  private generateFallbackReport(medicalCase: MedicalCase, mode: "learning" | "practice"): NurseReportData {
    console.log("🔄 [NURSE REPORT SERVICE] Generating fallback report...")
    
    // Generate realistic vital signs based on the condition
    const vitalSigns = this.generateRealisticVitalSigns(medicalCase)
    
    console.log("📊 [NURSE REPORT SERVICE] Generated vital signs:", vitalSigns)
    
    const fallbackReport = {
      clinicalNotes: `• Patient arrived via ${medicalCase.specialty.toLowerCase().includes('emergency') ? 'emergency department' : 'outpatient clinic'}
• Initial assessment completed by nursing staff
• Patient is alert and oriented x3 (person, place, time)
• Vital signs: BP ${vitalSigns.bloodPressure}, HR ${vitalSigns.heartRate}, RR ${vitalSigns.respiratoryRate}, Temp ${vitalSigns.temperature}
• Patient presents with: ${Array.isArray(medicalCase.symptoms) ? medicalCase.symptoms.slice(0, 3).join(", ") : "various symptoms"}
• No immediate life-threatening conditions observed
• Patient appears comfortable at rest
• Ready for physician evaluation`,
      initialAssessment: `• Patient reports ${Array.isArray(medicalCase.symptoms) && medicalCase.symptoms.length > 0 ? medicalCase.symptoms[0] : "symptoms"}
• Onset: ${this.getOnsetDescription(medicalCase.difficulty)}
• Severity: ${this.getSeverityDescription(medicalCase.difficulty)}
• Associated symptoms: ${Array.isArray(medicalCase.symptoms) ? medicalCase.symptoms.slice(1, 3).join(", ") : "Various symptoms"}
• No known drug allergies
• Previous medical history: ${Array.isArray(medicalCase.history) ? medicalCase.history.slice(0, 2).join(", ") : medicalCase.history || "Requires further evaluation"}`,
      practiceGuidelines: mode === "learning" 
        ? `• This is a learning session - take your time to think through your approach
• Focus on developing your clinical reasoning skills
• Ask questions systematically and build your differential diagnosis
• No time pressure - learn at your own pace
• Use this opportunity to practice patient communication
• Review your performance after completing the case`
        : `• This is a practice session - take your time to think through your approach
• Focus on developing your clinical reasoning skills
• Ask questions systematically and build your differential diagnosis
• No time pressure - learn at your own pace
• Use this opportunity to practice patient communication
• Review your performance after completing the case`,
      vitalSigns
    }
    
    console.log("✅ [NURSE REPORT SERVICE] Fallback report generated:")
    console.log("- Clinical Notes Length:", fallbackReport.clinicalNotes.length)
    console.log("- Initial Assessment Length:", fallbackReport.initialAssessment.length)
    console.log("- Practice Guidelines Length:", fallbackReport.practiceGuidelines.length)
    console.log("- Vital Signs:", JSON.stringify(fallbackReport.vitalSigns))
    
    return fallbackReport
  }

  private generateRealisticVitalSigns(medicalCase: MedicalCase): {
    bloodPressure: string
    heartRate: number
    temperature: string
    respiratoryRate: number
    oxygenSaturation: number
  } {
    // Use provided vital signs if available, otherwise generate realistic ones
    if (medicalCase.vitalSigns) {
      return medicalCase.vitalSigns
    }

    // Generate realistic vital signs based on the condition
    const age = medicalCase.patientProfile.age
    const disease = medicalCase.diseaseName.toLowerCase()
    
    let bloodPressure = "120/80"
    let heartRate = 72
    let temperature = "98.6°F"
    let respiratoryRate = 16
    let oxygenSaturation = 98

    // Adjust based on condition
    if (disease.includes("infection") || disease.includes("pneumonia")) {
      temperature = "101.2°F"
      heartRate = 95
      respiratoryRate = 22
    } else if (disease.includes("cardiac") || disease.includes("heart")) {
      bloodPressure = "140/90"
      heartRate = 88
    } else if (disease.includes("shock") || disease.includes("sepsis")) {
      bloodPressure = "90/60"
      heartRate = 110
      temperature = "102.5°F"
      respiratoryRate = 24
      oxygenSaturation = 92
    } else if (disease.includes("asthma") || disease.includes("copd")) {
      respiratoryRate = 20
      oxygenSaturation = 94
    }

    // Age adjustments
    if (age > 65) {
      heartRate = Math.max(heartRate - 5, 60)
      bloodPressure = "130/85"
    } else if (age < 30) {
      heartRate = Math.min(heartRate + 10, 100)
      bloodPressure = "110/70"
    }

    return {
      bloodPressure,
      heartRate,
      temperature,
      respiratoryRate,
      oxygenSaturation
    }
  }

  private getOnsetDescription(difficulty: string): string {
    switch (difficulty) {
      case "beginner": return "Acute presentation"
      case "intermediate": return "Subacute presentation"
      case "advanced": return "Chronic with acute exacerbation"
      default: return "Variable presentation"
    }
  }

  private getSeverityDescription(difficulty: string): string {
    switch (difficulty) {
      case "beginner": return "Mild to moderate"
      case "intermediate": return "Moderate"
      case "advanced": return "Moderate to severe"
      default: return "Variable"
    }
  }
}

export const nurseReportService = new NurseReportService()