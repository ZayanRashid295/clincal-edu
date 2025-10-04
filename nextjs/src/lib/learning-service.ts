export interface LearningConversationMessage {
  role: "doctor" | "patient" | "student"
  content: string
  explanation?: string
  timestamp: string
}

export interface LearningSession {
  id: string
  caseId: string
  disease: string
  patientProfile: {
    name: string
    age: number
    gender: string
    occupation: string
  }
  conversation: LearningConversationMessage[]
  isComplete: boolean
  createdAt: string
  updatedAt: string
}

// Sample cases for fallback
export const sampleCases = [
  {
    id: "case-001",
    title: "Chest Pain Case",
    disease: "Myocardial Infarction",
    specialty: "Cardiology",
    difficulty: "Intermediate",
    symptoms: ["chest pain", "shortness of breath", "nausea"],
    patientProfile: {
      name: "John Smith",
      age: 55,
      gender: "Male",
      occupation: "Office Worker"
    }
  }
]