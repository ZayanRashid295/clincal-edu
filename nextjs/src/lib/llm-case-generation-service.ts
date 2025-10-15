import { MedicalCase, rareDiseases, commonDiseases } from "./data-models"
import { generateText } from "ai"
import { openai } from "@ai-sdk/openai"

export interface LLMCaseGenerationOptions {
  specialty?: string
  difficulty?: "beginner" | "intermediate" | "advanced"
  forceRare?: boolean
  caseType?: "emergency" | "outpatient" | "chronic"
}

class LLMCaseGenerationService {
  private specialties = [
    "Cardiology",
    "Neurology", 
    "Gastroenterology",
    "Pulmonology",
    "Endocrinology",
    "Rheumatology",
    "Hematology",
    "Oncology",
    "Infectious Disease",
    "General Surgery",
    "Orthopedics",
    "Ophthalmology",
    "Pediatrics",
    "Internal Medicine",
    "Emergency Medicine",
    "Pathology",
    "Pharmacology",
    "Dermatology",
    "Psychiatry",
    "Nephrology",
    "Urology"
  ]

  private patientNames = {
    male: ["John Smith", "Michael Johnson", "David Wilson", "Robert Brown", "James Davis", "William Miller", "Richard Garcia", "Charles Rodriguez", "Thomas Martinez", "Christopher Anderson", "Alex Johnson", "Ryan Davis", "Ethan Wilson", "Noah Brown", "Liam Miller", "Lucas Garcia", "Mason Rodriguez", "Logan Martinez", "Jackson Anderson", "Aiden Taylor"],
    female: ["Sarah Johnson", "Emily Davis", "Jessica Wilson", "Ashley Brown", "Amanda Miller", "Jennifer Garcia", "Elizabeth Rodriguez", "Michelle Martinez", "Kimberly Anderson", "Amy Taylor", "Emma Johnson", "Olivia Davis", "Sophia Wilson", "Isabella Brown", "Ava Miller", "Mia Garcia", "Charlotte Rodriguez", "Amelia Martinez", "Harper Anderson", "Evelyn Taylor"]
  }

  private occupations = [
    "Office worker", "Teacher", "Engineer", "Nurse", "Sales representative", 
    "Accountant", "Software developer", "Construction worker", "Retail manager",
    "Graduate student", "Retired", "Freelancer", "Consultant", "Artist"
  ]

