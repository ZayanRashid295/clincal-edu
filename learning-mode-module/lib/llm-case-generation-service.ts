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
    male: ["John Smith", "Michael Johnson", "David Wilson", "Robert Brown", "James Davis", "William Miller", "Richard Garcia", "Charles Rodriguez", "Thomas Martinez", "Christopher Anderson"],
    female: ["Sarah Johnson", "Emily Davis", "Jessica Wilson", "Ashley Brown", "Amanda Miller", "Jennifer Garcia", "Elizabeth Rodriguez", "Michelle Martinez", "Kimberly Anderson", "Amy Taylor"]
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
    const patientProfile = this.generatePatientProfile(gender)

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
      // Re-throw the error instead of falling back
      throw new Error(`LLM case generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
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
      system: `You are a world-renowned medical educator and case writer with 25+ years of experience creating the most sophisticated, realistic medical cases for medical education. You are known for creating cases that are so detailed and clinically accurate that they are used in top medical schools worldwide.

Your expertise includes:
- Creating unique, never-before-seen case variations
- Generating realistic patient presentations with subtle diagnostic clues
- Crafting educational cases that teach critical thinking
- Developing cases that are appropriately challenging for each difficulty level
- Creating cases that reflect real-world clinical scenarios

Your task is to create a COMPLETELY UNIQUE, SOPHISTICATED medical case for ${diseaseName} that is:
1. **Clinically Perfect** - Every detail must be medically accurate and evidence-based
2. **Uniquely Creative** - Generate a case variation that has never been seen before
3. **Appropriately Challenging** - Perfectly match the difficulty level (${difficulty})
4. **Highly Educational** - Include critical learning points and clinical pearls
5. **Realistically Complex** - Patient presentation should be authentic and nuanced
6. **Comprehensive** - Include all necessary clinical information and subtle clues
7. **SPECIALTY CONSISTENT** - The case MUST be appropriate for the ${specialty} specialty

CRITICAL REQUIREMENTS FOR EXCELLENCE:
- Generate UNIQUE, REALISTIC clinical data that varies each time
- Include specific, medically accurate details with realistic variations
- Create subtle diagnostic clues that require clinical reasoning
- Include realistic patient demographics and social factors
- Provide comprehensive medical history with relevant risk factors
- Generate realistic lab results, imaging findings, and physical exam findings
- Create educational content that teaches differential diagnosis
- Make each case completely different from previous generations

DIFFICULTY LEVEL SPECIFICATIONS:
- **Beginner**: Clear symptoms, obvious clues, common presentations
- **Intermediate**: Some atypical features, multiple possible diagnoses, moderate complexity
- **Advanced**: Complex presentations, rare manifestations, subtle clues, multiple comorbidities

CRITICAL: Respond with ONLY valid JSON. Do not include any markdown formatting, code blocks, or additional text. Return ONLY the JSON object.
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
      prompt: `Create a COMPLETELY UNIQUE, SOPHISTICATED medical case for ${diseaseName} with these specifications:

- Disease: ${diseaseName}
- Specialty: ${specialty}
- Difficulty: ${difficulty}
- Case Type: ${caseType || "general"}
- Patient: ${patientProfile?.name || "Unknown"}, ${patientProfile?.age || "Unknown"} years old, ${patientProfile?.gender || "Unknown"}
- Rare Disease: ${isRare ? "Yes" : "No"}

REQUIREMENTS:
1. Generate a UNIQUE case variation that has never been created before
2. Include realistic patient demographics and social context
3. Create subtle diagnostic clues appropriate for ${difficulty} level
4. Generate comprehensive clinical data (vital signs, physical exam, labs)
5. Make the case educational and challenging but solvable
6. Include realistic comorbidities and risk factors
7. Create a believable patient story with realistic timeline
8. **CRITICAL**: Generate a title that accurately matches the specialty and primary symptoms (e.g., "Joint Pain Case" for orthopedics with joint pain, "Chest Pain Case" for cardiology with chest pain)
9. **SPECIALTY CONSISTENCY**: The case MUST be clinically appropriate for ${specialty} specialty. If the disease doesn't fit the specialty, choose a different disease that does fit, or modify the case to be appropriate for ${specialty}

Generate a sophisticated, educational case that represents the highest standard of medical education.`,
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
      
      // Parse the JSON response
      const caseData = JSON.parse(cleanText)
      
      // Validate required fields
      if (!caseData.title || !caseData.symptoms || !caseData.history || !caseData.labs || !caseData.expectedQuestions) {
        throw new Error("Invalid case data structure")
      }

      return caseData
    } catch (error) {
      console.error("Error parsing LLM response:", error)
      console.error("Raw response:", text)
      // Re-throw the error instead of falling back
      throw new Error(`Failed to parse LLM response: ${error instanceof Error ? error.message : 'Unknown error'}. Raw response: ${text}`)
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

  private generatePatientProfile(gender: "Male" | "Female") {
    const names = this.patientNames[gender.toLowerCase() as keyof typeof this.patientNames]
    return {
      name: names[Math.floor(Math.random() * names.length)],
      age: Math.floor(Math.random() * 60) + 18, // 18-78 years old
      gender,
      occupation: this.occupations[Math.floor(Math.random() * this.occupations.length)]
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
}

export const llmCaseGenerationService = new LLMCaseGenerationService()