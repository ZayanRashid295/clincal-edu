import { NextRequest, NextResponse } from 'next/server'
import { generateText } from "ai"
import { openai } from "@ai-sdk/openai"

export async function POST(request: NextRequest) {
  console.log("🔍 [CASE GENERATION API] Starting case generation...")
  
  try {
    const body = await request.json()
    const { count = 1, specialty = '', difficulty = 'intermediate', forceRare = false, rareProbability = 0.08, caseType = 'outpatient', useLLM = true } = body

    console.log("📋 [CASE GENERATION API] Request parameters:")
    console.log("- Count:", count)
    console.log("- Specialty:", specialty)
    console.log("- Difficulty:", difficulty)
    console.log("- Force Rare:", forceRare)
    console.log("- Rare Probability:", rareProbability)
    console.log("- Case Type:", caseType)
    console.log("- Use LLM:", useLLM)

    if (useLLM) {
      console.log("🤖 [CASE GENERATION API] Using LLM for case generation...")
      // Set up OpenAI API key
      const apiKey = "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
      process.env.OPENAI_API_KEY = apiKey

      const { text } = await generateText({
        model: openai("gpt-4o"),
        system: `You are a medical case generator creating realistic clinical scenarios for medical education. Generate cases based on the specified parameters.

DIFFICULTY LEVELS:
- BEGINNER: Common conditions, straightforward presentations, basic symptoms
- INTERMEDIATE: Moderate complexity, some diagnostic challenges, varied presentations  
- ADVANCED: Complex cases, rare conditions, multiple comorbidities, diagnostic dilemmas

SPECIALTY FOCUS:
- Cardiology: Heart conditions, chest pain, cardiovascular issues
- Neurology: Brain/nervous system conditions, headaches, neurological symptoms
- Gastroenterology: Digestive system, abdominal pain, GI symptoms
- Pulmonology: Lung conditions, breathing problems, respiratory symptoms
- Emergency Medicine: Acute presentations, trauma, urgent conditions
- General Medicine: Broad range of conditions

Respond in this EXACT JSON format:
{
  "id": "generated-case-id",
  "title": "Case Title",
  "description": "Brief case description",
  "disease": "Primary diagnosis",
  "diseaseName": "Primary diagnosis (same as disease)",
  "symptoms": ["symptom1", "symptom2", "symptom3"],
  "history": ["medical history item 1", "medical history item 2"],
  "labs": {
    "Test Name": "Result"
  },
  "expectedQuestions": ["question1", "question2", "question3"],
  "patientProfile": {
    "name": "Patient Name",
    "age": 45,
    "gender": "Male/Female",
    "occupation": "Occupation"
  },
  "specialty": "Specialty",
  "difficulty": "beginner/intermediate/advanced",
  "isRare": false,
  "caseType": "outpatient/emergency/inpatient",
  "createdAt": "ISO timestamp"
}`,
        prompt: `Generate a realistic medical case with these parameters:

**SPECIFICATIONS:**
- Specialty: ${specialty || 'General Medicine'}
- Difficulty: ${difficulty}
- Case Type: ${caseType}
- Force Rare: ${forceRare}
- Rare Probability: ${rareProbability}

**REQUIREMENTS:**
- Create a realistic patient scenario
- Include appropriate symptoms for the condition
- Add relevant medical history
- Include realistic lab results
- Generate expected questions for the case
- Make the case appropriate for the difficulty level
- Ensure clinical accuracy

**DIFFICULTY-SPECIFIC GUIDELINES:**
- ${difficulty === 'beginner' ? 'Use common conditions, clear symptoms, straightforward presentation' : ''}
- ${difficulty === 'intermediate' ? 'Use moderate complexity, some diagnostic challenges, varied symptoms' : ''}
- ${difficulty === 'advanced' ? 'Use complex cases, rare conditions, multiple symptoms, diagnostic dilemmas' : ''}

Generate a comprehensive medical case that is educationally valuable and clinically realistic.`,
      })

      console.log("✅ [CASE GENERATION API] LLM response received!")
      console.log("- Response Length:", text.length + " characters")
      console.log("📝 [CASE GENERATION API] Raw LLM Response Preview:")
      console.log(text.substring(0, 300) + "...")

      // Parse the JSON response
      let cleanedText = text.trim()
      
      // Remove markdown code blocks if present
      cleanedText = cleanedText.replace(/```json|```/g, '').trim()
      
      console.log("🔧 [CASE GENERATION API] Parsing JSON response...")
      console.log("- Cleaned text length:", cleanedText.length)
      
      const generatedCase = JSON.parse(cleanedText)
      
      console.log("✅ [CASE GENERATION API] JSON parsed successfully!")
      console.log("- Case Title:", generatedCase.title)
      console.log("- Disease:", generatedCase.disease)
      console.log("- Specialty:", generatedCase.specialty)
      console.log("- Difficulty:", generatedCase.difficulty)
      console.log("- Symptoms Count:", generatedCase.symptoms?.length || 0)
      
      // Ensure required fields
      generatedCase.id = `generated-${Date.now()}`
      generatedCase.createdAt = new Date().toISOString()
      
      console.log("🎯 [CASE GENERATION API] Final case data:")
      console.log("- Case ID:", generatedCase.id)
      console.log("- Patient:", generatedCase.patientProfile?.name, generatedCase.patientProfile?.age, generatedCase.patientProfile?.gender)
      console.log("- Symptoms:", generatedCase.symptoms)
      
      return NextResponse.json({
        success: true,
        cases: [generatedCase],
        message: "Case generated successfully with LLM"
      })
    } else {
      console.log("🔄 [CASE GENERATION API] Using fallback mock generation...")
      // Fallback to mock case generation
      const generatedCase = {
        id: `generated-${Date.now()}`,
        title: `${specialty || 'Medical'} Case`,
        description: `A ${difficulty} case for learning`,
        disease: "Unknown Condition",
        diseaseName: "Unknown Condition",
        symptoms: [
          "Primary symptom",
          "Secondary symptom", 
          "Associated symptom"
        ],
        history: ["No significant medical history"],
        labs: {
          "Basic Panel": "Within normal limits",
          "Vital Signs": "Stable"
        },
        expectedQuestions: [
          "What brings you in today?",
          "When did your symptoms start?",
          "Can you describe your symptoms?",
          "Do you have any medical history?",
          "Are you taking any medications?"
        ],
        patientProfile: {
          name: "Generated Patient",
          age: Math.floor(Math.random() * 50) + 20,
          gender: Math.random() > 0.5 ? "Male" : "Female",
          occupation: "Professional"
        },
        specialty: specialty || "General Medicine",
        difficulty: difficulty,
        isRare: forceRare,
        caseType: caseType,
        createdAt: new Date().toISOString(),
      }

      console.log("✅ [CASE GENERATION API] Mock case generated:")
      console.log("- Case ID:", generatedCase.id)
      console.log("- Title:", generatedCase.title)
      console.log("- Specialty:", generatedCase.specialty)
      console.log("- Difficulty:", generatedCase.difficulty)
      
      return NextResponse.json({
        success: true,
        cases: [generatedCase],
        message: "Case generated successfully (mock)"
      })
    }

  } catch (error) {
    console.error("❌ [CASE GENERATION API] Error generating case:")
    console.error("- Error Type:", error instanceof Error ? error.constructor.name : typeof error)
    console.error("- Error Message:", error instanceof Error ? error.message : "Unknown error")
    console.error("- Error Stack:", error instanceof Error ? error.stack : "No stack trace")
    
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to generate case",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