  /**
   * Generate a medical case using LLM for more realistic and detailed content
   */
  async generateLLMCase(options: LLMCaseGenerationOptions = {}): Promise<MedicalCase> {
    const {
      specialty,
      difficulty = "intermediate",
      forceRare = false,
      caseType
    } = options

    // Determine if this should be a rare disease case
    const isRare = forceRare || Math.random() < 0.08 // 8% chance for rare disease
    
    // Select specialty if not specified, or select appropriate disease for specialty
    let selectedSpecialty = specialty
    let diseaseName: string
    
    if (selectedSpecialty) {
      // If specialty is specified, select an appropriate disease for that specialty
      diseaseName = isRare 
        ? this.selectRandomDisease(rareDiseases) // For rare diseases, use existing logic
        : this.selectDiseaseForSpecialty(selectedSpecialty, isRare)
    } else {
      // If no specialty specified, use original logic
      diseaseName = isRare 
        ? this.selectRandomDisease(rareDiseases)
        : this.selectRandomDisease(commonDiseases)
      selectedSpecialty = this.selectRandomSpecialty(diseaseName)
    }

    // Generate patient profile
    const gender = Math.random() < 0.5 ? "Male" : "Female"
    const patientProfile = this.generatePatientProfile(gender, selectedSpecialty)

    try {
      // Use LLM to generate detailed case content
      const caseData = await this.generateLLMCaseData(diseaseName, isRare, selectedSpecialty, difficulty, caseType, patientProfile)

      const baseCase: MedicalCase = {
        id: this.generateId(),
        title: caseData.title || this.generateTitle(diseaseName, isRare, selectedSpecialty, caseData.symptoms),
        description: caseData.description,
        difficulty,
        disease: diseaseName, // This is the hidden diseaseName
        diseaseName, // Hidden from student & AI doctor
        specialty: selectedSpecialty,
        isRare,
        symptoms: caseData.symptoms,
        history: caseData.history,
        labs: caseData.labs,
        expectedQuestions: caseData.expectedQuestions,
        patientProfile,
        // Add new fields for enhanced case data
        vitalSigns: caseData.vitalSigns || null,
        physicalExam: caseData.physicalExam || null,
        createdAt: new Date().toISOString(),
      }

      return baseCase
    } catch (error) {
      console.error("Error generating LLM case:", error)
      
      // If LLM generation fails, try fallback
      console.log("LLM generation failed, attempting fallback case generation")
      try {
        const fallbackCase = this.generateFallbackCase(
          diseaseName,
          isRare,
          selectedSpecialty,
          difficulty,
          patientProfile
        )
        return fallbackCase
      } catch (fallbackError) {
        console.error("Fallback case generation also failed:", fallbackError)
        throw new Error(`Both LLM and fallback case generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
      }
    }
  }

  /**
   * Generate multiple LLM cases
   */
  async generateLLMCases(count: number, options: LLMCaseGenerationOptions = {}): Promise<MedicalCase[]> {
    const cases: MedicalCase[] = []
    for (let i = 0; i < count; i++) {
      const case_ = await this.generateLLMCase(options)
      cases.push(case_)
    }
    return cases
  }

  private async generateLLMCaseData(
    diseaseName: string,
    isRare: boolean, 
    specialty: string,
    difficulty: string,
    caseType?: string,
    patientProfile?: any
  ) {
    // Ensure API key is available
    const apiKey = process.env.OPENAI_API_KEY || "REMOVEDproj-4NvlKCZS8iKlqZ9QCeiG4d84oNYLGgBku9Ay4c40BEgOIEVz-fxVqyXd2rif4Czzw2aOtFtJjWT3BlbkFJ8KP-8CXFMk1NyWYGcZWJWwvHzkwl_EQX9T17GDv4EMD487Pa_eS1tt3UC_geDc8Knwg3LAFiwA"
    console.log("API Key check:", apiKey ? `Found (${apiKey.substring(0, 10)}...)` : "Not found")
    
    // Set the API key for this session
    process.env.OPENAI_API_KEY = apiKey

    const { text } = await generateText({
      model: openai("gpt-4o"),
      system: `You are a medical education assistant that creates educational case studies for medical students. You will generate realistic medical cases based on the provided disease and specifications.

Your role is to create educational medical cases that help students learn clinical reasoning and differential diagnosis. These are fictional cases designed for educational purposes only.

Please generate a medical case with the following specifications:
- Disease: ${diseaseName}
- Specialty: ${specialty}
- Difficulty: ${difficulty}
- Patient: ${patientProfile?.name || "Patient"}, ${patientProfile?.age || "Unknown"} years old, ${patientProfile?.gender || "Unknown"}

IMPORTANT: You must respond with ONLY valid JSON. Do not include any explanatory text, markdown formatting, or code blocks. Return ONLY the JSON object as specified below.
{
  "title": "Accurate case title that matches the specialty and primary symptoms (e.g., 'Joint Pain Case' for orthopedics, 'Chest Pain Case' for cardiology)",
  "description": "Detailed case description (2-3 sentences with specific details)",
  "symptoms": ["specific_symptom1", "specific_symptom2", "specific_symptom3", "specific_symptom4", "specific_symptom5"],
  "history": ["detailed_history_item1", "detailed_history_item2", "detailed_history_item3", "detailed_history_item4"],
  "labs": {
    "Specific Lab Test 1": "realistic_result_with_values",
    "Specific Lab Test 2": "realistic_result_with_values", 
    "Imaging Study": "detailed_finding",
    "Additional Test": "specific_result"
  },
  "expectedQuestions": [
    "Specific clinical question 1",
    "Specific clinical question 2",
    "Specific clinical question 3",
    "Specific clinical question 4",
    "Specific clinical question 5"
  ],
  "vitalSigns": {
    "bloodPressure": "realistic_BP_for_condition",
    "heartRate": realistic_HR_number,
    "temperature": "realistic_temp_for_condition",
    "respiratoryRate": realistic_RR_number,
    "oxygenSaturation": realistic_SpO2_number
  },
  "physicalExam": {
    "general": "detailed_general_appearance",
    "cardiovascular": "specific_CV_findings",
    "respiratory": "specific_respiratory_findings",
    "abdominal": "specific_abdominal_findings",
    "neurological": "specific_neuro_findings"
  }
}

Make sure the JSON is valid, complete, and contains UNIQUE content that has never been generated before.`,
      prompt: `Create a medical case for educational purposes with these specifications:

Disease: ${diseaseName}
Specialty: ${specialty}
Difficulty: ${difficulty}
Patient: ${patientProfile?.name || "Patient"}, ${patientProfile?.age || "Unknown"} years old, ${patientProfile?.gender || "Unknown"}

Generate a realistic medical case that includes:
1. A clear case title
2. Patient symptoms and history
3. Lab results and vital signs
4. Physical exam findings
5. Expected clinical questions

Make the case appropriate for ${specialty} specialty and ${difficulty} difficulty level. 

IMPORTANT: Return ONLY valid JSON without any markdown formatting, code blocks, or additional text. All string values must be properly quoted, including values with percentages, temperatures, or other special characters. Do not include any control characters, newlines, or tabs in string values. Ensure all object properties and array elements are properly separated by commas. Your response must be parseable JSON.`,
    })

    try {
      // Clean the response text to extract JSON
      let cleanText = text.trim()
      
      // Remove markdown code blocks if present
      if (cleanText.startsWith('```json')) {
        cleanText = cleanText.replace(/^```json\s*/, '').replace(/\s*```$/, '')
      } else if (cleanText.startsWith('```')) {
        cleanText = cleanText.replace(/^```\s*/, '').replace(/\s*```$/, '')
      }
      
      // Fix common JSON issues
      cleanText = this.fixCommonJSONIssues(cleanText)
      
      // Try to parse the JSON response with multiple repair attempts
      let caseData
      let parseAttempts = 0
      const maxAttempts = 3
      
      while (parseAttempts < maxAttempts) {
        try {
          caseData = JSON.parse(cleanText)
          break // Success!
        } catch (parseError) {
          parseAttempts++
          console.log(`JSON parse attempt ${parseAttempts} failed, applying repairs...`)
          
          if (parseAttempts === 1) {
            // First repair attempt - basic fixes
            cleanText = this.fixCommonJSONIssues(cleanText)
          } else if (parseAttempts === 2) {
            // Second repair attempt - structural fixes
            const jsonMatch = cleanText.match(/\{[\s\S]*\}/)
            if (jsonMatch) {
              cleanText = this.repairJSONStructure(jsonMatch[0])
            }
          } else {
            // Final attempt - aggressive repair
            cleanText = this.aggressiveJSONRepair(cleanText)
          }
          
          if (parseAttempts >= maxAttempts) {
            console.log('All JSON repair attempts failed, attempting text extraction...')
            // Don't throw error yet - try text extraction first
            break
          }
        }
      }
      
      // If we reach here and caseData is undefined, try text extraction
      if (!caseData) {
        console.log('JSON parsing failed, attempting text extraction...')
        const extractedCase = this.extractCaseFromText(text, diseaseName, specialty, difficulty, patientProfile)
        if (extractedCase) {
          console.log('Successfully extracted case data from text')
          return extractedCase
        } else {
          console.log('Text extraction failed, using fallback case generation')
          return this.generateFallbackCase(diseaseName, isRare, specialty, difficulty, patientProfile)
        }
      }
      
      // Validate required fields
      if (!caseData.title || !caseData.symptoms || !caseData.history || !caseData.labs || !caseData.expectedQuestions) {
        throw new Error("Invalid case data structure")
      }

      return caseData
    } catch (error) {
      console.error("Error parsing LLM response:", error)
      console.error("Raw response:", text)
      
      // Check if LLM refused to generate the case
      if (text.includes("I'm sorry") || text.includes("can't assist") || text.includes("cannot help")) {
        console.log("LLM refused to generate case, using fallback")
        return this.generateFallbackCase(diseaseName, isRare, specialty, difficulty, patientProfile)
      }
      
      // Final fallback - use default case generation
      console.log("All parsing methods failed, using fallback case generation")
      return this.generateFallbackCase(diseaseName, isRare, specialty, difficulty, patientProfile)
    }
  }

  private generateFallbackCase(
    diseaseName: string,
    isRare: boolean, 
    specialty: string,
    difficulty: string,
    patientProfile: any
  ): MedicalCase {
    const caseData = this.getFallbackCaseData(diseaseName, isRare, specialty)

    return {
      id: this.generateId(),
      title: this.generateTitle(diseaseName, isRare, specialty, caseData.symptoms),
      description: caseData.description,
      difficulty: difficulty as any,
      disease: diseaseName,
      diseaseName,
      specialty,
      isRare,
      symptoms: caseData.symptoms,
      history: caseData.history,
      labs: caseData.labs,
      expectedQuestions: caseData.expectedQuestions,
      patientProfile,
      createdAt: new Date().toISOString(),
    }
  }

  private getFallbackCaseData(diseaseName: string, isRare: boolean, specialty: string) {
    const baseSymptoms = this.getBaseSymptoms(diseaseName)
    const history = this.getMedicalHistory(diseaseName)
    const labs = this.getLabResults(diseaseName)
    const expectedQuestions = this.getExpectedQuestions(diseaseName)

    return {
      title: "", // Title will be generated by the calling function
      description: `A patient presenting with ${baseSymptoms[0] || "symptoms"}`,
      symptoms: baseSymptoms,
      history,
      labs,
      expectedQuestions
    }
  }

  private selectRandomDisease(diseases: string[]): string {
    return diseases[Math.floor(Math.random() * diseases.length)]
  }

  private selectRandomSpecialty(diseaseName: string): string {
    // Map diseases to specialties for more realistic cases
    const diseaseSpecialtyMap: Record<string, string[]> = {
      "Myocardial Infarction": ["Cardiology"],
      "Appendicitis": ["General Surgery"],
      "Pneumonia": ["Pulmonology", "Infectious Disease"],
      "Diabetes Mellitus Type 2": ["Endocrinology"],
      "Hypertension": ["Cardiology"],
      "Asthma": ["Pulmonology"],
      "COPD": ["Pulmonology"],
      "Marfan Syndrome": ["Cardiology", "Genetics"],
      "Addison's Disease": ["Endocrinology"],
      "Cushing's Syndrome": ["Endocrinology"],
      "Ehlers-Danlos Syndrome": ["Rheumatology", "Genetics"],
      "Huntington's Disease": ["Neurology", "Genetics"],
      "Wilson's Disease": ["Gastroenterology", "Neurology"],
      "Systemic Lupus Erythematosus": ["Rheumatology"],
      "Sjögren's Syndrome": ["Rheumatology"],
      "Scleroderma": ["Rheumatology"],
    }

    const specialties = diseaseSpecialtyMap[diseaseName] || this.specialties
    return specialties[Math.floor(Math.random() * specialties.length)]
  }

  private selectDiseaseForSpecialty(specialty: string, isRare: boolean): string {
    // Map specialties to appropriate diseases
    const specialtyDiseaseMap: Record<string, string[]> = {
      "Cardiology": ["Myocardial Infarction", "Hypertension", "Heart Failure", "Atrial Fibrillation", "Angina"],
      "Neurology": ["Stroke", "Migraine", "Epilepsy", "Parkinson's Disease", "Multiple Sclerosis"],
      "Ophthalmology": ["Diabetic Retinopathy", "Glaucoma", "Macular Degeneration", "Cataracts", "Retinal Detachment"],
      "Orthopedics": ["Osteoarthritis", "Rheumatoid Arthritis", "Fracture", "Tendinitis", "Bursitis"],
      "Pulmonology": ["Pneumonia", "Asthma", "COPD", "Pulmonary Embolism", "Lung Cancer"],
      "Gastroenterology": ["Appendicitis", "IBD", "GERD", "Hepatitis", "Pancreatitis"],
      "Endocrinology": ["Diabetes Mellitus Type 2", "Thyroid Disorders", "Addison's Disease", "Cushing's Syndrome"],
      "Rheumatology": ["Rheumatoid Arthritis", "Lupus", "Sjögren's Syndrome", "Scleroderma", "Fibromyalgia"],
      "Hematology": ["Anemia", "Leukemia", "Thrombosis", "Bleeding Disorders"],
      "Infectious Disease": ["Sepsis", "HIV", "Tuberculosis", "Hepatitis", "Pneumonia"],
      "Pediatrics": ["Asthma", "Pneumonia", "Ear Infection", "Fever", "Diarrhea", "Croup", "Bronchiolitis", "UTI", "Constipation", "Allergies"],
      "Internal Medicine": ["Hypertension", "Diabetes", "Pneumonia", "Heart Failure", "COPD", "Stroke", "Myocardial Infarction", "Sepsis"],
      "Emergency Medicine": ["Trauma", "Myocardial Infarction", "Stroke", "Sepsis", "Pneumonia", "Appendicitis", "Pulmonary Embolism", "Overdose"],
      "Pathology": ["Cancer", "Infections", "Autoimmune Disorders", "Genetic Disorders", "Metabolic Disorders"],
      "Pharmacology": ["Drug Interactions", "Adverse Drug Reactions", "Medication Management", "Therapeutic Drug Monitoring"]
    }

    const diseases = specialtyDiseaseMap[specialty] || this.getDiseasesBySpecialty(specialty, isRare)
    return diseases[Math.floor(Math.random() * diseases.length)]
  }

  private getDiseasesBySpecialty(specialty: string, isRare: boolean): string[] {
    // Map specialties to diseases (same as case-generation-service.ts)
    const specialtyDiseaseMap: Record<string, string[]> = {
      "Cardiology": [
        "Myocardial Infarction", "Hypertension", "Heart Failure", "Atrial Fibrillation", 
        "Angina", "Cardiomyopathy", "Marfan Syndrome", "Aortic Stenosis"
      ],
      "Neurology": [
        "Stroke", "Epilepsy", "Multiple Sclerosis", "Parkinson's Disease", 
        "Alzheimer's Disease", "Migraine", "Huntington's Disease", "Wilson's Disease"
      ],
      "Gastroenterology": [
        "Appendicitis", "Crohn's Disease", "Ulcerative Colitis", "Peptic Ulcer", 
        "Gallstones", "Hepatitis", "Celiac Disease", "Gastroesophageal Reflux Disease",
        "Cholecystitis", "Diverticulitis", "Liver Cirrhosis"
      ],
      "Pulmonology": [
        "Pneumonia", "Asthma", "COPD", "Lung Cancer", "Pulmonary Embolism", 
        "Tuberculosis", "Pneumothorax", "Bronchitis"
      ],
      "Endocrinology": [
        "Diabetes Mellitus Type 2", "Diabetes Mellitus Type 1", "Thyroid Disorders", 
        "Addison's Disease", "Cushing's Syndrome", "Hyperthyroidism", "Hypothyroidism"
      ],
      "Rheumatology": [
        "Rheumatoid Arthritis", "Osteoarthritis", "Systemic Lupus Erythematosus", 
        "Sjögren's Syndrome", "Scleroderma", "Ehlers-Danlos Syndrome", "Fibromyalgia"
      ],
      "Hematology": [
        "Anemia", "Leukemia", "Lymphoma", "Hemophilia", "Thrombocytopenia", 
        "Sickle Cell Disease", "Multiple Myeloma"
      ],
      "Oncology": [
        "Breast Cancer", "Lung Cancer", "Colon Cancer", "Prostate Cancer", 
        "Leukemia", "Lymphoma", "Melanoma", "Pancreatic Cancer"
      ],
      "Infectious Disease": [
        "Pneumonia", "Sepsis", "Tuberculosis", "HIV/AIDS", "Hepatitis", 
        "Malaria", "Meningitis", "Endocarditis"
      ],
      "General Surgery": [
        "Appendicitis", "Gallstones", "Hernia", "Bowel Obstruction", 
        "Trauma", "Burns", "Cholecystitis"
      ],
      "Orthopedics": [
        "Fractures", "Osteoarthritis", "Rheumatoid Arthritis", "Osteoporosis", 
        "Spinal Disorders", "Sports Injuries", "Joint Replacement"
      ],
      "Ophthalmology": [
        "Diabetic Retinopathy", "Glaucoma", "Macular Degeneration", "Cataracts", 
        "Retinal Detachment", "Conjunctivitis", "Dry Eye Syndrome", "Uveitis"
      ],
      "Dermatology": [
        "Eczema", "Psoriasis", "Acne", "Melanoma", "Basal Cell Carcinoma", 
        "Contact Dermatitis", "Vitiligo"
      ],
      "Psychiatry": [
        "Depression", "Anxiety", "Bipolar Disorder", "Schizophrenia", 
        "PTSD", "OCD", "Eating Disorders"
      ],
      "Nephrology": [
        "Chronic Kidney Disease", "Acute Kidney Injury", "Kidney Stones", 
        "Glomerulonephritis", "Polycystic Kidney Disease", "Nephrotic Syndrome"
      ],
      "Urology": [
        "Kidney Stones", "Prostate Cancer", "Benign Prostatic Hyperplasia", 
        "Urinary Tract Infection", "Bladder Cancer", "Erectile Dysfunction"
      ],
      "Pediatrics": [
        "Asthma", "Pneumonia", "Ear Infection", "Fever", "Diarrhea", 
        "Croup", "Bronchiolitis", "UTI", "Constipation", "Allergies"
      ],
      "Internal Medicine": [
        "Hypertension", "Diabetes", "Pneumonia", "Heart Failure", "COPD", 
        "Stroke", "Myocardial Infarction", "Sepsis", "Atrial Fibrillation"
      ],
      "Emergency Medicine": [
        "Trauma", "Myocardial Infarction", "Stroke", "Sepsis", "Pneumonia", 
        "Appendicitis", "Pulmonary Embolism", "Overdose", "Shock"
      ],
      "Pathology": [
        "Cancer", "Infections", "Autoimmune Disorders", "Genetic Disorders", 
        "Metabolic Disorders", "Tumors", "Inflammatory Conditions"
      ],
      "Pharmacology": [
        "Drug Interactions", "Adverse Drug Reactions", "Medication Management", 
        "Therapeutic Drug Monitoring", "Drug Toxicity", "Medication Errors"
      ]
    }

    const diseases = specialtyDiseaseMap[specialty] || []
    
    if (isRare) {
      // For rare diseases, return a subset or specific rare diseases
      const rareDiseases = [
        "Marfan Syndrome", "Addison's Disease", "Cushing's Syndrome", 
        "Ehlers-Danlos Syndrome", "Huntington's Disease", "Wilson's Disease",
        "Systemic Lupus Erythematosus", "Sjögren's Syndrome", "Scleroderma"
      ]
      return rareDiseases.filter(disease => 
        diseases.length === 0 || diseases.includes(disease)
      )
    }
    
    return diseases
  }

  private generatePatientProfile(gender: "Male" | "Female", specialty?: string) {
    const names = this.patientNames[gender.toLowerCase() as keyof typeof this.patientNames]
    
    // Generate age appropriate for specialty
    let age: number
    let occupation: string
    
    if (specialty === "Pediatrics") {
      age = Math.floor(Math.random() * 18) // 0-17 years old
      occupation = "Student" // Most pediatric patients are students
    } else if (specialty === "Geriatrics" || specialty === "Geriatric Medicine") {
      age = Math.floor(Math.random() * 20) + 65 // 65-84 years old
      occupation = this.occupations[Math.floor(Math.random() * this.occupations.length)]
    } else {
      age = Math.floor(Math.random() * 60) + 18 // 18-78 years old
      occupation = this.occupations[Math.floor(Math.random() * this.occupations.length)]
    }
    
    return {
      name: names[Math.floor(Math.random() * names.length)],
      age,
      gender,
      occupation
    }
  }

  private getBaseSymptoms(diseaseName: string): string[] {
    const symptomMap: Record<string, string[]> = {
      "Myocardial Infarction": ["chest pain", "shortness of breath", "sweating", "nausea", "fatigue"],
      "Appendicitis": ["abdominal pain", "fever", "nausea", "vomiting", "loss of appetite"],
      "Pneumonia": ["cough", "fever", "shortness of breath", "chest pain", "fatigue"],
      "Marfan Syndrome": ["chest pain", "shortness of breath", "joint pain", "vision problems", "tall stature"],
      "Addison's Disease": ["fatigue", "weight loss", "darkening of skin", "low blood pressure", "salt craving"],
      "Cushing's Syndrome": ["weight gain", "moon face", "buffalo hump", "high blood pressure", "muscle weakness"],
      "Ehlers-Danlos Syndrome": ["joint hypermobility", "skin hyperextensibility", "easy bruising", "joint dislocations", "chronic pain"],
      "Huntington's Disease": ["involuntary movements", "cognitive decline", "mood changes", "difficulty swallowing", "speech problems"],
      "Wilson's Disease": ["liver problems", "neurological symptoms", "Kayser-Fleischer rings", "copper accumulation", "psychiatric symptoms"]
    }

    return symptomMap[diseaseName] || ["general symptoms", "fatigue", "pain"]
  }

  private getMedicalHistory(diseaseName: string): string[] {
    const historyMap: Record<string, string[]> = {
      "Myocardial Infarction": ["hypertension", "smoking history", "family history of heart disease", "diabetes"],
      "Appendicitis": ["no previous surgeries", "no known allergies", "healthy lifestyle"],
      "Pneumonia": ["COPD", "smoking history", "diabetes", "immunocompromised"],
      "Marfan Syndrome": ["family history of sudden cardiac death", "tall stature", "flexible joints", "vision problems"],
      "Addison's Disease": ["autoimmune conditions", "family history", "recent illness", "medication changes"],
      "Cushing's Syndrome": ["steroid use", "pituitary tumor", "adrenal tumor", "weight gain"],
      "Ehlers-Danlos Syndrome": ["family history", "joint problems", "skin issues", "vascular problems"],
      "Huntington's Disease": ["family history", "genetic testing", "neurological symptoms", "psychiatric history"],
      "Wilson's Disease": ["family history", "liver problems", "neurological symptoms", "copper metabolism issues"]
    }
    
    return historyMap[diseaseName] || ["no significant medical history"]
  }

  private getLabResults(diseaseName: string): Record<string, any> {
    const labMap: Record<string, Record<string, any>> = {
      "Myocardial Infarction": {
        "Troponin I": "elevated",
        "CK-MB": "elevated",
        "ECG": "ST elevation in leads II, III, aVF",
        "Chest X-ray": "normal"
      },
      "Appendicitis": {
        "WBC": "elevated",
        "CRP": "elevated",
        "CT Abdomen": "appendix wall thickening with periappendiceal fat stranding"
      },
      "Pneumonia": {
        "Chest X-ray": "consolidation in right lower lobe",
        "WBC": "elevated",
        "Blood cultures": "pending",
        "Sputum culture": "pending"
      },
      "Marfan Syndrome": {
        "Echocardiogram": "aortic root dilatation",
        "Slit-lamp exam": "lens dislocation",
        "Genetic testing": "FBN1 mutation positive"
      },
      "Addison's Disease": {
        "Cortisol": "low",
        "ACTH": "elevated",
        "Aldosterone": "low",
        "Renin": "elevated"
      },
      "Cushing's Syndrome": {
        "Cortisol": "elevated",
        "ACTH": "variable",
        "Dexamethasone suppression test": "abnormal",
        "24-hour urine cortisol": "elevated"
      },
      "Ehlers-Danlos Syndrome": {
        "Genetic testing": "COL5A1/COL5A2 mutations",
        "Skin biopsy": "collagen abnormalities",
        "Joint imaging": "hypermobility"
      },
      "Huntington's Disease": {
        "Genetic testing": "CAG repeat expansion",
        "Brain MRI": "caudate nucleus atrophy",
        "Neuropsychological testing": "cognitive impairment"
      },
      "Wilson's Disease": {
        "Serum copper": "low",
        "Urine copper": "elevated",
        "Ceruloplasmin": "low",
        "Genetic testing": "ATP7B mutations"
      }
    }
    
    return labMap[diseaseName] || { "Basic labs": "pending" }
  }

  private getExpectedQuestions(diseaseName: string): string[] {
    const questionMap: Record<string, string[]> = {
      "Myocardial Infarction": [
        "When did the pain start?",
        "Can you describe the pain?",
        "Do you have any medical history?",
        "Are you taking any medications?",
        "Do you smoke or drink alcohol?"
      ],
      "Appendicitis": [
        "Where exactly is the pain?",
        "When did it start?",
        "Have you had fever?",
        "Any nausea or vomiting?",
        "Any previous surgeries?"
      ],
      "Pneumonia": [
        "How long have you had the cough?",
        "Any sputum production?",
        "Do you have fever?",
        "Any recent travel?",
        "Do you smoke?"
      ],
      "Marfan Syndrome": [
        "Do you have any family history of heart problems?",
        "Have you noticed any changes in your vision?",
        "Are you unusually tall or flexible?",
        "Any joint problems?",
        "Any chest pain or palpitations?"
      ],
      "Addison's Disease": [
        "Have you been feeling more tired than usual?",
        "Any changes in your skin color?",
        "Do you crave salt?",
        "Any recent illnesses or stress?",
        "Are you taking any medications?"
      ],
      "Cushing's Syndrome": [
        "Have you gained weight recently?",
        "Any changes in your face shape?",
        "Do you have high blood pressure?",
        "Are you taking steroids?",
        "Any muscle weakness?"
      ],
      "Ehlers-Danlos Syndrome": [
        "Are you unusually flexible?",
        "Do you bruise easily?",
        "Any joint dislocations?",
        "Any family history of similar problems?",
        "Any skin problems?"
      ],
      "Huntington's Disease": [
        "Do you have any family history of neurological problems?",
        "Have you noticed any involuntary movements?",
        "Any changes in your mood or thinking?",
        "Any difficulty with coordination?",
        "Any speech problems?"
      ],
      "Wilson's Disease": [
        "Do you have any liver problems?",
        "Any neurological symptoms?",
        "Any changes in your eyes?",
        "Any family history of similar problems?",
        "Any psychiatric symptoms?"
      ]
    }

    return questionMap[diseaseName] || [
      "What brings you in today?",
      "When did your symptoms start?",
      "Can you describe your symptoms?",
      "Do you have any medical history?",
      "Are you taking any medications?"
    ]
  }

  private generateTitle(diseaseName: string, isRare: boolean, specialty?: string, symptoms?: string[]): string {
    if (isRare) {
      return `Rare Disease Case - ${diseaseName}`
    }
    
    // Generate title based on specialty and symptoms for better accuracy
    if (specialty && symptoms && symptoms.length > 0) {
      const primarySymptom = symptoms[0].toLowerCase()
      
      // Specialty-based titles
      if (specialty.toLowerCase().includes('cardiology') || primarySymptom.includes('chest pain') || primarySymptom.includes('heart')) {
        return "Chest Pain Case"
      } else if (specialty.toLowerCase().includes('gastroenterology') || primarySymptom.includes('abdominal') || primarySymptom.includes('stomach')) {
        return "Abdominal Pain Case"
      } else if (specialty.toLowerCase().includes('pulmonology') || primarySymptom.includes('breathing') || primarySymptom.includes('cough')) {
        return "Respiratory Symptoms Case"
      } else if (specialty.toLowerCase().includes('neurology') || primarySymptom.includes('headache') || primarySymptom.includes('seizure')) {
        return "Neurological Symptoms Case"
      } else if (specialty.toLowerCase().includes('orthopedics') || primarySymptom.includes('joint') || primarySymptom.includes('bone')) {
        return "Joint Pain Case"
      } else if (specialty.toLowerCase().includes('ophthalmology') || primarySymptom.includes('vision') || primarySymptom.includes('eye')) {
        return "Vision Problems Case"
      } else if (specialty.toLowerCase().includes('endocrinology') || primarySymptom.includes('diabetes') || primarySymptom.includes('thyroid')) {
        return "Endocrine Disorder Case"
      } else if (specialty.toLowerCase().includes('rheumatology') || primarySymptom.includes('arthritis') || primarySymptom.includes('joint')) {
        return "Rheumatological Condition Case"
      } else if (specialty.toLowerCase().includes('hematology') || primarySymptom.includes('bleeding') || primarySymptom.includes('anemia')) {
        return "Hematological Disorder Case"
      } else if (specialty.toLowerCase().includes('infectious') || primarySymptom.includes('fever') || primarySymptom.includes('infection')) {
        return "Infectious Disease Case"
      }
    }
    
    // Fallback to generic titles
    const baseTitles = [
      "Chest Pain Case",
      "Abdominal Pain Case", 
      "Respiratory Symptoms Case",
      "Neurological Symptoms Case",
      "Endocrine Disorder Case",
      "Rheumatological Condition Case",
      "Hematological Disorder Case",
      "Infectious Disease Case"
    ]
    
    return baseTitles[Math.floor(Math.random() * baseTitles.length)]
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9)
  }

