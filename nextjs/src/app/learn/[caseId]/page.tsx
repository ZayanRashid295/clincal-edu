"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { sampleCases } from "@/lib/data-models"
import { EnhancedLearningInterface } from "@/components/enhanced-learning-interface"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"

export interface LearningSession {
  id: string
  caseId: string
  disease: string
  patientProfile: any
  conversation: any[]
  isComplete: boolean
  createdAt: string
  updatedAt: string
}

export default function LearningPage() {
  const params = useParams()
  const caseId = params.caseId as string
  const [session, setSession] = useState<LearningSession | null>(null)
  const [medicalCase, setMedicalCase] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    console.log("Loading case with ID:", caseId)
    let medicalCase = sampleCases.find((c) => c.id === caseId)
    
    // If not found in sample cases, check localStorage for generated cases
    if (!medicalCase) {
      console.log("Case not found in sample cases, checking localStorage...")
      const generatedCaseData = localStorage.getItem('generatedCase')
      if (generatedCaseData) {
        try {
          const generatedCase = JSON.parse(generatedCaseData)
          console.log("Found generated case in localStorage:", generatedCase.id)
          // For custom cases, use the case from localStorage regardless of ID mismatch
          // The localStorage contains the actual generated case data
          medicalCase = generatedCase
          console.log("Using generated case from localStorage (ID may differ from URL)")
        } catch (parseError) {
          console.error("Error parsing generated case:", parseError)
        }
      } else {
        console.log("No generated case found in localStorage")
      }
    } else {
      console.log("Found case in sample cases")
    }
    
    console.log("Final medical case data:", medicalCase)
    
    if (!medicalCase) {
      setIsLoading(false)
      return
    }
    
    setMedicalCase(medicalCase)

    // Check if there's an existing session in localStorage
    const existingSessionData = localStorage.getItem(`learn_${caseId}`)
    let existingSession = null
    
    if (existingSessionData) {
      try {
        existingSession = JSON.parse(existingSessionData)
      } catch (error) {
        console.error("Error parsing existing session:", error)
      }
    }

    if (existingSession) {
      // Ensure updatedAt exists for backward compatibility
      if (!existingSession.updatedAt) {
        existingSession.updatedAt = existingSession.createdAt || new Date().toISOString()
      }
      setSession(existingSession)
    } else {
      // Create new learning session
      const now = new Date().toISOString()
      const newSession: LearningSession = {
        id: `learn_${caseId}`,
        caseId,
        disease: medicalCase.disease,
        patientProfile: medicalCase.patientProfile,
        conversation: [],
        isComplete: false,
        createdAt: now,
        updatedAt: now,
      }
      setSession(newSession)
      localStorage.setItem(`learn_${caseId}`, JSON.stringify(newSession))
    }

    setIsLoading(false)
  }, [caseId])

  const handleSessionUpdate = (updatedSession: LearningSession) => {
    setSession(updatedSession)
    localStorage.setItem(`learn_${caseId}`, JSON.stringify(updatedSession))
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading shadow session...</p>
        </div>
      </div>
    )
  }

  if (!session || !medicalCase) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Case Not Found</h1>
          <p className="text-gray-600 mb-6">The requested shadow session case could not be found.</p>
          <Button onClick={() => (window.location.href = "/dashboard")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <EnhancedLearningInterface session={session} onSessionUpdate={handleSessionUpdate} medicalCase={medicalCase} />
    </div>
  )
}


