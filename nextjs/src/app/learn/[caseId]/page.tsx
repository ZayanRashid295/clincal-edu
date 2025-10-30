"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { sampleCases } from "@/lib/data-models"
import { EnhancedLearningInterface } from "@/components/enhanced-learning-interface"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import { useShadowModeStore } from "@/shared/state/shadowModeStore"

export interface LearningSession {
  id: string
  caseId: string
  disease: string
  patientProfile: any
  conversation: any[]
  isComplete: boolean
  createdAt: string
  updatedAt: string
  // Shadow mode store state snapshot
  shadowModeState?: {
    states: any[]
    reportCache: any[]
    currentStep: number
    replayStates: any[]
    currentReplayStep: number
  }
}

export default function LearningPage() {
  const params = useParams()
  const caseId = params.caseId as string
  const [session, setSession] = useState<LearningSession | null>(null)
  const [medicalCase, setMedicalCase] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  
  // Get shadow mode store state
  const shadowModeStore = useShadowModeStore()

  useEffect(() => {
    console.log("🔍 [LEARN PAGE] Loading case with ID:", caseId)
    let medicalCase = sampleCases.find((c) => c.id === caseId)
    
    // If not found in sample cases, check localStorage for generated cases
    if (!medicalCase) {
      console.log("🔍 [LEARN PAGE] Case not found in sample cases, checking localStorage...")
      const generatedCaseData = localStorage.getItem('generatedCase')
      if (generatedCaseData) {
        try {
          const generatedCase = JSON.parse(generatedCaseData)
          console.log("✅ [LEARN PAGE] Found generated case in localStorage:", generatedCase.id)
          medicalCase = generatedCase
        } catch (parseError) {
          console.error("❌ [LEARN PAGE] Error parsing generated case:", parseError)
        }
      }
    }
    
    if (!medicalCase) {
      console.log("❌ [LEARN PAGE] No medical case found")
      setIsLoading(false)
      return
    }
    
    setMedicalCase(medicalCase)

    // Get the persisted shadow mode store state (Zustand with persist middleware)
    // The shadow mode store is already persisted, so we just need to load the session
    const storageKey = 'shadow-mode-store'
    const persistedData = localStorage.getItem(storageKey)
    
    let existingSession = null
    let hasShadowModeData = false
    
    if (persistedData) {
      try {
        const parsed = JSON.parse(persistedData)
        const storeState = parsed.state
        
        console.log("📦 [LEARN PAGE] Found shadow mode store data:", {
          states: storeState?.states?.length || 0,
          reports: storeState?.reportCache?.length || 0,
          currentStep: storeState?.currentStep
        })
        
        // Check if there's shadow mode data for this case
        if (storeState && (storeState.states?.length > 0 || storeState.reportCache?.length > 0)) {
          hasShadowModeData = true
          console.log("✅ [LEARN PAGE] Shadow mode data exists - will restore state")
        }
      } catch (error) {
        console.error("❌ [LEARN PAGE] Error parsing shadow mode store:", error)
      }
    }

    // Check for legacy localStorage session
    const legacySessionData = localStorage.getItem(`learn_${caseId}`)
    if (legacySessionData) {
      try {
        const legacySession = JSON.parse(legacySessionData)
        console.log("📜 [LEARN PAGE] Found legacy localStorage session")
        
        // If no shadow mode data exists, use legacy session
        if (!hasShadowModeData) {
          existingSession = legacySession
        }
      } catch (error) {
        console.error("❌ [LEARN PAGE] Error parsing legacy session:", error)
      }
    }

    if (existingSession) {
      console.log("🔄 [LEARN PAGE] Restoring existing session from localStorage")
      if (!existingSession.updatedAt) {
        existingSession.updatedAt = existingSession.createdAt || new Date().toISOString()
      }
      setSession(existingSession)
    } else if (hasShadowModeData) {
      // Create session from shadow mode store data
      console.log("🔄 [LEARN PAGE] Creating session from shadow mode store")
      const now = new Date().toISOString()
      const newSession: LearningSession = {
        id: `learn_${caseId}`,
        caseId,
        disease: medicalCase.disease,
        patientProfile: medicalCase.patientProfile,
        conversation: [], // Conversation is tracked in shadow mode store
        isComplete: false,
        createdAt: now,
        updatedAt: now,
      }
      setSession(newSession)
    } else {
      // Create new learning session and reset shadow mode store
      console.log("✨ [LEARN PAGE] Creating new learning session")
      shadowModeStore.reset()
      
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
    }

    setIsLoading(false)
  }, [caseId, shadowModeStore])

  const handleSessionUpdate = (updatedSession: LearningSession) => {
    console.log("💾 [LEARN PAGE] Session updated - shadow mode store is auto-persisted via Zustand")
    setSession(updatedSession)
    
    // Keep legacy localStorage for backward compatibility (optional)
    // The main state is now in shadow mode store which auto-persists
    const legacySession = {
      ...updatedSession,
      // Don't duplicate shadow mode store data in legacy storage
      shadowModeState: undefined
    }
    localStorage.setItem(`learn_${caseId}`, JSON.stringify(legacySession))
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