  private fixCommonJSONIssues(jsonText: string): string {
    // Remove control characters and normalize whitespace
    jsonText = jsonText
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .replace(/\r\n/g, '\n') // Normalize line endings
      .replace(/\r/g, '\n') // Convert remaining \r to \n
      .replace(/\n/g, ' ') // Replace newlines with spaces
      .replace(/\s+/g, ' ') // Normalize multiple spaces to single space
      .trim()
    
    // Fix missing quotes around string values that contain special characters
    // Pattern: "key": value% on room air" -> "key": "value% on room air"
    jsonText = jsonText.replace(/: (\d+%[^"]*?)"/g, ': "$1"')
    
    // Fix missing quotes around string values that start with numbers
    // Pattern: "key": 92% on room air" -> "key": "92% on room air"
    jsonText = jsonText.replace(/: (\d+%[^"]*?)"/g, ': "$1"')
    
    // Fix unquoted string values that contain spaces or special characters
    // Pattern: "key": value with spaces" -> "key": "value with spaces"
    jsonText = jsonText.replace(/: ([^"]*?[^",}\]]*?)"/g, (match, value) => {
      // Only fix if the value contains spaces, %, or other special characters
      if (value.includes(' ') || value.includes('%') || value.includes('°') || value.includes('/')) {
        return `: "${value}"`
      }
      return match
    })
    
    // Fix specific patterns like "oxygenSaturation": 92% on room air"
    jsonText = jsonText.replace(/"oxygenSaturation": (\d+%[^"]*?)"/g, '"oxygenSaturation": "$1"')
    
    // Fix any remaining control characters in string values
    jsonText = jsonText.replace(/"([^"]*[\x00-\x1F\x7F][^"]*)"/g, (match, content) => {
      const cleaned = content.replace(/[\x00-\x1F\x7F]/g, '')
      return `"${cleaned}"`
    })
    
    // Fix missing commas between object properties
    // Pattern: "key": "value" "nextKey" -> "key": "value", "nextKey"
    jsonText = jsonText.replace(/"\s+"([^"]+)":/g, '", "$1":')
    
    // Fix missing commas between array elements
    // Pattern: "item" "nextItem" -> "item", "nextItem"
    jsonText = jsonText.replace(/"\s+"([^"]+)"/g, '", "$1"')
    
    // Fix trailing commas before closing braces/brackets
    jsonText = jsonText.replace(/,(\s*[}\]])/g, '$1')
    
    // Fix missing closing braces/brackets
    const openBraces = (jsonText.match(/\{/g) || []).length
    const closeBraces = (jsonText.match(/\}/g) || []).length
    const openBrackets = (jsonText.match(/\[/g) || []).length
    const closeBrackets = (jsonText.match(/\]/g) || []).length
    
    // Add missing closing braces
    for (let i = 0; i < openBraces - closeBraces; i++) {
      jsonText += '}'
    }
    
    // Add missing closing brackets
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      jsonText += ']'
    }
    
    return jsonText
  }

  private repairJSONStructure(jsonText: string): string {
    // Fix common structural issues
    let repaired = jsonText
    
    // Fix missing commas between object properties
    repaired = repaired.replace(/"\s*"\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*":/g, '", "$1":')
    
    // Fix missing commas between array elements
    repaired = repaired.replace(/"\s*"\s*([^"]*?)"/g, '", "$1"')
    
    // Fix missing commas in object properties
    repaired = repaired.replace(/([^,}])\s*"([a-zA-Z_][a-zA-Z0-9_]*)"\s*:/g, '$1, "$2":')
    
    // Fix missing commas in arrays
    repaired = repaired.replace(/([^,]])\s*"([^"]*?)"/g, '$1, "$2"')
    
    // Fix trailing commas
    repaired = repaired.replace(/,(\s*[}\]])/g, '$1')
    
    // Ensure proper object/array closure
    const openBraces = (repaired.match(/\{/g) || []).length
    const closeBraces = (repaired.match(/\}/g) || []).length
    const openBrackets = (repaired.match(/\[/g) || []).length
    const closeBrackets = (repaired.match(/\]/g) || []).length
    
    // Add missing closing braces
    for (let i = 0; i < openBraces - closeBraces; i++) {
      repaired += '}'
    }
    
    // Add missing closing brackets
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      repaired += ']'
    }
    
    return repaired
  }

  private aggressiveJSONRepair(jsonText: string): string {
    console.log('Applying aggressive JSON repair...')
    
    // Extract the main JSON object
    const jsonMatch = jsonText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      return jsonText
    }
    
    let repaired = jsonMatch[0]
    
    // Remove all control characters and normalize
    repaired = repaired.replace(/[\x00-\x1F\x7F]/g, '')
    repaired = repaired.replace(/\s+/g, ' ')
    repaired = repaired.trim()
    
    // Fix missing quotes around string values
    repaired = repaired.replace(/: ([^",}\]]+?)(?=\s*[,}])/g, (match, value) => {
      // Only quote if it's not already quoted and not a number
      if (!value.startsWith('"') && !value.match(/^\d+(\.\d+)?$/)) {
        return `: "${value.trim()}"`
      }
      return match
    })
    
    // Fix missing commas between object properties
    repaired = repaired.replace(/"\s*"\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*":/g, '", "$1":')
    
    // Fix missing commas between array elements
    repaired = repaired.replace(/"\s*"\s*([^"]*?)"/g, '", "$1"')
    
    // Fix missing commas in object properties
    repaired = repaired.replace(/([^,}])\s*"([a-zA-Z_][a-zA-Z0-9_]*)"\s*:/g, '$1, "$2":')
    
    // Fix missing commas in arrays
    repaired = repaired.replace(/([^,]])\s*"([^"]*?)"/g, '$1, "$2"')
    
    // Remove trailing commas
    repaired = repaired.replace(/,(\s*[}\]])/g, '$1')
    
