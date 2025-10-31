"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, AlertCircle, Play } from "lucide-react";
import { MedicalCase, LearningSession } from "@/shared/types/learning.types";
import { learningService } from "@/shared/services/learning/learning.service";
import { sampleCases } from "@/shared/data/sample-cases";
import CaseSelection from "./case-selection";
import { EnhancedLearningInterface } from "@/components/enhanced-learning-interface";
import { useAuth } from "@/shared/contexts/auth-context";
import { useShadowModeState } from "@/shared/hooks/useShadowModeState";
import CaseCompletionPopup from "./case-completion-popup";
import { useShadowModeStore } from "@/shared/state/shadowModeStore";
import { advanceState } from "@/shared/state/advanceState";
import ReplayModeInterface from "./replay-mode-interface";

interface ShadowModeContentProps {
  isFullScreen?: boolean;
}

type ViewMode = "landing" | "generate" | "nurse-report" | "selection" | "learning";

export default function ShadowModeContent({
  isFullScreen = false,
}: ShadowModeContentProps) {
  const { isAuthenticated, user } = useAuth();
  
  // Use custom hook for persistent state management
  const shadowModeState = useShadowModeState();
  
  // Check if the hook is properly initialized
  if (!shadowModeState) {
    return (
      <div className={containerClass}>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Initializing shadow mode...</p>
          </div>
        </div>
      </div>
    );
  }

  const {
    viewMode,
    selectedCase,
    currentSession,
    setViewMode,
    setSelectedCase,
    setCurrentSession,
    clearState: clearShadowModeState,
    hasIncompleteCase,
    getIncompleteCase,
    setInitializationFlag,
  } = shadowModeState;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isGeneratingCase, setIsGeneratingCase] = useState(false);
  const [nurseReportData, setNurseReportData] = useState<any>(null);
  const [isGeneratingNurseReport, setIsGeneratingNurseReport] = useState(false);
  
  // Replay mode state
  const [showReplayMode, setShowReplayMode] = useState(false);
  const [isStartingSimulation, setIsStartingSimulation] = useState(false);
  const [replayModeEnabled, setReplayModeEnabled] = useState(false);
  
  // Popup state for incomplete case handling
  const [showIncompleteCasePopup, setShowIncompleteCasePopup] = useState(false);
  const [incompleteCaseData, setIncompleteCaseData] = useState<{ case: MedicalCase | null; session: LearningSession | null }>({ case: null, session: null });
  
  // Shadow mode store for replay functionality
  const { 
    startReplayMode, 
    exitReplayMode, 
    addReplayState, 
    isReplayMode,
    replayStates 
  } = useShadowModeStore();
  
  // Case loading state
  const [allCases, setAllCases] = useState<MedicalCase[]>([]);
  const [casesLoading, setCasesLoading] = useState(false);
  const [casesError, setCasesError] = useState<string | null>(null);
  const casesLoadedRef = useRef(false);
  const loadingStartedRef = useRef(false);
  
  // Case generation form state
  const [caseFormData, setCaseFormData] = useState({
    specialty: "random",
    difficultyLevel: "intermediate",
    rareCase: false,
    caseType: "any"
  });

  // Local state management for Shadow Mode context

  const containerClass = isFullScreen
    ? "min-h-screen bg-background p-6"
    : "p-6";

  const maxWidthClass = isFullScreen
    ? "max-w-7xl mx-auto space-y-6"
    : "space-y-6";

  // New learning mode handlers
  const handleCaseSelect = async (caseId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      // Clear all shadow mode store data when starting a new case
      const { reset } = useShadowModeStore.getState();
      reset();
      
      // No need to clear localStorage - reports are managed by shadow mode store
      
      let medicalCase: MedicalCase;
      
      if (isAuthenticated && user) {
        // Try to get case from API if authenticated
        try {
          medicalCase = await learningService.getCaseById(caseId);
        } catch (apiError) {
          console.warn("⚠️ Failed to load case from API, using sample case:", apiError);
          // Fallback to sample case
          medicalCase = sampleCases.find(c => c.id === caseId) || sampleCases[0];
        }
      } else {
        // Use sample case if not authenticated
        medicalCase = sampleCases.find(c => c.id === caseId) || sampleCases[0];
      }
      
      setSelectedCase(medicalCase);

      // Create a new learning session
      const newSession: LearningSession = {
        id: `session-${Date.now()}`,
        caseId: caseId,
        disease: medicalCase.disease,
        patientProfile: medicalCase.patientProfile,
        conversation: [],
        isComplete: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setCurrentSession(newSession);
      setViewMode("learning");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load case");
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToSelection = () => {
    // Clear shadow mode store when going back to selection
    const { reset } = useShadowModeStore.getState();
    reset();
    
    setViewMode("selection");
    setSelectedCase(null);
    setCurrentSession(null);
  };

  const handleSessionUpdate = (session: LearningSession) => {
    setCurrentSession(session);
  };

  // Start simulation function
  const handleStartSimulation = async () => {
    if (!selectedCase || !currentSession) return;
    
    setIsStartingSimulation(true);
    try {
      // Start replay mode
      startReplayMode();
      
      // Generate the first state (Doctor Question)
      await generateReplayStates(selectedCase, currentSession);
      
      setShowReplayMode(true);
    } catch (error) {
      console.error("Error starting simulation:", error);
      setError("Failed to start simulation");
    } finally {
      setIsStartingSimulation(false);
    }
  };

  // Generate replay states function
  const generateReplayStates = async (caseData: MedicalCase, session: LearningSession) => {
    try {
      // State 1: Doctor Question + Doctor Thought + Differential Diagnosis
      const { question: doctorQuestion } = await fetch("/api/learning/doctor-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          currentCase: caseData, 
          patientInfo: session.patientProfile,
          reports: []
        })
      }).then(res => res.json());

      const { thought: doctorThought } = await fetch("/api/learning/doctor-thought", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentCase: caseData,
          patientInfo: session.patientProfile,
          conversation: [],
          instruction: "Generate exactly 2 lines of focused clinical reasoning that synthesizes all available patient data.",
          reports: []
        })
      }).then(res => res.json());

      const { diagnosis: doctorDifferentialDiagnosis } = await fetch("/api/learning/differential-diagnosis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentCase: caseData,
          doctorQuestion,
          doctorThought,
          reports: []
        })
      }).then(res => res.json());

      // Add State 1
      const state1 = {
        id: `state-1-${Date.now()}`,
        stateNumber: 1,
        timestamp: new Date().toISOString(),
        type: 'doctor-question' as const,
        doctorQuestion,
        doctorThought,
        doctorDifferentialDiagnosis,
        reports: [],
        canGoBack: false,
        canGoForward: true
      };
      addReplayState(state1);

      // State 2: Patient Response + Post-Response Differential Diagnosis
      const { response: patientResponse } = await fetch("/api/learning/patient-response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: doctorQuestion,
          context: {
            disease: caseData.disease,
            symptoms: caseData.symptoms || [],
            patientProfile: caseData.patientProfile || {}
          },
          currentCase: caseData
        })
      }).then(res => res.json());

      const { diagnosis: postResponseDifferentialDiagnosis } = await fetch("/api/learning/differential-diagnosis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentCase: caseData,
          doctorQuestion,
          doctorThought,
          patientResponse,
          reports: []
        })
      }).then(res => res.json());

      // Add State 2
      const state2 = {
        id: `state-2-${Date.now()}`,
        stateNumber: 2,
        timestamp: new Date().toISOString(),
        type: 'patient-response' as const,
        patientResponse,
        postResponseDifferentialDiagnosis,
        reports: [],
        canGoBack: true,
        canGoForward: true
      };
      addReplayState(state2);

      // Continue with more states as needed...
      // For now, we'll generate a few more states to demonstrate the flow
      
    } catch (error) {
      console.error("Error generating replay states:", error);
      throw error;
    }
  };

  // Handle continuing with previous incomplete case
  const handleContinuePreviousCase = () => {
    if (incompleteCaseData.case && incompleteCaseData.session) {
      setSelectedCase(incompleteCaseData.case);
      setCurrentSession(incompleteCaseData.session);
      setViewMode("learning");
      // Set initialization flag to allow future auto-restoration
      setInitializationFlag();
    }
    setShowIncompleteCasePopup(false);
  };

  // Handle starting a new case
  const handleStartNewCase = () => {
    // Clear any existing incomplete case data
    clearShadowModeState();
    
    // Also clear shadow mode store data
    const { reset } = useShadowModeStore.getState();
    reset();
    
    // No need to clear localStorage reports - they're managed by shadow mode store
    
    setShowIncompleteCasePopup(false);
    // Stay on landing page to allow user to select a new case
  };

  // Case generation handler
  const handleGenerateCase = async () => {
    setIsGeneratingCase(true);
    try {
      const response = await fetch("/api/cases/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          count: 1,
          specialty: caseFormData.specialty === "random" ? "" : caseFormData.specialty,
          difficulty: caseFormData.difficultyLevel,
          forceRare: caseFormData.rareCase,
          rareProbability: caseFormData.rareCase ? 1.0 : 0.08,
          caseType: caseFormData.caseType === "any" ? "outpatient" : caseFormData.caseType,
          useLLM: true
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to generate case: ${errorData.details || errorData.error || 'Unknown error'}`);
      }
      
      const data = await response.json();
      
      if (data.cases && data.cases.length > 0) {
        const generatedCase = data.cases[0];
        
        if (generatedCase.id) {
          // Store the generated case in localStorage for nurse report
          localStorage.setItem('generatedCase', JSON.stringify(generatedCase));
          
          // Add the generated case to our cases list
          setAllCases(prev => [generatedCase, ...prev]);
          
          // Navigate to nurse report step first
          setViewMode("nurse-report");
          setSelectedCase(generatedCase);
        } else {
          throw new Error("Generated case missing ID");
        }
      } else {
        throw new Error("No cases generated");
      }
    } catch (error) {
      console.error("Error generating case:", error);
      setError(error instanceof Error ? error.message : "Failed to generate case");
    } finally {
      setIsGeneratingCase(false);
    }
  };

  // Generate nurse report
  const generateNurseReport = async (medicalCase: any) => {
    setIsGeneratingNurseReport(true);
    try {
      const response = await fetch("/api/learning/nurse-report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          medicalCase,
          mode: "learning"
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate nurse report");
      }

      const reportData = await response.json();
      setNurseReportData(reportData);
    } catch (error) {
      console.error("Error generating nurse report:", error);
      setError(error instanceof Error ? error.message : "Failed to generate nurse report");
    } finally {
      setIsGeneratingNurseReport(false);
    }
  };

  // Handle proceeding to learning interface
  const handleProceedToLearning = async () => {
    if (!selectedCase) return;

    setIsLoading(true);
    try {
      // Generate nurse report if not already generated
      if (!nurseReportData) {
        await generateNurseReport(selectedCase);
      }

      // Create a new learning session with proper patient profile
      const newSession: LearningSession = {
        id: `session-${Date.now()}`,
        caseId: selectedCase.id,
        disease: selectedCase.disease,
        patientProfile: {
          name: selectedCase.patientProfile?.name || 'Patient',
          age: selectedCase.patientProfile?.age || selectedCase.age || 45,
          gender: selectedCase.patientProfile?.gender || selectedCase.gender || 'Unknown',
          occupation: selectedCase.patientProfile?.occupation || selectedCase.occupation || 'Unknown'
        },
        conversation: [],
        isComplete: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setCurrentSession(newSession);
      setViewMode("learning");
    } catch (error) {
      console.error("Error proceeding to learning:", error);
      setError(error instanceof Error ? error.message : "Failed to proceed to learning");
    } finally {
      setIsLoading(false);
    }
  };

  // Case loading logic to maintain Shadow Mode context
  useEffect(() => {
    const loadCases = async () => {
      // Check if user is authenticated first
      if (!isAuthenticated || !user) {
        console.log("🔒 User not authenticated, using sample cases for shadow mode");
        setAllCases(sampleCases);
        return;
      }

      // Check if cases are already loaded or loading has started
      if (casesLoadedRef.current || loadingStartedRef.current) {
        return; // Cases already loaded or loading started
      }

      // Set loading flags immediately to prevent duplicate calls
      loadingStartedRef.current = true;
      setCasesLoading(true);
      setCasesError(null);

      try {
        console.log("🔐 User is authenticated, loading cases from API...");
        const cases = await learningService.getAllCases();
        // Only set cases if we got a non-empty array
        if (Array.isArray(cases) && cases.length > 0) {
          setAllCases(cases);
          casesLoadedRef.current = true;
        } else {
          // Empty response, fall back to sample cases
          console.log("📋 API returned empty cases, using sample cases");
          setAllCases(sampleCases);
        }
      } catch (err) {
        console.warn("⚠️ Failed to load cases from API, falling back to sample cases:", err);
        // Fallback to sample cases if API fails - don't set error since we have sample cases
        setAllCases(sampleCases);
        // Only set error if sample cases also fail (shouldn't happen)
        if (!sampleCases || sampleCases.length === 0) {
          setCasesError("Failed to load cases. Please try again.");
        }
      } finally {
        setCasesLoading(false);
      }
    };

    loadCases();
  }, [isAuthenticated, user]); // Depend on authentication state

  // Check for incomplete cases on component mount AND auto-restore if coming from learning interface
  useEffect(() => {
    const checkAndRestoreSession = () => {
      // Check if there's a session to restore (from "Study Case More" button)
      if (typeof window !== "undefined") {
        const storedCase = localStorage.getItem("shadow-mode-selected-case");
        const storedSession = localStorage.getItem("shadow-mode-current-session");
        
        console.log("🔍 [SHADOW MODE] Checking for existing session:", {
          hasCase: !!storedCase,
          hasSession: !!storedSession,
          currentViewMode: viewMode,
          currentCase: !!selectedCase,
          currentSession: !!currentSession
        });
        
        // If we're on landing page but have stored case/session data, auto-restore it
        if (viewMode === "landing" && storedCase && storedSession && !selectedCase && !currentSession) {
          try {
            const caseData = JSON.parse(storedCase);
            const sessionData = JSON.parse(storedSession);
            
            console.log("✅ [SHADOW MODE] Auto-restoring session from storage");
            setSelectedCase(caseData);
            setCurrentSession(sessionData);
            setViewMode("learning");
            return; // Exit early, don't show incomplete case popup
          } catch (error) {
            console.error("❌ [SHADOW MODE] Error restoring session:", error);
          }
        }
      }
      
      // Otherwise, check for incomplete cases and show popup
      if (hasIncompleteCase() && viewMode === "landing") {
        const incompleteData = getIncompleteCase();
        setIncompleteCaseData(incompleteData);
        setShowIncompleteCasePopup(true);
      }
    };

    // Run check when component mounts or viewMode changes to landing
    if (viewMode === "landing" || (!selectedCase && !currentSession)) {
      checkAndRestoreSession();
    }
  }, [viewMode, hasIncompleteCase, getIncompleteCase, selectedCase, currentSession, setSelectedCase, setCurrentSession, setViewMode]);

  // Debug logging to understand the state
  useEffect(() => {
    console.log("Shadow Mode State:", {
      viewMode,
      selectedCase: !!selectedCase,
      currentSession: !!currentSession,
      showIncompleteCasePopup,
      hasIncompleteCase: hasIncompleteCase()
    });
  }, [viewMode, selectedCase, currentSession, showIncompleteCasePopup, hasIncompleteCase]);

  // Listen for replay mode trigger from enhanced learning interface
  useEffect(() => {
    const handleShowReplayMode = () => {
      console.log("📺 [SHADOW MODE] Received showReplayMode event");
      if (isReplayMode) {
        setShowReplayMode(true);
      }
    };

    window.addEventListener('showReplayMode', handleShowReplayMode);
    
    return () => {
      window.removeEventListener('showReplayMode', handleShowReplayMode);
    };
  }, [isReplayMode]);

  // Render replay mode if active
  if (showReplayMode && isReplayMode) {
    return (
      <ReplayModeInterface 
        onExitReplay={() => {
          setShowReplayMode(false);
          exitReplayMode();
        }}
      />
    );
  }

  // Render learning interface if case is selected
  if (viewMode === "learning" && selectedCase && currentSession) {
    return (
      <>
        <EnhancedLearningInterface
          session={currentSession}
          onSessionUpdate={handleSessionUpdate}
          medicalCase={selectedCase}
        />
        {/* Incomplete Case Popup */}
        <CaseCompletionPopup
          isOpen={showIncompleteCasePopup}
          onClose={() => setShowIncompleteCasePopup(false)}
          onContinueCase={handleContinuePreviousCase}
          onStartNew={handleStartNewCase}
          incompleteCase={incompleteCaseData.case}
          incompleteSession={incompleteCaseData.session}
        />
      </>
    );
  }


  // Render landing page
  if (viewMode === "landing") {
    return (
      <div className={containerClass}>
        <div className={maxWidthClass}>
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-4xl font-bold text-foreground">
              Shadow Mode Learning
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Practice medical interviews with AI-powered patients. Choose how you'd like to begin your learning journey.
            </p>
          </div>

          {/* Options */}
          <div className="grid md:grid-cols-2 gap-6 mt-8">
            {/* Generate Custom Case */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl p-8 border border-blue-200 hover:shadow-lg transition-shadow">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center mx-auto">
                  <span className="text-2xl">🎯</span>
                </div>
                <h3 className="text-xl font-semibold text-gray-900">Generate Custom Case</h3>
                <p className="text-gray-600">
                  Create a personalized medical case tailored to your learning needs and specialty focus.
                </p>
                <button
                  onClick={() => setViewMode("generate")}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  Generate Case
                </button>
              </div>
            </div>

            {/* Use Existing Cases */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl p-8 border border-green-200 hover:shadow-lg transition-shadow">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-green-600 rounded-full flex items-center justify-center mx-auto">
                  <span className="text-2xl">📚</span>
                </div>
                <h3 className="text-xl font-semibold text-gray-900">Use Existing Cases</h3>
                <p className="text-gray-600">
                  Browse and select from our curated collection of medical cases across various specialties.
                </p>
                <button
                  onClick={() => setViewMode("selection")}
                  className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  Browse Cases
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Incomplete Case Popup */}
        <CaseCompletionPopup
          isOpen={showIncompleteCasePopup}
          onClose={() => setShowIncompleteCasePopup(false)}
          onContinueCase={handleContinuePreviousCase}
          onStartNew={handleStartNewCase}
          incompleteCase={incompleteCaseData.case}
          incompleteSession={incompleteCaseData.session}
        />
      </div>
    );
  }

  // Render case generation form
  if (viewMode === "generate") {
    return (
      <div className={containerClass}>
        <div className={maxWidthClass}>
          {/* Header */}
          <div className="text-center space-y-4 mb-8">
            <button
              onClick={() => setViewMode("landing")}
              className="text-blue-600 hover:text-blue-700 font-medium flex items-center gap-2"
            >
              ← Back to Options
            </button>
            <h1 className="text-3xl font-bold text-foreground">Generate Custom Case</h1>
            <p className="text-muted-foreground">
              Configure your case parameters to create a personalized learning experience.
            </p>
          </div>

          {/* Generation Form */}
          <div className="max-w-2xl mx-auto">
            <div className="bg-white rounded-xl p-6 border border-gray-200 space-y-6">
              {/* Specialty */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Medical Specialty</label>
                <select
                  value={caseFormData.specialty}
                  onChange={(e) => setCaseFormData(prev => ({ ...prev, specialty: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="random">Random Specialty</option>
                  <option value="Cardiology">Cardiology</option>
                  <option value="Neurology">Neurology</option>
                  <option value="Gastroenterology">Gastroenterology</option>
                  <option value="Pulmonology">Pulmonology</option>
                  <option value="Endocrinology">Endocrinology</option>
                  <option value="Oncology">Oncology</option>
                  <option value="Emergency Medicine">Emergency Medicine</option>
                </select>
              </div>

              {/* Difficulty */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Difficulty Level</label>
                <select
                  value={caseFormData.difficultyLevel}
                  onChange={(e) => setCaseFormData(prev => ({ ...prev, difficultyLevel: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>

              {/* Case Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Case Type</label>
                <select
                  value={caseFormData.caseType}
                  onChange={(e) => setCaseFormData(prev => ({ ...prev, caseType: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="any">Any Type</option>
                  <option value="outpatient">Outpatient</option>
                  <option value="inpatient">Inpatient</option>
                  <option value="emergency">Emergency</option>
                </select>
              </div>

              {/* Rare Case */}
              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  id="rareCase"
                  checked={caseFormData.rareCase}
                  onChange={(e) => setCaseFormData(prev => ({ ...prev, rareCase: e.target.checked }))}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="rareCase" className="text-sm font-medium text-gray-700">
                  Generate a rare or unusual case
                </label>
              </div>

              {/* Generate Button */}
              <div className="pt-4">
                <button
                  onClick={handleGenerateCase}
                  disabled={isGeneratingCase}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {isGeneratingCase ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Generating Case...
                    </>
                  ) : (
                    "Generate Case"
                  )}
                </button>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-red-600 text-sm">{error}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render nurse report
  if (viewMode === "nurse-report" && selectedCase) {
    return (
      <div className={containerClass}>
        <div className={maxWidthClass}>
          {/* Header */}
          <div className="text-center space-y-4 mb-8">
            <button
              onClick={() => setViewMode("landing")}
              className="text-blue-600 hover:text-blue-700 font-medium flex items-center gap-2"
            >
              ← Back to Options
            </button>
            <h1 className="text-3xl font-bold text-foreground">Nurse Report</h1>
            <p className="text-muted-foreground">
              Review the nursing assessment before beginning your learning session.
            </p>
          </div>

          {/* Nurse Report Content */}
          <div className="max-w-4xl mx-auto">
            {isGeneratingNurseReport ? (
              <div className="bg-white rounded-xl p-8 border border-gray-200 text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Generating Nurse Report</h3>
                <p className="text-gray-600">Please wait while we prepare the nursing assessment...</p>
              </div>
            ) : nurseReportData ? (
              <div className="bg-white rounded-xl p-6 border border-gray-200 space-y-6">
                {/* Patient Information */}
                <div className="border-b pb-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">Patient Information</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Name:</span>
                      <span className="ml-2 font-medium">{selectedCase.patientProfile?.name || 'Patient'}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Age:</span>
                      <span className="ml-2 font-medium">{selectedCase.patientProfile?.age || 'Not specified'}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Gender:</span>
                      <span className="ml-2 font-medium">{selectedCase.patientProfile?.gender || 'Not specified'}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Chief Complaint:</span>
                      <span className="ml-2 font-medium">{selectedCase.symptoms?.[0] || 'Not specified'}</span>
                    </div>
                  </div>
                </div>

                {/* Vital Signs */}
                {nurseReportData.vitalSigns && (
                  <div className="border-b pb-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Vital Signs</h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Blood Pressure:</span>
                        <span className="ml-2 font-medium">{nurseReportData.vitalSigns.bloodPressure}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">Heart Rate:</span>
                        <span className="ml-2 font-medium">{nurseReportData.vitalSigns.heartRate} bpm</span>
                      </div>
                      <div>
                        <span className="text-gray-600">Temperature:</span>
                        <span className="ml-2 font-medium">{nurseReportData.vitalSigns.temperature}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">Respiratory Rate:</span>
                        <span className="ml-2 font-medium">{nurseReportData.vitalSigns.respiratoryRate} /min</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Clinical Notes */}
                {nurseReportData.clinicalNotes && (
                  <div className="border-b pb-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Clinical Notes</h3>
                    <p className="text-gray-700 leading-relaxed">{nurseReportData.clinicalNotes}</p>
                  </div>
                )}

                {/* Initial Assessment */}
                {nurseReportData.initialAssessment && (
                  <div className="border-b pb-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Initial Assessment</h3>
                    <p className="text-gray-700 leading-relaxed">{nurseReportData.initialAssessment}</p>
                  </div>
                )}

                {/* Practice Guidelines */}
                {nurseReportData.practiceGuidelines && (
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Learning Guidelines</h3>
                    <p className="text-gray-700 leading-relaxed">{nurseReportData.practiceGuidelines}</p>
                  </div>
                )}

                {/* Proceed Button */}
                <div className="pt-6">
                  <button
                    onClick={handleProceedToLearning}
                    disabled={isLoading}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    {isLoading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Starting Learning Session...
                      </>
                    ) : (
                      "Start Learning Session"
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-xl p-8 border border-gray-200 text-center">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">📋</span>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Ready to Generate Report</h3>
                <p className="text-gray-600 mb-4">Click the button below to generate the nursing assessment.</p>
                <button
                  onClick={() => generateNurseReport(selectedCase)}
                  disabled={isGeneratingNurseReport}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
                >
                  Generate Nurse Report
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Render case selection
  if (viewMode === "selection") {
    return (
      <>
        <CaseSelection
          onCaseSelect={handleCaseSelect}
          isFullScreen={isFullScreen}
          cases={allCases}
          isLoading={casesLoading}
          error={casesError}
          onBack={() => setViewMode("landing")}
        />
        {/* Incomplete Case Popup */}
        <CaseCompletionPopup
          isOpen={showIncompleteCasePopup}
          onClose={() => setShowIncompleteCasePopup(false)}
          onContinueCase={handleContinuePreviousCase}
          onStartNew={handleStartNewCase}
          incompleteCase={incompleteCaseData.case}
          incompleteSession={incompleteCaseData.session}
        />
      </>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div className={containerClass}>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Loading case...</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={containerClass}>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <AlertCircle className="h-8 w-8 text-destructive mx-auto mb-4" />
            <p className="text-destructive mb-2">Error loading case</p>
            <p className="text-sm text-muted-foreground mb-4">{error}</p>
            <Button onClick={handleBackToSelection} variant="outline">
              Back to Case Selection
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Default fallback - return to landing page
  return (
    <div className={containerClass}>
      <div className={maxWidthClass}>
        {/* Header */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold text-foreground">
            Shadow Mode Learning
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Practice medical interviews with AI-powered patients. Choose how you'd like to begin your learning journey.
          </p>
        </div>

        {/* Options */}
        <div className="grid md:grid-cols-2 gap-6 mt-8">
          {/* Generate Custom Case */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl p-8 border border-blue-200 hover:shadow-lg transition-shadow">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center mx-auto">
                <span className="text-2xl">🎯</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Generate Custom Case</h3>
              <p className="text-gray-600">
                Create a personalized medical case tailored to your learning needs and specialty focus.
              </p>
              <button
                onClick={() => setViewMode("generate")}
                className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Generate Case
              </button>
            </div>
          </div>

          {/* Select Existing Case */}
          <div className="bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl p-8 border border-green-200 hover:shadow-lg transition-shadow">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-green-600 rounded-full flex items-center justify-center mx-auto">
                <span className="text-2xl">📚</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Select Existing Case</h3>
              <p className="text-gray-600">
                Choose from our curated collection of medical cases across different specialties and difficulty levels.
              </p>
              <button
                onClick={() => setViewMode("selection")}
                className="w-full bg-green-600 text-white py-3 px-6 rounded-lg hover:bg-green-700 transition-colors font-medium"
              >
                Browse Cases
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {/* Incomplete Case Popup */}
      <CaseCompletionPopup
        isOpen={showIncompleteCasePopup}
        onClose={() => setShowIncompleteCasePopup(false)}
        onContinueCase={handleContinuePreviousCase}
        onStartNew={handleStartNewCase}
        incompleteCase={incompleteCaseData.case}
        incompleteSession={incompleteCaseData.session}
      />
    </div>
  );
}