    // Ensure proper object/array closure
    const openBraces = (repaired.match(/\{/g) || []).length
    const closeBraces = (repaired.match(/\}/g) || []).length
    const openBrackets = (repaired.match(/\[/g) || []).length
    const closeBrackets = (repaired.match(/\]/g) || []).length
    
    // Add missing closing braces
    for (let i = 0; i < openBraces - closeBraces; i++) {
      repaired += '}'
    }
    
    // Add missing closing brackets
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      repaired += ']'
    }
    
    // Final validation - try to parse and fix any remaining issues
    try {
      JSON.parse(repaired)
      console.log('Aggressive repair successful')
    } catch (error) {
      console.log('Aggressive repair still has issues, but proceeding...')
    }
    
    return repaired
  }

  private extractCaseFromText(text: string, diseaseName: string, specialty: string, difficulty: string, patientProfile: any): any | null {
    try {
      // Extract key information using regex patterns
      const titleMatch = text.match(/"title":\s*"([^"]+)"/)
      const descriptionMatch = text.match(/"description":\s*"([^"]+)"/)
      const symptomsMatch = text.match(/"symptoms":\s*\[(.*?)\]/)
      const historyMatch = text.match(/"history":\s*\[(.*?)\]/)
      const labsMatch = text.match(/"labs":\s*\{([^}]+)\}/)
      const questionsMatch = text.match(/"expectedQuestions":\s*\[(.*?)\]/)
      const vitalSignsMatch = text.match(/"vitalSigns":\s*\{([^}]+)\}/)
      const physicalExamMatch = text.match(/"physicalExam":\s*\{([^}]+)\}/)
      
      // Build the case object
      const caseData: any = {
        title: titleMatch ? titleMatch[1] : `${specialty} Case - ${diseaseName}`,
        description: descriptionMatch ? descriptionMatch[1] : `A patient presenting with ${diseaseName} symptoms`,
        symptoms: this.extractArrayFromText(symptomsMatch ? symptomsMatch[1] : ''),
        history: this.extractArrayFromText(historyMatch ? historyMatch[1] : ''),
        labs: this.extractObjectFromText(labsMatch ? labsMatch[1] : ''),
        expectedQuestions: this.extractArrayFromText(questionsMatch ? questionsMatch[1] : ''),
        vitalSigns: this.extractObjectFromText(vitalSignsMatch ? vitalSignsMatch[1] : ''),
        physicalExam: this.extractObjectFromText(physicalExamMatch ? physicalExamMatch[1] : '')
      }
      
      // Validate that we have at least the basic required fields
      if (!caseData.title || !caseData.symptoms || !caseData.history || !caseData.labs || !caseData.expectedQuestions) {
        return null
      }
      
      return caseData
    } catch (error) {
      console.error('Error extracting case from text:', error)
      return null
    }
  }

  private extractArrayFromText(text: string): string[] {
    if (!text) return []
    
    // Extract quoted strings from the text
    const matches = text.match(/"([^"]+)"/g)
    if (matches) {
      return matches.map(match => match.replace(/"/g, ''))
    }
    
    // Fallback: split by comma and clean
    return text.split(',').map(item => item.trim().replace(/"/g, ''))
  }

  private extractObjectFromText(text: string): any {
    if (!text) return {}
    
    const obj: any = {}
    const pairs = text.split(',')
    
    for (const pair of pairs) {
      const colonIndex = pair.indexOf(':')
      if (colonIndex > 0) {
        const key = pair.substring(0, colonIndex).trim().replace(/"/g, '')
        const value = pair.substring(colonIndex + 1).trim().replace(/"/g, '')
        obj[key] = value
      }
    }
    
    return obj
  }
}

export const llmCaseGenerationService = new LLMCaseGenerationService()