"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useTheme } from "@/shared/contexts/theme-context";
import type {
  LearningSession,
  ChatMessage,
} from "@/shared/types/learning.types";
import { learningService } from "@/shared/services/learning/learning.service";
import { sampleCases } from "@/shared/data/sample-cases";
import { MedicalReportModal } from "@/shared/components/shadow-mode/medical-report-modal";
import { ReportTypeSelectionModal } from "@/shared/components/shadow-mode/report-type-selection-modal";
import { ReportManagementModal } from "@/shared/components/shadow-mode/report-management-modal";
import { SmartReportPopup } from "@/shared/components/shadow-mode/smart-report-popup";
import { AnimatedReportCards } from "@/shared/components/shadow-mode/animated-report-cards";
import { reportDetectionService, type DetectedTest } from "@/lib/report-detection-service";
import { parallelReportGenerationService, type ReportGenerationResult, type GenerationProgress } from "@/lib/parallel-report-generation-service";
import { duplicateTestPreventionService } from "@/lib/duplicate-test-prevention-service";
import { 
  differentialDiagnosisService,
  type DifferentialDiagnosisItem,
} from "@/shared/services/learning/differential-diagnosis.service";
import { useShadowModeStore, type Report } from "@/shared/state/shadowModeStore";
import {
  conversationTerminationService,
  type TerminationDecision,
} from "@/shared/services/learning/conversation-termination.service";
import { soapPlanParserService } from "@/shared/services/learning/soap-plan-parser.service";
import { parallelReportGenerationService as soapReportGenerationService } from "@/shared/services/learning/parallel-report-generation.service";
import {
  ArrowLeft,
  ChevronLeft,
  Play,
  Pause,
  MessageCircle,
  FileText,
  User,
  Users,
  Stethoscope,
  HelpCircle,
  Clock,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Sparkles,
  Pill,
  FlaskConical,
  BookOpen,
  Brain,
  Star,
  GraduationCap,
  Heart,
  Activity,
  Target,
  Zap,
  ChevronRight,
  Lightbulb,
  Award,
  TrendingUp,
  Mic,
  Video,
  Settings,
  Share,
  Download,
  RefreshCw,
  Eye,
  EyeOff,
  Send,
  X,
  Minimize2,
  ChevronDown,
  ChevronUp,
  PauseCircle,
  PlayCircle,
  Sun,
  Moon,
  Shield,
  Loader2,
  ClipboardList,
} from "lucide-react";

interface LearningInterfaceProps {
  session: LearningSession;
  onSessionUpdate: (session: LearningSession) => void;
  medicalCase?: any;
  isFullHeight?: boolean;
  onEndCase?: () => void;
}

export function EnhancedLearningInterface({
  session,
  onSessionUpdate,
  medicalCase: propMedicalCase,
  isFullHeight = true,
  onEndCase,
}: LearningInterfaceProps) {
  const { config } = useTheme();

  // Helper: normalize reports for prompts
  const mapReportsForPrompt = (reports: Report[]): Array<{ type: string; summary: string; fullReport: string }> => {
    return (reports || []).map((r: Report) => ({
      type: r.type,
      summary: r.summary,
      fullReport: (r.fullReport || (r as any).reportContent || r.summary) as string,
    }));
  };

  // Helper: robust source of reports for follow-up
  const getReportsForPrompt = (): Report[] => {
    const available = (getAllReports() as Report[]) || [];
    if (available.length > 0) return available;
    const initial = getInitialSessionData ? (getInitialSessionData()?.reports as Report[] | undefined) : undefined;
    return initial && initial.length > 0 ? initial : [];
  };

  // Helper: merged conversation for prompts (initial + current in follow-up)
  const getConversationForPrompt = (): ChatMessage[] => {
    const currentConv = (session?.conversation || []) as ChatMessage[];
    if (getCurrentSessionPhase() === 'follow-up') {
      const initialConv = (getInitialSessionData?.() as any)?.conversation || [];
      const merged = [...initialConv, ...currentConv];
      console.log(`📊 [CONVERSATION MERGE] Initial: ${initialConv.length}, Current: ${currentConv.length}, Merged: ${merged.length}`);
      return merged;
    }
    return currentConv;
  };
  
  // Utility function to handle dark mode classes consistently
  const getDarkModeClasses = (lightClass: string, darkClass: string) => {
    return `${lightClass} dark:${darkClass}`;
  };
  
  // Hydration state to prevent SSR/client mismatch
  const [isHydrated, setIsHydrated] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasLoadedSession, setHasLoadedSession] = useState(false);
  const [showPatientDetails, setShowPatientDetails] = useState(true);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const thoughtsScrollRef = useRef<HTMLDivElement>(null);

  // AI Supervisor state
  const [aiSupervisorEnabled, setAiSupervisorEnabled] = useState<boolean>(true);
  const [supervisorInterventions, setSupervisorInterventions] = useState<any[]>([]);
  
  // Nurse Report state
  const [nurseReportData, setNurseReportData] = useState<any>(null);
  const [isLoadingNurseReport, setIsLoadingNurseReport] = useState(false);
  
  // Patient Information Modal state
  const [showPatientInfoModal, setShowPatientInfoModal] = useState(false);
  
  // Medical Report state
  const [showMedicalReportModal, setShowMedicalReportModal] = useState(false);
  const [showReportTypeSelection, setShowReportTypeSelection] = useState(false);
  const [showReportManagement, setShowReportManagement] = useState(false);
  const [medicalReport, setMedicalReport] = useState<any>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [conversationPaused, setConversationPaused] = useState(false);
  const [selectedReportType, setSelectedReportType] = useState<string>('');
  
  // Intelligent Report Generation state
  const [showSmartReportPopup, setShowSmartReportPopup] = useState(false);
  const [detectedTests, setDetectedTests] = useState<DetectedTest[]>([]);
  const [currentDoctorThought, setCurrentDoctorThought] = useState<string>('');
  const [isGeneratingMultipleReports, setIsGeneratingMultipleReports] = useState(false);
  const [generationProgress, setGenerationProgress] = useState<GenerationProgress>({ completed: 0, total: 0 });
  const [showGeneratedReports, setShowGeneratedReports] = useState(false);
  
  // Track report states during live conversation - now using shadow mode store
  // const [liveReportStates, setLiveReportStates] = useState<Array<{
  //   id: string;
  //   timestamp: string;
  //   reports: any[];
  //   doctorThoughtId: string;
  //   conversationIndex: number;
  // }>>([]);

  // Shadow mode store for reports and replay
  const shadowStore = useShadowModeStore() as any;
  const { 
    getAllReports, 
    addReportToCache, 
    addReportState,
    startReplayMode, 
    exitReplayMode, 
    addReplayState, 
    isReplayMode,
    replayStates,
    currentReplayStep,
    nextReplayState,
    prevReplayState,
    getCurrentReplayState,
    getCurrentStateReports,
  } = shadowStore;
  // Session phase management (from store - use fallback defaults)
  // Helper function to always get current session phase from store (not stale)
  const getCurrentSessionPhase = useCallback((): 'initial' | 'follow-up' => {
    const currentPhase = shadowStore.getSessionPhase ? shadowStore.getSessionPhase() : (shadowStore.sessionPhase || 'initial');
    return currentPhase;
  }, [shadowStore]);
  
  const sessionPhase: 'initial' | 'follow-up' = getCurrentSessionPhase();
  const moveToFollowUp = shadowStore.moveToFollowUp;
  const getInitialSessionData = shadowStore.getInitialSessionData || (() => shadowStore.initialSessionData || null);
  const getFollowUpSessionData = shadowStore.getFollowUpSessionData || (() => shadowStore.followUpSessionData || null);

  // Debug: Monitor state changes (reduced logging)
  useEffect(() => {
    if (showSmartReportPopup) {
      console.log("🔍 [STATE DEBUG] Smart popup opened");
    }
  }, [showSmartReportPopup]);

  // Generate replay states from conversation history
  // Helper function to get current active mode
  const getCurrentMode = (): string => {
    if (studentQuestionMode) return 'student';
    if (debugMode) return 'debug';
    // Add other mode checks here as needed
    return 'normal';
  };

  const generateReplayStatesFromConversation = async () => {
    try {
      // Clear existing replay states and start fresh
      const { replayStates, ...rest } = useShadowModeStore.getState();
      useShadowModeStore.setState({
        ...rest,
        isReplayMode: true,
        replayMode: true,
        currentReplayStep: 0,
        replayStates: []
      });
      
      const conversation = session.conversation || [];
      const allReports = getAllReports();
      const currentMode = getCurrentMode();
      
      console.log("🔍 [REPLAY DEBUG] Starting replay generation with", conversation.length, "messages and", allReports.length, "reports");
      console.log("🔍 [REPLAY DEBUG] Current mode:", currentMode);
      console.log("🔍 [REPLAY DEBUG] All reports:", (allReports as Report[]).map((r: Report) => ({ type: r.type, timestamp: r.timestamp })));
      
      let stateNumber = 1;
      
      // Process conversation messages in order
      for (let i = 0; i < conversation.length; i++) {
        const message = conversation[i];
        
        if (message.role === 'doctor') {
          // Calculate the current question index (doctor questions are at even indices: 0, 2, 4, etc.)
          const currentQuestionIndex = Math.floor(i / 2);
          
          // Find intervention for this doctor question if any
          const intervention = supervisorInterventions.find(
            (int) => int.question === message.content && int.role === 'doctor'
          );
          
          // State: Doctor Question + Thought + Differential Diagnosis (all together)
          const doctorTurnState = {
            id: `state-${stateNumber}-${Date.now()}`,
            stateNumber,
            timestamp: message.timestamp || new Date().toISOString(),
            type: 'doctor-turn' as const,
            mode: currentMode,
            doctorQuestion: message.content,
            doctorThought: doctorThoughts[currentQuestionIndex]?.thought || "Clinical reasoning completed",
            doctorDifferentialDiagnosis: differentialDiagnosis,
            intervention: intervention || undefined,
            reports: [],
            canGoBack: stateNumber > 1,
            canGoForward: true
          };
          addReplayState(doctorTurnState);
          console.log(`🔍 [REPLAY DEBUG] Added doctor turn state ${stateNumber}:`, doctorTurnState.doctorQuestion?.substring(0, 50));
          stateNumber++;
          
          // Group reports by questionIndex - get all reports generated for this specific doctor question
          const reportsForThisQuestion = (allReports as Report[]).filter((report: Report) => 
            report.questionIndex === currentQuestionIndex
          );
          
          if (reportsForThisQuestion.length > 0) {
            const reportReplayState = {
              id: `state-${stateNumber}-${Date.now()}`,
              stateNumber,
              timestamp: new Date().toISOString(),
              type: 'reports-generated' as const,
              mode: currentMode,
              reports: reportsForThisQuestion,
              canGoBack: stateNumber > 1,
              canGoForward: true
            } as any;
            addReplayState(reportReplayState);
            console.log(`🔍 [REPLAY DEBUG] Added report state ${stateNumber} for question ${currentQuestionIndex}:`, reportsForThisQuestion.length, "reports", (reportsForThisQuestion as Report[]).map((r: Report) => r.type));
            stateNumber++;
          }
          
        } else if (message.role === 'patient') {
          // State: Patient Response + Post-Response Differential Diagnosis (all together)
          const patientTurnState = {
            id: `state-${stateNumber}-${Date.now()}`,
            stateNumber,
            timestamp: message.timestamp || new Date().toISOString(),
            type: 'patient-turn' as const,
            mode: currentMode,
            patientResponse: message.content,
            postResponseDifferentialDiagnosis: differentialDiagnosis,
            reports: [],
            canGoBack: stateNumber > 1,
            canGoForward: true
          };
          addReplayState(patientTurnState);
          console.log(`🔍 [REPLAY DEBUG] Added patient turn state ${stateNumber}:`, patientTurnState.patientResponse?.substring(0, 50));
          stateNumber++;
          
          // No reports after patient responses - they're distributed after doctor questions
        }
      }
      
      // Add SOAP Note state if available
      if (soapNote) {
        const soapState = {
          id: `state-${stateNumber}-${Date.now()}`,
          stateNumber,
          timestamp: new Date().toISOString(),
          type: 'soap-note' as const,
          mode: currentMode,
          soapNote: soapNote,
          reports: [],
          canGoBack: stateNumber > 1,
          canGoForward: true
        };
        addReplayState(soapState);
        console.log(`🔍 [REPLAY DEBUG] Added SOAP note state ${stateNumber}`);
        stateNumber++;
      }
      
      // Add Prescription state if available
      if (prescription) {
        const prescriptionState = {
          id: `state-${stateNumber}-${Date.now()}`,
          stateNumber,
          timestamp: new Date().toISOString(),
          type: 'prescription' as const,
          mode: currentMode,
          prescription: prescription,
          reports: [],
          canGoBack: stateNumber > 1,
          canGoForward: true
        };
        addReplayState(prescriptionState);
        console.log(`🔍 [REPLAY DEBUG] Added prescription state ${stateNumber}`);
        stateNumber++;
      }
      
      // Add individual report states for final reports
      if (finalReports && finalReports.length > 0) {
        for (const report of finalReports) {
          const reportState = {
            id: `state-${stateNumber}-${Date.now()}`,
            stateNumber,
            timestamp: report.timestamp || new Date().toISOString(),
            type: 'report' as const,
            mode: currentMode,
            reportType: report.type,
            reportContent: report.fullReport || report.summary,
            reports: [report],
            canGoBack: stateNumber > 1,
            canGoForward: true
          };
          addReplayState(reportState);
          console.log(`🔍 [REPLAY DEBUG] Added final report state ${stateNumber}: ${report.type}`);
          stateNumber++;
        }
      }
      
      console.log(`🔍 [REPLAY DEBUG] Generated ${stateNumber - 1} total states (including SOAP, Prescription, and Final Reports)`);
      
      // Debug: Check the actual replay states array
      const finalReplayStates = useShadowModeStore.getState().replayStates;
      console.log(`🔍 [REPLAY DEBUG] Final replay states count:`, finalReplayStates.length);
      console.log(`🔍 [REPLAY DEBUG] Final replay states:`, finalReplayStates.map((state, index) => ({
        index: index + 1,
        type: state.type,
        hasReports: state.reports?.length > 0,
        reportCount: state.reports?.length || 0
      })));
      
      // Additional debug: Verify the store state
      const storeState = useShadowModeStore.getState();
      console.log(`🔍 [REPLAY DEBUG] Store state after generation:`, {
        isReplayMode: storeState.isReplayMode,
        replayMode: storeState.replayMode,
        currentReplayStep: storeState.currentReplayStep,
        replayStatesLength: storeState.replayStates.length
      });
      
      // Update the last state to not have canGoForward
      if (finalReplayStates.length > 0) {
        const lastState = finalReplayStates[finalReplayStates.length - 1];
        lastState.canGoForward = false;
      }
      
      // Start replay mode in the shadow mode interface
      startReplayMode(getCurrentMode());
      
      // Trigger navigation to replay mode by dispatching a custom event
      // The shadow mode interface will listen for this and render the replay interface
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('showReplayMode'));
      }
      
    } catch (error) {
      console.error("Error generating replay states:", error);
    }
  };

  useEffect(() => {
    console.log("🔍 [STATE DEBUG] detectedTests changed:", detectedTests.length, detectedTests);
  }, [detectedTests]);

  useEffect(() => {
    console.log("🔍 [STATE DEBUG] currentDoctorThought changed:", currentDoctorThought?.substring(0, 50) + "...");
  }, [currentDoctorThought]);
  
  // Focus management for accessibility
  const mainContentRef = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState<string>("");

  // Ensure hydration is complete before rendering theme-dependent content
  useEffect(() => {
    setIsHydrated(true);
  }, []);
  
  const isDarkMode = isHydrated && config.theme === "dark";

  // Fetch nurse report data
  const fetchNurseReport = async () => {
    if (!propMedicalCase || nurseReportData) return;
    
    setIsLoadingNurseReport(true);
    try {
      const response = await fetch('/api/learning/nurse-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          medicalCase: propMedicalCase,
          mode: 'learning'
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setNurseReportData(data);
      } else {
        console.error('Failed to fetch nurse report:', await response.text());
      }
    } catch (error) {
      console.error('Error fetching nurse report:', error);
    } finally {
      setIsLoadingNurseReport(false);
    }
  };

  // Generate medical report - go directly to report type selection
  const generateMedicalReport = async () => {
    if (!session || !propMedicalCase) return;
    
    // Pause conversation for report generation (but don't interrupt current speech)
    setConversationPaused(true);
    console.log("Conversation paused for report generation - blocking new API calls");
    
    // Show report type selection directly
    setShowReportTypeSelection(true);
  };

  // Handle generating new report from report management modal
  const handleGenerateNewReport = async (reportType: string) => {
    setSelectedReportType(reportType);
    setShowReportManagement(false);
    setShowReportTypeSelection(true);
  };

  // Handle report type selection
  const handleReportTypeSelected = async (reportType: string) => {
    setSelectedReportType(reportType);
    setShowReportTypeSelection(false);
    setIsGeneratingReport(true);
    setConversationPaused(true);
    
    try {
      const response = await fetch("/api/learning/generate-report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requestedReports: [reportType],
          currentCase: {
            chiefComplaint: propMedicalCase.chiefComplaint || 'Not specified',
            symptoms: propMedicalCase.symptoms || [],
            disease: propMedicalCase.disease || 'Unknown'
          },
          patientInfo: {
            name: propMedicalCase.patientProfile?.name || propMedicalCase?.patientProfile?.name || 'Patient',
            age: propMedicalCase.patientProfile?.age || propMedicalCase?.age || 45,
            gender: propMedicalCase.patientProfile?.gender || propMedicalCase?.gender || 'Unknown'
          }
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate medical report");
      }

      const data = await response.json();
      if (data.success && data.reports && data.reports.length > 0) {
        // Use the first report from the new API format
        const report = data.reports[0];
        
        // Add questionIndex to track which conversation turn generated this report
        const currentQuestionIndex = Math.floor(session.conversation.length / 2);
        const reportWithMetadata = {
          ...report,
          questionIndex: currentQuestionIndex,
          conversationLength: session.conversation.length
        };
        
        // Add to cache with metadata
        addReportToCache(reportWithMetadata);
        console.log("📋 [SHADOW STORE] Added single report to cache:", report.type, "for question index:", currentQuestionIndex);
        
        setMedicalReport({
          report_type: report.type,
          findings: report.reportContent || report.fullReport || report.summary,
          impression: report.summary,
          recommendations: '',
          generated_at: report.timestamp,
          raw_content: report.reportContent || report.fullReport || report.summary
        });
        setShowMedicalReportModal(true);
      } else {
        throw new Error(data.error || "Failed to generate report");
      }
    } catch (error) {
      console.error("Error generating medical report:", error);
      // Reset pause state on error
      setConversationPaused(false);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  // Resume conversation after report
  const resumeConversation = async () => {
    // Reports are now managed by shadow mode store - no need for localStorage
    console.log("Resuming conversation - reports are managed by shadow mode store");
    
    setConversationPaused(false);
    setShowMedicalReportModal(false);
    setMedicalReport(null);
    setSelectedReportType('');
    console.log("Conversation resumed - continuing from where we left off");
    
    // The useEffect will handle the actual continuation
    // No need to call continueConversation here to avoid double execution
  };

  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);

  // Fetch nurse report on component mount
  useEffect(() => {
    if (propMedicalCase && !nurseReportData) {
      fetchNurseReport();
    }
  }, [propMedicalCase]);

  // Student Question Toggle state
  const [studentQuestionMode, setStudentQuestionMode] = useState<boolean>(false);
  const [studentQuestionInput, setStudentQuestionInput] = useState<string>("");
  
  // Ask Doctor Popup state
  const [showAskDoctorPopup, setShowAskDoctorPopup] = useState<boolean>(false);
  const [askDoctorQuestion, setAskDoctorQuestion] = useState<string>("");
  const [askDoctorResponse, setAskDoctorResponse] = useState<string>("");

  // Doctor question explanations state
  const [questionExplanations, setQuestionExplanations] = useState<Map<string, string>>(new Map());
  const [loadingExplanations, setLoadingExplanations] = useState<Set<string>>(new Set());

  // Debug and Conversation Mode state
  const [debugMode, setDebugMode] = useState<boolean>(false);
  const [conversationMode, setConversationMode] = useState<"auto" | "manual">("manual");
  const [messageTimings, setMessageTimings] = useState<Map<string, { apiTime: number; speechTime: number }>>(new Map());


  // Record and playback state
  const [conversationHistory, setConversationHistory] = useState<ChatMessage[]>([]);
  const [currentPlaybackIndex, setCurrentPlaybackIndex] = useState(0);
  const [isPlaybackMode, setIsPlaybackMode] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [playbackInterval, setPlaybackInterval] = useState<NodeJS.Timeout | null>(null);
  
  // State navigation for manual mode (Back/Next functionality)
  interface ConversationState {
    messages: ChatMessage[];
    thoughts: Array<{ time: string; thought: string; apiTime?: number; loading?: boolean }>;
    diagnosis: DifferentialDiagnosisItem[];
    timestamp: string;
  }
  
  // Use refs for immediate, synchronous state management
  const conversationStatesRef = useRef<ConversationState[]>([]);
  const [conversationStates, setConversationStates] = useState<ConversationState[]>([]);
  const [currentStateIndex, setCurrentStateIndex] = useState<number>(-1);
  const currentStateIndexRef = useRef<number>(-1);
  const isNavigatingRef = useRef(false);
  
  // Refs to track latest values for state saving
  const latestDifferentialDiagnosisRef = useRef<DifferentialDiagnosisItem[]>([]);
  
  // Keep refs in sync with state
  useEffect(() => {
    conversationStatesRef.current = conversationStates;
    currentStateIndexRef.current = currentStateIndex;
  }, [conversationStates, currentStateIndex]);
  
  // Historical thoughts and diagnosis for replay
  const [historicalThoughts, setHistoricalThoughts] = useState<Map<string, any[]>>(new Map());
  const [historicalDiagnosis, setHistoricalDiagnosis] = useState<Map<string, any[]>>(new Map());
  
  // Helper function to find the current exchange
  const findCurrentExchange = (playbackIndex: number) => {
    // Count complete doctor-patient exchanges up to the current index
    let exchangeCount = 0;
    for (let i = 0; i < playbackIndex; i++) {
      if (i < conversationHistory.length - 1) {
        const currentMessage = conversationHistory[i];
        const nextMessage = conversationHistory[i + 1];
        if (currentMessage.role === "doctor" && nextMessage.role === "patient") {
          exchangeCount++;
        }
      }
    }
    return exchangeCount;
  };
  
  // Helper function to find the next complete exchange
  const findNextExchange = (currentIndex: number) => {
    // First, check if we're at a doctor question and the next message is a patient response
    if (currentIndex < conversationHistory.length - 1) {
      const currentMessage = conversationHistory[currentIndex];
      const nextMessage = conversationHistory[currentIndex + 1];
      if (currentMessage.role === "doctor" && nextMessage.role === "patient") {
        return currentIndex + 1; // Return the patient response
      }
    }
    
    // If not, look for the next complete exchange
    for (let i = currentIndex + 1; i < conversationHistory.length - 1; i++) {
      const currentMessage = conversationHistory[i];
      const nextMessage = conversationHistory[i + 1];
      if (currentMessage.role === "doctor" && nextMessage.role === "patient") {
        return i + 1; // Return index of the patient response
      }
    }
    return conversationHistory.length - 1; // Return last message if no complete exchange found
  };
  
  // Helper function to find the previous complete exchange
  const findPreviousExchange = (currentIndex: number) => {
    // First, check if we're at a patient response and the previous message is a doctor question
    if (currentIndex > 0) {
      const currentMessage = conversationHistory[currentIndex];
      const prevMessage = conversationHistory[currentIndex - 1];
      if (currentMessage.role === "patient" && prevMessage.role === "doctor") {
        return currentIndex - 1; // Return the doctor question
      }
    }
    
    // If not, look for the previous complete exchange
    for (let i = currentIndex - 1; i > 0; i--) {
      const currentMessage = conversationHistory[i];
      const prevMessage = conversationHistory[i - 1];
      if (currentMessage.role === "patient" && prevMessage.role === "doctor") {
        return i - 1; // Return index of the doctor question
      }
    }
    return 0; // Return first message if no complete exchange found
  };
  

  // Handle student mode toggle
  const handleStudentModeToggle = () => {
    const newMode = !studentQuestionMode;
    setStudentQuestionMode(newMode);
    
    if (!newMode && !session.isComplete && !isDiagnosisReady) {
      setStudentQuestionInput("");
      setIsProcessing(false);
      setConversationStatus("idle");
      
      setTimeout(() => {
        continueConversation();
      }, 200);
    }
  };

  // Playback control functions
  const startPlayback = async () => {
    if (session.conversation.length === 0) return;
    
    // Generate replay states and trigger full replay interface
    await generateReplayStatesFromConversation();
  };

  // Start replay for INITIAL session (review mode)
  const startInitialPlayback = async () => {
    const initialData = getInitialSessionData();
    if (!initialData || !initialData.conversation || initialData.conversation.length === 0) return;
    
    const currentMode = getCurrentMode();
    
    // Reset replay and seed states from the initial session data
    const { replayStates: _old, ...rest } = useShadowModeStore.getState() as any;
    useShadowModeStore.setState({
      ...rest,
      isReplayMode: true,
      replayMode: true,
      currentReplayStep: 0,
      replayStates: [],
      currentReplayMode: currentMode
    });
    
    let stateNumber = 1;
    for (let i = 0; i < initialData.conversation.length; i++) {
      const m = initialData.conversation[i] as any;
      if (m.role === 'doctor') {
        // Find intervention for this doctor question if any
        const intervention = supervisorInterventions.find(
          (int) => int.question === m.content && int.role === 'doctor'
        );
        
        addReplayState({
          id: `state-${stateNumber}-${Date.now()}`,
          stateNumber,
          timestamp: m.timestamp || new Date().toISOString(),
          type: 'doctor-turn',
          mode: currentMode,
          doctorQuestion: m.content,
          doctorThought: (initialData.doctorThoughts?.[Math.floor(i/2)]?.thought) || '',
          doctorDifferentialDiagnosis: initialData.differentialDiagnosis || [],
          intervention: intervention || undefined,
          reports: [],
          canGoBack: stateNumber > 1,
          canGoForward: true
        } as any);
        stateNumber++;
      } else if (m.role === 'patient') {
        addReplayState({
          id: `state-${stateNumber}-${Date.now()}`,
          stateNumber,
          timestamp: m.timestamp || new Date().toISOString(),
          type: 'patient-turn',
          mode: currentMode,
          patientResponse: m.content,
          postResponseDifferentialDiagnosis: initialData.differentialDiagnosis || [],
          reports: [],
          canGoBack: stateNumber > 1,
          canGoForward: true
        } as any);
        stateNumber++;
      }
    }
    
    // Mark last as no-forward
    const finalReplayStates = (useShadowModeStore.getState() as any).replayStates;
    if (finalReplayStates.length > 0) {
      finalReplayStates[finalReplayStates.length - 1].canGoForward = false;
    }
    
    // trigger UI
    startReplayMode(getCurrentMode());
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('showReplayMode'));
    }
  };


  const stopPlayback = () => {
    setIsPlaybackMode(false);
    setIsAutoPlaying(false);
    if (playbackInterval) {
      clearInterval(playbackInterval);
      setPlaybackInterval(null);
    }
  };

  const goToNext = () => {
    if (currentPlaybackIndex < conversationHistory.length - 1) {
      const nextIndex = findNextExchange(currentPlaybackIndex);
      setCurrentPlaybackIndex(nextIndex);
      setAnnouncement(`Moved to conversation ${nextIndex + 1} of ${conversationHistory.length}`);
    }
  };

  const goToPrevious = () => {
    if (currentPlaybackIndex > 0) {
      const prevIndex = findPreviousExchange(currentPlaybackIndex);
      setCurrentPlaybackIndex(prevIndex);
      setAnnouncement(`Moved to conversation ${prevIndex + 1} of ${conversationHistory.length}`);
    }
  };

  const toggleAutoPlay = () => {
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
      if (playbackInterval) {
        clearInterval(playbackInterval);
        setPlaybackInterval(null);
      }
    } else {
      setIsAutoPlaying(true);
      const interval = setInterval(() => {
        setCurrentPlaybackIndex(prev => {
          if (prev >= conversationHistory.length - 1) {
            setIsAutoPlaying(false);
            clearInterval(interval);
            return prev;
          }
          return prev + 1;
        });
      }, 2000 / playbackSpeed);
      setPlaybackInterval(interval);
    }
  };

  // Handle ask doctor popup
  const handleAskDoctorPopup = () => {
    setShowAskDoctorPopup(true);
    setAskDoctorQuestion("");
    setAskDoctorResponse("");
  };

  // Fetch explanation for a doctor question
  const fetchQuestionExplanation = async (questionId: string, question: string) => {
    if (questionExplanations.has(questionId) || loadingExplanations.has(questionId)) {
      return;
    }

    setLoadingExplanations(prev => new Set(prev).add(questionId));

    try {
      const context = {
        caseId: session.caseId,
        disease: session.disease,
        symptoms: medicalCase?.symptoms || [],
        patientProfile: session.patientProfile,
        conversationHistory: session.conversation,
      };

      const response = await fetch("/api/learning/doctor-question-explanation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question,
          context,
          conversation: getConversationForPrompt(),
        }),
      });

      if (response.ok) {
        const { explanation } = await response.json();
        setQuestionExplanations(prev => new Map(prev).set(questionId, explanation));
      }
    } catch (error) {
      console.error("Error fetching question explanation:", error);
    } finally {
      setLoadingExplanations(prev => {
        const newSet = new Set(prev);
        newSet.delete(questionId);
        return newSet;
      });
    }
  };

  const handleAskDoctorSubmit = async () => {
    if (!askDoctorQuestion.trim() || isProcessing) return;

    setIsProcessing(true);
    try {
      const context = {
        caseId: session.caseId,
        specialty: medicalCase?.specialty || "General Medicine",
        difficulty: medicalCase?.difficulty || "Intermediate",
        chiefComplaint: medicalCase?.chiefComplaint || medicalCase?.symptoms?.[0] || "Not specified",
        patientAge: medicalCase?.age || session.patientProfile?.age || "Not specified",
        patientGender: medicalCase?.gender || session.patientProfile?.gender || "Not specified",
        patientOccupation: medicalCase?.occupation || session.patientProfile?.occupation || "Not specified",
        symptoms: medicalCase?.symptoms || [],
        medicalHistory: medicalCase?.history || [],
        vitalSigns: medicalCase?.vitalSigns || null,
        physicalExam: medicalCase?.physicalExam || null,
        labResults: medicalCase?.labs || null,
        disease: session.disease,
        patientProfile: session.patientProfile,
        conversationHistory: session.conversation.map((msg) => ({
          role: msg.role as "student" | "patient" | "doctor",
          content: msg.content,
          timestamp: msg.timestamp,
        })),
      };

      const response = await fetch("/api/learning/aREMOVEDdoctor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: askDoctorQuestion,
          context,
          conversation: getConversationForPrompt(),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get doctor response");
      }

      const { response: doctorResponse } = await response.json();
      setAskDoctorResponse(doctorResponse);
    } catch (error) {
      console.error("Error asking doctor:", error);
      setAskDoctorResponse("Sorry, I couldn't process your question. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCloseAskDoctorPopup = () => {
    setShowAskDoctorPopup(false);
    setAskDoctorQuestion("");
    setAskDoctorResponse("");
  };

  // Helper function to pause conversation
  const pauseConversation = () => {
    setConversationStatus("idle");
    setIsProcessing(false);
  };

  // Debug and Conversation Mode handlers
  const handleDebugModeToggle = () => {
    setDebugMode(!debugMode);
  };

  const handleConversationModeToggle = () => {
    const newMode = conversationMode === "auto" ? "manual" : "auto";
    setConversationMode(newMode);
    
    // If switching to auto mode and the last message is from a patient, continue the conversation
    if (newMode === "auto" && session.conversation.length > 0) {
      const lastMessage = session.conversation[session.conversation.length - 1];
      if (lastMessage.role === "patient" && !isProcessing && !session.isComplete) {
        setTimeout(() => {
          continueWithNextDoctorQuestion(session.conversation);
        }, 100);
      }
    }
    
    // If switching to manual mode, ensure conversation is paused
    if (newMode === "manual") {
      setIsProcessing(false);
      setConversationStatus("idle");
      
      // Cancel any pending auto timeout
      if (autoContinueTimeoutRef.current) {
        clearTimeout(autoContinueTimeoutRef.current);
        autoContinueTimeoutRef.current = null;
      }
    }
  };

  const handleContinueConversation = () => {
    console.log('🔘 [CONTINUE BUTTON] Clicked');
    console.log('📊 [CONTINUE BUTTON] Current state:', {
      conversationLength: session.conversation.length,
      isComplete: session.isComplete,
      lastMessageRole: session.conversation[session.conversation.length - 1]?.role,
      conversationMode,
      sessionPhase,
      isProcessing
    });
    // Block continuation while viewing initial session (read-only)
    if (activeSessionView === 'initial') {
      console.log('⏸️ [CONTINUE BUTTON] Blocked - viewing initial session (read-only)');
      return;
    }
    
    if (session.conversation.length === 0) {
      console.log('⚠️ [CONTINUE BUTTON] No conversation - returning');
      return;
    }
    if (studentQuestionMode) {
      console.log('⚠️ [CONTINUE BUTTON] Student question mode active - returning');
      return;
    }
    
    // Reset navigation flag
    isNavigatingRef.current = false;
    
    const lastMessage = session.conversation[session.conversation.length - 1];
    
    // In manual mode, if the last message is from a patient, generate next doctor question
    if (conversationMode === "manual" && lastMessage.role === "patient") {
      console.log("✅ [CONTINUE BUTTON] Manual mode: generating next doctor question after patient response");
      continueWithNextDoctorQuestion(session.conversation);
      return;
    }
    
    console.log("✅ [CONTINUE BUTTON] Calling continueConversation()");
    continueConversation();
  };

  // NEW CLEAN STATE MANAGEMENT - NO DELAYS, NO RACE CONDITIONS
  const addConversationState = (messages: ChatMessage[], thoughts: any[], diagnosis: any[]) => {
    if (isNavigatingRef.current) {
      console.log('🚫 Skip save - navigating');
      return;
    }

    const newState: ConversationState = {
      messages: [...messages],
      thoughts: [...thoughts],
      diagnosis: [...diagnosis],
      timestamp: new Date().toISOString(),
    };

    // Get current states from ref for accuracy
    const currentStates = conversationStatesRef.current;
    const currentIdx = currentStateIndexRef.current;

    // Remove future states if we're in the middle and adding new content
    const newStates = currentIdx < currentStates.length - 1
      ? [...currentStates.slice(0, currentIdx + 1), newState]
      : [...currentStates, newState];

    const newIndex = newStates.length - 1;

    // Update refs immediately (synchronous)
    conversationStatesRef.current = newStates;
    currentStateIndexRef.current = newIndex;
    
    // Update React state for UI
    setConversationStates(newStates);
    setCurrentStateIndex(newIndex);

    console.log(`💾 State ${newIndex + 1}/${newStates.length} saved: ${messages.length} msgs, ${thoughts.length} thoughts, ${diagnosis.length} diag`);
  };

  const handleBackState = () => {
    if (currentStateIndexRef.current <= 0) return;
    
    isNavigatingRef.current = true;
    const newIndex = currentStateIndexRef.current - 1;
    const state = conversationStatesRef.current[newIndex];

    currentStateIndexRef.current = newIndex;
    setCurrentStateIndex(newIndex);
    
    onSessionUpdate({ ...session, conversation: [...state.messages] });
    setDoctorThoughts([...state.thoughts]);
    setDifferentialDiagnosis([...state.diagnosis]);

    console.log(`⬅️ Back to state ${newIndex + 1}`);
    setTimeout(() => { isNavigatingRef.current = false; }, 500);
  };

  const handleNextState = () => {
    if (currentStateIndexRef.current >= conversationStatesRef.current.length - 1) return;
    
    isNavigatingRef.current = true;
    const newIndex = currentStateIndexRef.current + 1;
    const state = conversationStatesRef.current[newIndex];

    currentStateIndexRef.current = newIndex;
    setCurrentStateIndex(newIndex);
    
    onSessionUpdate({ ...session, conversation: [...state.messages] });
    setDoctorThoughts([...state.thoughts]);
    setDifferentialDiagnosis([...state.diagnosis]);

    console.log(`➡️ Next to state ${newIndex + 1}`);
    setTimeout(() => { isNavigatingRef.current = false; }, 500);
  };

  // Timing utility functions
  const recordMessageTiming = (messageId: string, apiTime: number, speechTime: number) => {
    setMessageTimings(prev => new Map(prev.set(messageId, { apiTime, speechTime })));
  };

  const getMessageTiming = (messageId: string) => {
    return messageTimings.get(messageId);
  };

  // Enhanced API call wrapper with timing
  const makeAPICall = async (url: string, options: RequestInit, messageId: string, apiName: string) => {
    const startTime = performance.now();
    try {
      const response = await fetch(url, options);
      const endTime = performance.now();
      const apiTime = Math.round(endTime - startTime);
      
      
      // Record API timing
      setMessageTimings(prev => {
        const current = prev.get(messageId) || { apiTime: 0, speechTime: 0 };
        return new Map(prev.set(messageId, { ...current, apiTime }));
      });
      
      return { response, apiTime };
    } catch (error) {
      const endTime = performance.now();
      const apiTime = Math.round(endTime - startTime);
      console.error(`📊 ${apiName} API Error after ${apiTime}ms:`, error);
      throw error;
    }
  };

  
  // Enhanced simulation states - using real conversation data
  const [messages, setMessages] = useState<
    Array<{ speaker: string; text: string; time: string; id: string; timing?: { apiTime: number; speechTime: number } }>
  >([]);

  // Cleanup playback interval on unmount
  useEffect(() => {
    return () => {
      if (playbackInterval) {
        clearInterval(playbackInterval);
      }
    };
  }, [playbackInterval]);
  const [isSpeaking, setIsSpeaking] = useState<{
    doctor: boolean;
    patient: boolean;
  }>({ doctor: false, patient: false });
  const [currentSpeaker, setCurrentSpeaker] = useState<string | null>(null);
  const [speechSynthesis, setSpeechSynthesis] =
    useState<SpeechSynthesis | null>(null);
  const lastSpokenMessageRef = useRef<string | null>(null);
  const speechStartTimeRef = useRef<number | null>(null);
  const [streamingMessage, setStreamingMessage] = useState<{
    role: string;
    content: string;
    isComplete: boolean;
  } | null>(null);
  const streamingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Enhanced speech and conversation states
  const [isAudioPaused, setIsAudioPaused] = useState(false);

  // Keyboard navigation for accessibility
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isPlaybackMode) {
        switch (event.key) {
          case 'ArrowLeft':
            event.preventDefault();
            if (currentPlaybackIndex > 0) {
              goToPrevious();
            }
            break;
          case 'ArrowRight':
            event.preventDefault();
            if (currentPlaybackIndex < conversationHistory.length - 1) {
              goToNext();
            }
            break;
          case ' ':
            event.preventDefault();
            toggleAutoPlay();
            break;
          case 'Escape':
            event.preventDefault();
            stopPlayback();
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaybackMode, currentPlaybackIndex, conversationHistory.length]);
  const [conversationStatus, setConversationStatus] = useState<
    | "idle"
    | "doctor-thinking"
    | "patient-responding"
    | "paused"
    | "diagnosis-ready"
  >("idle");
  const [isDiagnosisReady, setIsDiagnosisReady] = useState(false);
  const [terminationDecision, setTerminationDecision] =
    useState<TerminationDecision | null>(null);
  const [showDiagnosisModal, setShowDiagnosisModal] = useState(false);
  const [showConsultationCompleteModal, setShowConsultationCompleteModal] = useState(false);
  const [showConsultationCompletedModal, setShowConsultationCompletedModal] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<Date>(new Date());
  const [currentDuration, setCurrentDuration] = useState<string>("0:00");
  
  // SOAP Note and Prescription states
  const [soapNote, setSoapNote] = useState<string>('');
  const [prescription, setPrescription] = useState<string>('');
  const [finalReports, setFinalReports] = useState<Report[]>([]);
  const [isGeneratingSOAP, setIsGeneratingSOAP] = useState(false);
  const [isGeneratingPrescription, setIsGeneratingPrescription] = useState(false);
  const [isGeneratingFinalReports, setIsGeneratingFinalReports] = useState(false);
  const [showConcludeButton, setShowConcludeButton] = useState(false);
  const [showSOAPModal, setShowSOAPModal] = useState(false);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [currentReportIndex, setCurrentReportIndex] = useState(0);
  const [extractedTestNames, setExtractedTestNames] = useState<string[]>([]);
  const [viewingDocumentType, setViewingDocumentType] = useState<'soap' | 'prescription' | 'report' | null>(null);
  const [viewingReportIndex, setViewingReportIndex] = useState(0);
  const [isViewingIndividualReport, setIsViewingIndividualReport] = useState(false);
  const [primaryDiagnosis, setPrimaryDiagnosis] = useState<string>('');
  // Integrated session view toggle (initial vs current)
  const [activeSessionView, setActiveSessionView] = useState<'current' | 'initial'>('current');
  const speechQueueRef = useRef<
    Array<{ text: string; voice: "doctor" | "patient"; messageId?: string; speechStartTime?: number }>
  >([]);
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const isPlayingSpeechRef = useRef(false);
  const spokenMessagesRef = useRef<Set<string>>(new Set());
  const autoContinueTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [doctorThoughts, setDoctorThoughts] = useState<
    Array<{ time: string; thought: string; apiTime?: number; loading?: boolean }>
  >([]);
  const [currentThought, setCurrentThought] = useState<string>("");
  const [isGeneratingThought, setIsGeneratingThought] = useState(false);

  const [differentialDiagnosis, setDifferentialDiagnosis] = useState<
    DifferentialDiagnosisItem[]
  >([
    {
      condition: "Primary Diagnosis",
      probability: 0,
      reason: "Most likely based on presenting symptoms and history",
      category: "primary",
    },
    {
      condition: "Secondary Consideration",
      probability: 0,
      reason: "Alternative diagnosis requiring further evaluation",
      category: "secondary",
    },
    {
      condition: "Rare Condition",
      probability: 0,
      reason: "Less common but important to consider",
      category: "rare",
    },
    {
      condition: "Rule Out",
      probability: 0,
      reason: "Important differential requiring exclusion",
      category: "rule-out",
    },
  ]);

  // Debug differential diagnosis state changes
  useEffect(() => {
    console.log("🔍 Differential Diagnosis State Changed:", {
      length: differentialDiagnosis?.length,
      data: differentialDiagnosis
    });
    // Also update the ref for state saving
    latestDifferentialDiagnosisRef.current = differentialDiagnosis;
  }, [differentialDiagnosis]);

  // Track if we're syncing to prevent loops
  const isSyncingRef = useRef(false);
  const hasInitializedRef = useRef(false);
  const wasInReplayModeRef = useRef(isReplayMode);
  
  // Keep track of last synced values to prevent infinite loops
  const lastSyncedThoughtsRef = useRef<string>('');
  const lastSyncedDiagnosisRef = useRef<string>('');

  // Initialize doctor thoughts and differential diagnosis from session on mount
  useEffect(() => {
    if (!hasInitializedRef.current && session) {
      // Restore doctor thoughts from session if available
      if (session.doctorThoughts && session.doctorThoughts.length > 0) {
        console.log("🔄 [INIT] Loading doctor thoughts from session:", session.doctorThoughts.length);
        const formattedThoughts = session.doctorThoughts.map((thought: any) => ({
          time: thought.timestamp || thought.createdAt || new Date().toISOString(),
          thought: thought.content || thought.thought || "",
          apiTime: thought.apiTime
        }));
        setDoctorThoughts(formattedThoughts);
        // Update last synced ref to prevent immediate re-sync
        lastSyncedThoughtsRef.current = JSON.stringify(formattedThoughts);
      }

      // Restore differential diagnosis from session if available
      if (session.differentialDiagnosis && session.differentialDiagnosis.length > 0) {
        console.log("🔄 [INIT] Loading differential diagnosis from session:", session.differentialDiagnosis.length);
        setDifferentialDiagnosis(session.differentialDiagnosis);
        // Update last synced ref to prevent immediate re-sync
        lastSyncedDiagnosisRef.current = JSON.stringify(session.differentialDiagnosis);
      }
      
      hasInitializedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // Restore SOAP note and prescription from initial session data when in follow-up mode
  useEffect(() => {
    if (isHydrated && sessionPhase === 'follow-up' && getInitialSessionData) {
      const initialData = getInitialSessionData();
      if (initialData) {
        // Restore SOAP note if available and not already set
        if (initialData.soapNote && !soapNote) {
          setSoapNote(initialData.soapNote);
          console.log('✅ [FOLLOW-UP RESTORE] Restored SOAP note from initial session data');
        }
        // Restore prescription if available and not already set
        if (initialData.prescription && !prescription) {
          setPrescription(initialData.prescription);
          console.log('✅ [FOLLOW-UP RESTORE] Restored prescription from initial session data');
        }
        // Restore final reports if available
        if (initialData.reports && initialData.reports.length > 0 && finalReports.length === 0) {
          setFinalReports(initialData.reports);
          console.log('✅ [FOLLOW-UP RESTORE] Restored', initialData.reports.length, 'reports from initial session data');
        }
      }
    }
  }, [isHydrated, sessionPhase, getInitialSessionData, soapNote, prescription, finalReports.length]);


  // Restore state when exiting replay mode
  useEffect(() => {
    // Detect when we exit replay mode (transition from true to false)
    if (wasInReplayModeRef.current && !isReplayMode && session) {
      console.log("🔄 [EXIT REPLAY] Restoring doctor thoughts and differential diagnosis");
      
      // Restore from session
      if (session.doctorThoughts && session.doctorThoughts.length > 0) {
        const formattedThoughts = session.doctorThoughts.map((thought: any) => ({
          time: thought.timestamp || thought.createdAt || new Date().toISOString(),
          thought: thought.content || thought.thought || "",
          apiTime: thought.apiTime
        }));
        setDoctorThoughts(formattedThoughts);
        // Update last synced ref to prevent immediate re-sync
        lastSyncedThoughtsRef.current = JSON.stringify(formattedThoughts);
      }

      if (session.differentialDiagnosis && session.differentialDiagnosis.length > 0) {
        setDifferentialDiagnosis(session.differentialDiagnosis);
        // Update last synced ref to prevent immediate re-sync
        lastSyncedDiagnosisRef.current = JSON.stringify(session.differentialDiagnosis);
      }
    }
    
    wasInReplayModeRef.current = isReplayMode;
  }, [isReplayMode, session]);

  // Sync doctor thoughts and differential diagnosis to session whenever they change
  useEffect(() => {
    if (session && !isReplayMode && !isSyncingRef.current && hasInitializedRef.current) {
      // Serialize current state to compare with last sync
      const currentThoughtsStr = JSON.stringify(doctorThoughts);
      const currentDiagnosisStr = JSON.stringify(differentialDiagnosis);
      
      // Only update if data actually changed since last sync
      const thoughtsChanged = currentThoughtsStr !== lastSyncedThoughtsRef.current && doctorThoughts.length > 0;
      const diagnosisChanged = currentDiagnosisStr !== lastSyncedDiagnosisRef.current && 
        differentialDiagnosis.length > 0 && 
        !differentialDiagnosis.every(d => d.probability === 0);

      if (thoughtsChanged || diagnosisChanged) {
        console.log("💾 [SYNC] Syncing doctor thoughts and differential diagnosis to session");
        isSyncingRef.current = true;
        
        const updatedSession = {
          ...session,
          doctorThoughts: doctorThoughts.map(t => ({
            id: `thought-${t.time}`,
            content: t.thought,
            timestamp: t.time,
            context: "Live session",
            apiTime: t.apiTime
          })),
          differentialDiagnosis: differentialDiagnosis
        };
        
        // Update last synced values
        lastSyncedThoughtsRef.current = currentThoughtsStr;
        lastSyncedDiagnosisRef.current = currentDiagnosisStr;
        
        onSessionUpdate(updatedSession);
        isSyncingRef.current = false;
      }
    }
  }, [doctorThoughts, differentialDiagnosis, isReplayMode]); // Removed session and onSessionUpdate from dependencies to prevent loop

  // Ask Doctor popup state
  const [isDoctorChatOpen, setIsDoctorChatOpen] = useState(false);
  const [isDoctorChatMinimized, setIsDoctorChatMinimized] = useState(false);
  const [studentDoctorChat, setStudentDoctorChat] = useState<
    Array<{ role: string; content: string; timestamp: string }>
  >([]);
  const [isDoctorResponding, setIsDoctorResponding] = useState(false);
  const [chatPosition, setChatPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Collapsible sections state
  const [collapsedSections, setCollapsedSections] = useState<{
    demographics: boolean;
    medicalHistory: boolean;
    socialHistory: boolean;
    familyHistory: boolean;
    chiefComplaint: boolean;
    presentingSymptoms: boolean;
    vitalSigns: boolean;
    clinicalNotes: boolean;
    initialAssessment: boolean;
    learningGuidelines: boolean;
    clinicalTips: boolean;
    keyAreas: boolean;
    redFlags: boolean;
    sessionProgress: boolean;
  }>({
    demographics: false,
    medicalHistory: false,
    socialHistory: false,
    familyHistory: false,
    chiefComplaint: false,
    presentingSymptoms: false,
    vitalSigns: false,
    clinicalNotes: false,
    initialAssessment: false,
    learningGuidelines: false,
    clinicalTips: false,
    keyAreas: false,
    redFlags: false,
    sessionProgress: false,
  });

  // Tab states for each section
  const [activeTabs, setActiveTabs] = useState<{
    demographics: string;
    medicalHistory: string;
    socialHistory: string;
    familyHistory: string;
    chiefComplaint: string;
    presentingSymptoms: string;
    vitalSigns: string;
    clinicalNotes: string;
    initialAssessment: string;
    learningGuidelines: string;
    clinicalTips: string;
    keyAreas: string;
    redFlags: string;
    sessionProgress: string;
  }>({
    demographics: "overview",
    medicalHistory: "conditions",
    socialHistory: "lifestyle",
    familyHistory: "genetics",
    chiefComplaint: "primary",
    presentingSymptoms: "current",
    vitalSigns: "current",
    clinicalNotes: "nursing",
    initialAssessment: "clinical",
    learningGuidelines: "objectives",
    clinicalTips: "diagnosis",
    keyAreas: "focus",
    redFlags: "urgent",
    sessionProgress: "overview",
  });

  // Conversation handling functions
  const startConversation = async () => {
    if (session.conversation.length > 0) return;

    if (studentQuestionMode) return;

    // Save initial empty state BEFORE starting conversation (only in manual mode)
    if (conversationMode === "manual") {
      console.log(`[START] Current states: ${conversationStatesRef.current.length}`);
      if (conversationStatesRef.current.length === 0) {
        console.log('[START] Saving initial empty state...');
        addConversationState([], [], differentialDiagnosis);
      }
    }

    // Report states are managed by shadow mode store, no need to clear local state

    setIsPlaying(true);
    setIsProcessing(true);

    try {
      const context = {
        caseId: session.caseId,
        disease: session.disease,
        symptoms: medicalCase?.symptoms || [],
        patientProfile: session.patientProfile,
        conversationHistory: [],
      };

      const doctorMessage: ChatMessage = {
        id: `doctor-${Date.now()}`,
        role: "doctor",
        content: "",
        explanation: "",
        timestamp: new Date().toISOString(),
      };

      const { response, apiTime } = await makeAPICall(
        "/api/learning/doctor-question",
        {
        method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        body: JSON.stringify({ 
          currentCase: {
            chiefComplaint: medicalCase?.chiefComplaint || 'Not specified',
            symptoms: medicalCase?.symptoms || [],
            disease: medicalCase?.disease || session.disease
          },
          patientInfo: {
            name: session.patientProfile?.name || 'Patient',
            age: session.patientProfile?.age || 'Unknown',
            gender: session.patientProfile?.gender || 'Unknown'
          },
          reports: mapReportsForPrompt(getCurrentSessionPhase() === 'follow-up' ? (getReportsForPrompt() as Report[]) : []),
          conversation: getConversationForPrompt(),
          mode: getCurrentSessionPhase(), // Always pass mode
          isFollowUp: getCurrentSessionPhase() === 'follow-up' // Always pass isFollowUp
        }),
        },
        doctorMessage.id,
        "Doctor Question"
      );

      if (!response.ok) {
        throw new Error("Failed to generate doctor question");
      }

      const { question } = await response.json();

      // Update the message with the actual content
      doctorMessage.content = question;
      doctorMessage.explanation = "";

      // Start streaming the doctor question immediately
        streamText(question, "doctor", () => {
        // After streaming completes, add to conversation
      const updatedSession = {
        ...session,
        conversation: [doctorMessage],
        };
        onSessionUpdate(updatedSession);
        clearStreaming();

        // Generate doctor thought immediately after doctor question
        generateDoctorThought("Doctor asked question", [doctorMessage]).then(async (updatedThoughts) => {
          // Trigger parallel API calls after initial doctor question (now without doctor thought)
          // Pass the updated conversation that includes the doctor message
          const updatedDiagnosis = await handleParallelAPICalls(doctorMessage, [doctorMessage]);
          
          // Save state AFTER both doctor thought and parallel API calls complete
          // Use returned thoughts and diagnosis directly (no refs, no delays!)
          if (conversationMode === "manual") {
            addConversationState([doctorMessage], updatedThoughts, updatedDiagnosis);
          }
        });
      }, doctorMessage.id);
    } catch (error) {
      console.error("Error starting conversation:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const continueConversation = async () => {
    console.log('🚀 [CONTINUE CONVERSATION] Function called');
    console.log('📊 [CONTINUE CONVERSATION] Checks:', {
      isComplete: session.isComplete,
      isDiagnosisReady,
      conversationPaused,
      isPaused,
      studentQuestionMode,
      conversationLength: session.conversation.length
    });
    
    if (session.isComplete || isDiagnosisReady) {
      console.log('❌ [CONTINUE CONVERSATION] Blocked: session complete or diagnosis ready');
      return;
    }

    // Check if conversation is paused - block new conversation flow
    if (conversationPaused || isPaused) {
      console.log("❌ [CONTINUE CONVERSATION] Blocked: Conversation paused");
      return;
    }

    if (studentQuestionMode) {
      console.log("❌ [CONTINUE CONVERSATION] Blocked: Student question mode");
      setIsProcessing(false);
      return;
    }

    console.log(`✅ [CONTINUE CONVERSATION] Continuing conversation in ${conversationMode} mode`);

    setIsProcessing(true);

    try {
      // If conversation is empty, start with doctor's first question
      if (session.conversation.length === 0) {
        console.log("Starting conversation with doctor question");
        
        // Save initial empty state BEFORE starting (only in manual mode)
        if (conversationMode === "manual") {
          console.log(`[CONTINUE] Current states: ${conversationStatesRef.current.length}`);
          if (conversationStatesRef.current.length === 0) {
            console.log('[CONTINUE] Saving initial empty state...');
            addConversationState([], [], differentialDiagnosis);
          }
        }
        
        const context = {
          caseId: session.caseId,
          disease: session.disease,
          symptoms: medicalCase?.symptoms || [],
          patientProfile: session.patientProfile,
          conversationHistory: [],
        };

        const doctorResponse = await fetch("/api/learning/doctor-question", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ 
            currentCase: {
              chiefComplaint: medicalCase?.chiefComplaint || 'Not specified',
              symptoms: medicalCase?.symptoms || [],
              disease: medicalCase?.disease || session.disease
            },
            patientInfo: {
              name: session.patientProfile?.name || 'Patient',
              age: session.patientProfile?.age || 'Unknown',
              gender: session.patientProfile?.gender || 'Unknown'
            },
            // follow-up should include reports; initial should not
            reports: mapReportsForPrompt(getCurrentSessionPhase() === 'follow-up' ? (getReportsForPrompt() as Report[]) : []),
            conversation: getConversationForPrompt(),
            mode: getCurrentSessionPhase(), // Always pass mode
            isFollowUp: getCurrentSessionPhase() === 'follow-up', // Always pass isFollowUp
            instruction: getCurrentSessionPhase() === 'follow-up'
              ? 'This is a FOLLOW-UP consultation. The patient has returned WITH their test reports. Your question MUST focus on discussing the REPORT FINDINGS, not general history-taking. Reference specific findings from the reports (e.g., "I see your CT scan showed X...", "Your blood test indicates Y..."). Ask about the patient\'s understanding of results, how symptoms relate to findings, or treatment discussions based on reports. DO NOT repeat questions from the initial consultation.'
              : 'This is the initial consultation. No reports are available yet. Focus on history-taking and examination.'
          }),
        });

        if (!doctorResponse.ok) {
          throw new Error("Failed to generate doctor question");
        }

        const { question } = await doctorResponse.json();

        const doctorMessage: ChatMessage = {
          id: `doctor-${Date.now()}`,
          role: "doctor",
          content: question,
          explanation: "",
          timestamp: new Date().toISOString(),
        };

        // Calculate timing for doctor question
        const doctorTextLength = question.length;
        const doctorSpeechDuration = Math.max(doctorTextLength * 50, 2000);

        
        // Start streaming the doctor question immediately
        streamText(question, "doctor", () => {
          // After streaming completes, add to conversation and start speech
          const updatedSession = {
            ...session,
            conversation: [doctorMessage],
          };
          onSessionUpdate(updatedSession);
          clearStreaming();
          
          // Generate doctor thought immediately after doctor question
          generateDoctorThought("Doctor asked question", [doctorMessage]).then(async (updatedThoughts) => {
            // Trigger parallel API calls after doctor question (now without doctor thought)
            // Pass the updated conversation that includes the doctor message
            const updatedDiagnosis = await handleParallelAPICalls(doctorMessage, [doctorMessage]);
            
            // Save state AFTER both doctor thought and parallel API calls complete
            if (conversationMode === "manual") {
              addConversationState([doctorMessage], updatedThoughts, updatedDiagnosis);
            }
          });
        }, doctorMessage.id);

        setIsPlaying(false);
        return;
      }

      const lastMessage = session.conversation[session.conversation.length - 1];

      if (lastMessage.role === "doctor") {
        // Check if conversation is paused for report generation - block new patient responses
        if (conversationPaused) {
          console.log("Conversation paused for report generation - blocking new patient response");
          return;
        }

        console.log(
          "Generating patient response to doctor question:",
          lastMessage.content.substring(0, 50)
        );
        // Use merged conversation for follow-up sessions
        const conversationForContext = getConversationForPrompt();
        const context = {
          caseId: session.caseId,
          disease: session.disease,
          symptoms: medicalCase?.symptoms || [],
          patientProfile: session.patientProfile,
          conversationHistory: conversationForContext.map((msg) => ({
            role: msg.role as "student" | "patient" | "doctor",
            content: msg.content,
            timestamp: msg.timestamp,
          })),
        };

        setConversationStatus("patient-responding");
        
        const patientMessage: ChatMessage = {
          id: `patient-${Date.now()}`,
          role: "patient",
          content: "",
          timestamp: new Date().toISOString(),
        };

        // Use consistent patient ID across all API calls
        const consistentPatientId = session?.caseId || medicalCase?.id || `patient-${Date.now()}`;
        
        console.log('🔍 [PATIENT RESPONSE] Using consistent patient ID:', consistentPatientId);
        
        console.log('🎭 [PATIENT RESPONSE] Generating response to:', lastMessage.content.substring(0, 100));
        console.log('📋 [PATIENT RESPONSE] Available reports:', (getAllReports() as Report[]).map((r: Report) => r.type));
        console.log('🔄 [PATIENT RESPONSE] Session phase:', sessionPhase);
        
        const { response: patientResponse, apiTime } = await makeAPICall(
          "/api/learning/patient-response",
          {
          method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
          body: JSON.stringify({ 
            question: lastMessage.content, 
            context: {
              ...context,
              reports: mapReportsForPrompt(getReportsForPrompt() as Report[]),
              isFollowUp: getCurrentSessionPhase() === 'follow-up',
              previousDiagnosis: getCurrentSessionPhase() === 'follow-up' ? primaryDiagnosis : undefined
            },
            mode: getCurrentSessionPhase(), // Always pass mode
            isFollowUp: getCurrentSessionPhase() === 'follow-up', // Always pass isFollowUp
            instruction: getCurrentSessionPhase() === 'follow-up' 
              ? "This is a follow-up visit. The patient has returned with test results. Keep responses under 2 sentences, be natural and realistic, and reference the test results if relevant to the doctor's question."
              : "Keep responses under 2 sentences and conversational. Be natural and realistic.",
            patientId: consistentPatientId
          }),
          },
          patientMessage.id,
          "Patient Response"
        );
        
        console.log('✅ [PATIENT RESPONSE] API call completed');

        if (!patientResponse.ok) {
          // Add error message to conversation
          const errorMessage: ChatMessage = {
            id: `patient-error-${Date.now()}`,
            role: "patient",
            content:
              "⚠️ I'm having trouble responding right now. Could you please ask again?",
            timestamp: new Date().toISOString(),
          };
          
          const updatedSession = {
            ...session,
            conversation: [...session.conversation, errorMessage],
          };
          onSessionUpdate(updatedSession);
          setConversationStatus("idle");
          return;
        }

        let { response: patientResponseText, isComplete } =
          await patientResponse.json();
        
        // Truncate response if too long (client-side fallback)
        const sentences = patientResponseText.split(/[.!?]+/);
        if (sentences.length > 2) {
          patientResponseText = sentences.slice(0, 2).join(".") + ".";
        }

        // Update the message with the actual content
        patientMessage.content = patientResponseText;

        const updatedConversation = [...session.conversation, patientMessage];

        if (isComplete) {
          const updatedSession = {
            ...session,
            conversation: updatedConversation,
            isComplete: true,
          };
          onSessionUpdate(updatedSession);
          setIsPlaying(false);
          return;
        }

        // Calculate speech duration for patient response
        const patientTextLength = patientResponseText.length;
        const estimatedPatientSpeechDuration = Math.max(
          patientTextLength * 50,
          3000
        ); // 50ms per character, minimum 3 seconds


        // Note: Doctor thought and differential diagnosis are now handled in parallel API calls
        
        // Start streaming the patient response immediately
        streamText(patientResponseText, "patient", () => {
          // After streaming completes, add to conversation
          const updatedSession = {
            ...session,
            conversation: updatedConversation,
          };
          onSessionUpdate(updatedSession);
          clearStreaming();
          
          // Update differential diagnosis after patient response
          updateDifferentialDiagnosis(updatedConversation).then((updatedDiagnosis) => {
            // Save conversation state after differential diagnosis update completes
            // Use returned diagnosis directly (no refs, no delays!)
            if (conversationMode === "manual") {
              addConversationState(updatedConversation, doctorThoughts, updatedDiagnosis);
            }
          });
          
          // Note: Parallel API calls are only triggered after doctor questions, not patient responses
          
          // Wait for speech to complete before checking termination
          waitForSpeechCompletion(() => {
            // Add a small delay to ensure speech timing is recorded
            setTimeout(() => {
            // Check if conversation should be terminated after patient response
              checkConversationTermination(updatedConversation).then(
                (shouldTerminate) => {
              if (shouldTerminate) {
                    console.log("✅ Conversation terminated - conclusion message added, 'Conclude' button will appear");
                    // State updates (showConcludeButton, etc.) are handled inside generateFinalDoctorConclusion
                    return; // Stop the conversation flow
              }
              
              // Only continue if not terminated
              if (!shouldTerminate) {
                // Check if student mode is enabled before continuing
                if (studentQuestionMode) {
                  pauseConversation();
                } else if (conversationMode === "manual") {
                  pauseConversation();
                } else if (conversationPaused) {
                  pauseConversation();
                } else if (conversationMode === "auto") {
                  continueWithNextDoctorQuestion(updatedConversation);
                } else {
                  pauseConversation();
                }
              }
              }
            );
            }, 500); // Increased delay to ensure speech timing is recorded
          });
        }, patientMessage.id);
        
        // Old timeout logic removed - now handled in the callback above
      } else {
        // Last message is from patient - pause conversation to allow report generation
        pauseConversation();
        
        // In auto mode, add a delay before generating next doctor question
        // This gives time for the user to generate a report if needed
        if (conversationMode === "auto") {
          const delayBeforeNextQuestion = 3000; // 3 seconds delay
          
          // Clear any existing timeout
          if (autoContinueTimeoutRef.current) {
            clearTimeout(autoContinueTimeoutRef.current);
          }
          
          autoContinueTimeoutRef.current = setTimeout(() => {
            if (!conversationPaused && !isProcessing && conversationMode === "auto") {
              continueWithNextDoctorQuestion(session.conversation);
            }
          }, delayBeforeNextQuestion);
        } else if (conversationMode === "manual") {
          // In manual mode, wait for user to click continue
          pauseConversation();
        }
      }
    } catch (error) {
      console.error("Error continuing conversation:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // Wait for speech completion before proceeding
  const waitForSpeechCompletion = (callback: () => void) => {
    const checkSpeechStatus = () => {
      const isQueueEmpty = speechQueueRef.current.length === 0;
      const isNotPlaying = !isPlayingSpeechRef.current;
      const isNotPaused = !isAudioPaused;


      // If audio is paused but there are items in queue, try to resume
      if (!isQueueEmpty && isAudioPaused && !isPlayingSpeechRef.current) {
        resumeAudio();
      }

      // If audio is playing but marked as paused, fix the state
      if (isPlayingSpeechRef.current && isAudioPaused) {
        setIsAudioPaused(false);
      }
      
      if (isQueueEmpty && isNotPlaying && isNotPaused) {
        callback();
      } else {
        // Check again in 200ms
        setTimeout(checkSpeechStatus, 200);
      }
    };
    
    // Start checking immediately
    checkSpeechStatus();
  };

  // Calculate real-time case progress metrics
  const calculateCaseProgress = () => {
    // Use current duration if diagnosis is ready (timer stopped)
    let duration = currentDuration;
    if (!isDiagnosisReady) {
      // Calculate duration only if diagnosis is not ready
      const now = new Date();
      const durationMs = now.getTime() - sessionStartTime.getTime();
      const minutes = Math.floor(durationMs / 60000);
      const seconds = Math.floor((durationMs % 60000) / 1000);
      duration = `${minutes}:${seconds.toString().padStart(2, "0")}`;
    }
    
    // Count questions asked (doctor messages)
    const questionsAsked = session.conversation.filter(
      (msg) => msg.role === "doctor"
    ).length;
    
    // Calculate key findings from conversation content
    const keyFindings = calculateKeyFindings();
    
    return {
      duration,
      questionsAsked,
      keyFindings,
    };
  };

  // Calculate key findings from conversation content
  const calculateKeyFindings = () => {
    const findings = new Set<string>();
    
    // Extract key medical terms and findings from conversation
    const medicalTerms = [
      "pain",
      "fever",
      "nausea",
      "vomiting",
      "headache",
      "dizziness",
      "fatigue",
      "shortness of breath",
      "chest pain",
      "abdominal pain",
      "back pain",
      "swelling",
      "rash",
      "bleeding",
      "weight loss",
      "weight gain",
      "hypertension",
      "diabetes",
      "allergy",
      "medication",
      "surgery",
      "family history",
      "smoking",
      "alcohol",
      "exercise",
      "diet",
    ];

    session.conversation.forEach((msg) => {
      const content = msg.content.toLowerCase();
      medicalTerms.forEach((term) => {
        if (content.includes(term)) {
          findings.add(term);
        }
      });
    });
    
    // Also count differential diagnosis items
    findings.add(
      `Differential diagnosis: ${differentialDiagnosis?.length || 0} conditions`
    );
    
    // Count symptoms mentioned
    if (medicalCase?.symptoms) {
      findings.add(`Symptoms: ${medicalCase.symptoms.length} reported`);
    }

    return findings.size;
  };


  // Initialize speech synthesis
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const synth = window.speechSynthesis;
      setSpeechSynthesis(synth);
      
      // Ensure voices are loaded
      const loadVoices = () => {
        const voices = synth.getVoices();
        if (voices.length > 0) {
        }
      };
      
      // Load voices immediately if available
      loadVoices();
      
      // Also listen for voiceschanged event
      synth.addEventListener("voiceschanged", loadVoices);
      
      // Initialize speech synthesis with a dummy utterance (required by some browsers)
      const initSpeech = () => {
        const testUtterance = new SpeechSynthesisUtterance("");
        testUtterance.volume = 0;
        synth.speak(testUtterance);
      };
      
      // Initialize on first user interaction
      const handleFirstInteraction = () => {
        initSpeech();
        document.removeEventListener("click", handleFirstInteraction);
        document.removeEventListener("keydown", handleFirstInteraction);
      };

      document.addEventListener("click", handleFirstInteraction);
      document.addEventListener("keydown", handleFirstInteraction);
      
      return () => {
        synth.removeEventListener("voiceschanged", loadVoices);
        document.removeEventListener("click", handleFirstInteraction);
        document.removeEventListener("keydown", handleFirstInteraction);
      };
    }
  }, []);

  // Enhanced speech queue system with real-time streaming and timing
  const addToSpeechQueue = (text: string, voice: "doctor" | "patient", messageId?: string) => {
    
    const speechStartTime = performance.now();
    speechQueueRef.current.push({ 
      text, 
      voice, 
      messageId,
      speechStartTime 
    });
    processNextInQueue();
  };

  const processNextInQueue = () => {

    if (isPlayingSpeechRef.current || speechQueueRef.current.length === 0) {
      return;
    }

    // If audio is paused, try to resume it
    if (isAudioPaused) {
      resumeAudio();
      return;
    }

    // If audio is playing but marked as paused, fix the state
    if (isPlayingSpeechRef.current && isAudioPaused) {
      setIsAudioPaused(false);
    }

    const nextItem = speechQueueRef.current.shift();
    if (!nextItem || !speechSynthesis) {
      return;
    }


    isPlayingSpeechRef.current = true;
    const utterance = new SpeechSynthesisUtterance(nextItem.text);
    currentUtteranceRef.current = utterance;
    
    // Set voice characteristics based on speaker
    if (nextItem.voice === "doctor") {
      utterance.rate = 0.9;
      utterance.pitch = 0.8;
      utterance.volume = 0.9;
      const voices = speechSynthesis.getVoices();
      const maleVoice = voices.find(
        (voice) =>
          voice.name.includes("Male") ||
          voice.name.includes("David") ||
          voice.name.includes("Alex") ||
          voice.name.includes("Daniel")
      );
      if (maleVoice) utterance.voice = maleVoice;
    } else {
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 0.8;
      const voices = speechSynthesis.getVoices();
      const femaleVoice = voices.find(
        (voice) =>
          voice.name.includes("Female") ||
          voice.name.includes("Samantha") ||
          voice.name.includes("Karen") ||
          voice.name.includes("Victoria")
      );
      if (femaleVoice) utterance.voice = femaleVoice;
    }

    utterance.onstart = () => {
      setIsSpeaking((prev) => ({ ...prev, [nextItem.voice]: true }));
      setCurrentSpeaker(nextItem.voice);
      speechStartTimeRef.current = Date.now();
    };

    utterance.onend = () => {
      const speechDuration = speechStartTimeRef.current
        ? Date.now() - speechStartTimeRef.current
        : 0;
      
      // Record speech timing if messageId is provided
      if (nextItem.messageId) {
        setMessageTimings(prev => {
          const current = prev.get(nextItem.messageId!) || { apiTime: 0, speechTime: 0 };
          const newTimings = new Map(prev.set(nextItem.messageId!, { ...current, speechTime: speechDuration }));
          return newTimings;
        });
        
        // Force a re-render to update the UI with the new timing
        setTimeout(() => {
        }, 50);
      }
      
      setIsSpeaking((prev) => ({ ...prev, [nextItem.voice]: false }));
      if (currentSpeaker === nextItem.voice) {
        setCurrentSpeaker(null);
      }
      speechStartTimeRef.current = null;
      isPlayingSpeechRef.current = false;
      currentUtteranceRef.current = null;
      
      // Process next item in queue
      setTimeout(() => processNextInQueue(), 100);
    };

    utterance.onerror = (event) => {
      console.error("Speech synthesis error:", event.error, event);
      setIsSpeaking((prev) => ({ ...prev, [nextItem.voice]: false }));
      if (currentSpeaker === nextItem.voice) {
        setCurrentSpeaker(null);
      }
      speechStartTimeRef.current = null;
      isPlayingSpeechRef.current = false;
      currentUtteranceRef.current = null;
      
      // Process next item in queue even on error
      setTimeout(() => processNextInQueue(), 100);
    };

    // Ensure speech synthesis is not paused before speaking
    if (speechSynthesis.paused) {
      speechSynthesis.resume();
    }

    try {
      speechSynthesis.speak(utterance);
    } catch (error) {
      console.error("Error speaking utterance:", error);
      isPlayingSpeechRef.current = false;
      currentUtteranceRef.current = null;
    }
  };

  // Enhanced pause/resume functions
  const pauseAudio = () => {
    if (speechSynthesis && currentUtteranceRef.current) {
      speechSynthesis.pause();
      setIsAudioPaused(true);
    }
  };

  const resumeAudio = () => {
    if (speechSynthesis && currentUtteranceRef.current) {
      speechSynthesis.resume();
      setIsAudioPaused(false);
      // Process any queued items
      processNextInQueue();
    }
  };

  // Stop all speech and clear queue
  const stopSpeaking = () => {
    if (speechSynthesis) {
      speechSynthesis.cancel();
      setIsSpeaking({ doctor: false, patient: false });
      setCurrentSpeaker(null);
      speechQueueRef.current = [];
      isPlayingSpeechRef.current = false;
      currentUtteranceRef.current = null;
      setIsAudioPaused(false);
      // Don't clear spoken messages - they should remain tracked to prevent duplicates
    }
  };


  // Smart auto-scroll function - scrolls to bottom to show latest message
  const smartAutoScroll = () => {
    if (!scrollAreaRef.current) return;
    
    const scrollContainer = scrollAreaRef.current;
    
    // Force scroll to bottom after a short delay to ensure DOM is updated
    setTimeout(() => {
      scrollContainer.scrollTo({
        top: scrollContainer.scrollHeight,
        behavior: "smooth",
      });
    }, 100);
    
    // Also force scroll immediately (fallback for instant updates)
    requestAnimationFrame(() => {
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    });
  };


  // Enhanced text streaming function with continuous speech
  const streamText = (text: string, role: string, onComplete?: () => void, messageId?: string) => {
    const words = text.split(" ");
    let currentIndex = 0;
    let currentText = "";
    let speechBuffer = "";
    let hasStartedSpeaking = false;

    setStreamingMessage({ role, content: "", isComplete: false });

    const messageKey = `${role}-${text.substring(0, 50)}`;
    spokenMessagesRef.current.add(messageKey);
    
    const streamNextWord = () => {
      if (currentIndex < words.length) {
        const word = words[currentIndex];
        currentText += (currentIndex > 0 ? " " : "") + word;
        speechBuffer += (speechBuffer ? " " : "") + word;

        setStreamingMessage({ role, content: currentText, isComplete: false });
        currentIndex++;
        
        // Start speaking after we have enough words (10-15 words) or if we hit a sentence end
        if (
          !hasStartedSpeaking &&
          (speechBuffer.split(" ").length >= 10 ||
            word.endsWith(".") ||
            word.endsWith("!") ||
            word.endsWith("?") ||
            currentIndex >= words.length)
        ) {
          console.log(`Starting speech for ${role} with: "${speechBuffer}..."`);
          addToSpeechQueue(text, role as "doctor" | "patient", messageId); // Speak the entire text
          hasStartedSpeaking = true;
        }
        
        // Stream at different speeds based on role
        const streamDelay = role === "doctor" ? 60 : 80; // Faster streaming for real-time feel
        streamingTimeoutRef.current = setTimeout(streamNextWord, streamDelay);
      } else {
        // If we haven't started speaking yet (short message), start now
        if (!hasStartedSpeaking) {
          console.log(
            `Starting speech for ${role} (end of message): "${text}"`
          );
          addToSpeechQueue(text, role as "doctor" | "patient", messageId);
        }

        setStreamingMessage({ role, content: currentText, isComplete: true });
        
        // Smart auto-scroll conversation to bottom
        smartAutoScroll();
        
        if (onComplete) onComplete();
      }
    };
    
    streamNextWord();
  };

  // Clear streaming
  const clearStreaming = () => {
    if (streamingTimeoutRef.current) {
      clearTimeout(streamingTimeoutRef.current);
      streamingTimeoutRef.current = null;
    }
    setStreamingMessage(null);
  };

  // Update differential diagnosis based on conversation
  const updateDifferentialDiagnosis = async (conversation: ChatMessage[]): Promise<DifferentialDiagnosisItem[]> => {
    // Check if conversation is paused for report generation
    if (conversationPaused) {
      console.log("Conversation paused for report generation");
      return differentialDiagnosis;
    }

    try {
      console.log('🔍 [DIFFERENTIAL DIAGNOSIS] Starting differential diagnosis update...')
      
      // Add loading state immediately
      setDifferentialDiagnosis([{
        condition: "Analyzing...",
        probability: 0,
        reason: "Generating differential diagnosis",
        category: "loading" as any
      }]);
      
      const context = {
        caseId: session.caseId,
        disease: session.disease,
        symptoms: medicalCase?.symptoms || [],
        patientProfile: session.patientProfile,
        conversationHistory: conversation,
        nurseReport: medicalCase?.nurseReport || null,
      };

      // Use consistent patient ID across all API calls
      const consistentPatientId = session?.caseId || medicalCase?.id || `patient-${Date.now()}`;
      
      console.log('📋 [DIFFERENTIAL DIAGNOSIS] Request data:', { 
        context, 
        conversationLength: conversation.length,
        patientId: consistentPatientId
      })

      const startTime = Date.now();
      const response = await fetch("/api/learning/differential-diagnosis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          currentCase: {
            chiefComplaint: medicalCase?.chiefComplaint || 'Not specified',
            symptoms: medicalCase?.symptoms || [],
            disease: medicalCase?.disease || session.disease
          },
          patientInfo: {
            name: session.patientProfile?.name || 'Patient',
            age: session.patientProfile?.age || 'Unknown',
            gender: session.patientProfile?.gender || 'Unknown'
          },
          doctorQuestion: conversation.filter(msg => msg.role === 'doctor').slice(-1)[0]?.content || '',
          doctorThought: doctorThoughts.length > 0 ? doctorThoughts[doctorThoughts.length - 1].thought : '',
          patientResponse: conversation.filter(msg => msg.role === 'patient').slice(-1)[0]?.content || '',
          reports: mapReportsForPrompt(getCurrentSessionPhase() === 'follow-up' ? (getReportsForPrompt() as Report[]) : []),
          conversation: getConversationForPrompt(),
          mode: getCurrentSessionPhase(), // Always pass mode
          isFollowUp: getCurrentSessionPhase() === 'follow-up' // Always pass isFollowUp
        }),
      });
      const responseTime = Date.now() - startTime;
      console.log(`🔍 Differential Diagnosis API Response Time: ${responseTime}ms`);

      if (!response.ok) {
        throw new Error("Failed to generate differential diagnosis");
      }

      const { diagnosis } = await response.json();
      console.log('✅ [DIFFERENTIAL DIAGNOSIS] Generated diagnosis:', diagnosis);
      
      // Ensure diagnosis is an array before mapping
      if (Array.isArray(diagnosis)) {
        // Add API timing to each diagnosis item
        const diagnosisWithTiming = diagnosis.map((item: any) => ({
          ...item,
          apiTime: responseTime
        }));
        setDifferentialDiagnosis(diagnosisWithTiming);
        console.log("🔍 Updated differential diagnosis via updateDifferentialDiagnosis:", diagnosis);
        return diagnosisWithTiming; // Return for immediate use
      } else {
        console.error("❌ [DIFFERENTIAL DIAGNOSIS] Diagnosis is not an array:", diagnosis);
        // Set a default diagnosis if the response is invalid
        setDifferentialDiagnosis([]);
        return [];
      }
    } catch (error) {
      console.error("Error updating differential diagnosis:", error);
      // Reset to default state on error
      const defaultDiagnosis: DifferentialDiagnosisItem[] = [
        {
          condition: "Primary Diagnosis",
          probability: 0,
          reason: "Most likely based on presenting symptoms and history",
          category: "primary" as const,
        },
        {
          condition: "Secondary Consideration",
          probability: 0,
          reason: "Alternative diagnosis requiring further evaluation",
          category: "secondary" as const,
        },
        {
          condition: "Rare Condition",
          probability: 0,
          reason: "Less common but important to consider",
          category: "rare" as const,
        },
        {
          condition: "Rule Out",
          probability: 0,
          reason: "Important differential requiring exclusion",
          category: "rule-out" as const,
        },
      ];
      setDifferentialDiagnosis(defaultDiagnosis);
      return defaultDiagnosis;
    }
  };

  // Continue with next doctor question generation
  const continueWithNextDoctorQuestion = async (
    updatedConversation: ChatMessage[]
  ) => {
    try {
      // Check if conversation is paused - block new doctor questions
      if (conversationPaused || isPaused) {
        console.log("BLOCKED: Conversation paused - not generating next doctor question");
        return;
      }

      if (studentQuestionMode) {
        pauseConversation();
        return;
      }
      
      setConversationStatus("doctor-thinking");
      console.log("Generating next doctor question after patient response");
      
      // Use merged conversation for follow-up sessions
      const conversationForContext = getConversationForPrompt();
      const context = {
        caseId: session.caseId,
        disease: session.disease,
        symptoms: medicalCase?.symptoms || [],
        patientProfile: session.patientProfile,
        conversationHistory: conversationForContext.length > 0 ? conversationForContext : updatedConversation,
      };
      
      // Generate next doctor question
      const nextDoctorMessage: ChatMessage = {
        id: `doctor-${Date.now()}`,
        role: "doctor",
        content: "",
        explanation: "",
        timestamp: new Date().toISOString(),
      };

      const { response: nextDoctorResponse, apiTime } = await makeAPICall(
        "/api/learning/doctor-question",
        {
        method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        body: JSON.stringify({ 
          currentCase: {
            chiefComplaint: medicalCase?.chiefComplaint || 'Not specified',
            symptoms: medicalCase?.symptoms || [],
            disease: medicalCase?.disease || session.disease
          },
          patientInfo: {
            name: session.patientProfile?.name || 'Patient',
            age: session.patientProfile?.age || 'Unknown',
            gender: session.patientProfile?.gender || 'Unknown'
          },
          reports: mapReportsForPrompt(getCurrentSessionPhase() === 'follow-up' ? (getReportsForPrompt() as Report[]) : []),
          conversation: getConversationForPrompt(), // Use merged conversation (initial + follow-up)
          mode: getCurrentSessionPhase(), // Always pass mode
          isFollowUp: getCurrentSessionPhase() === 'follow-up', // Flag for follow-up consultation
          previousDiagnosis: getCurrentSessionPhase() === 'follow-up' ? primaryDiagnosis : undefined
        }),
        },
        nextDoctorMessage.id,
        "Doctor Question"
      );

      if (!nextDoctorResponse.ok) {
        // Add error message to conversation
        const errorMessage: ChatMessage = {
          id: `doctor-error-${Date.now()}`,
          role: "doctor",
          content: "⚠️ Doctor could not respond. Please retry.",
          timestamp: new Date().toISOString(),
        };
        
        const errorSession = {
          ...session,
          conversation: [...updatedConversation, errorMessage],
        };
        onSessionUpdate(errorSession);
        setConversationStatus("idle");
        return;
      }

      const { question: nextQuestion } = await nextDoctorResponse.json();

      // Update the message with the actual content
      nextDoctorMessage.content = nextQuestion;
      nextDoctorMessage.explanation = "";

      setConversationStatus("idle");

      // Update differential diagnosis after next doctor question
      updateDifferentialDiagnosis([...updatedConversation, nextDoctorMessage]);

      // Start streaming the next doctor question
      console.log("🎬 Starting next doctor question streaming...");
      streamText(nextQuestion, "doctor", () => {
        console.log("🎬 Next doctor question streaming completed - triggering parallel API calls");
        // After streaming completes, add to conversation
        const finalUpdatedSession = {
          ...session,
          conversation: [...updatedConversation, nextDoctorMessage],
        };
        onSessionUpdate(finalUpdatedSession);
        clearStreaming();
        
        // Generate doctor thought immediately after doctor question
        generateDoctorThought("Doctor asked question", [nextDoctorMessage]).then(async (updatedThoughts) => {
          // Trigger parallel API calls after doctor question (now without doctor thought)
          console.log("🚀 About to call handleParallelAPICalls for next doctor question...");
          const updatedDiagnosis = await handleParallelAPICalls(nextDoctorMessage, [...updatedConversation, nextDoctorMessage]);
          
          // Save state AFTER both doctor thought and parallel API calls complete
          if (conversationMode === "manual") {
            addConversationState([...updatedConversation, nextDoctorMessage], updatedThoughts, updatedDiagnosis);
          }
        });
      }, nextDoctorMessage.id);
    } catch (error) {
      console.error("Error generating next doctor question:", error);
      setConversationStatus("idle");
      
      // Add error message to conversation
      const errorMessage: ChatMessage = {
        id: `doctor-error-${Date.now()}`,
        role: "doctor",
        content: "⚠️ Doctor could not respond. Please retry.",
        timestamp: new Date().toISOString(),
      };
      
      const errorSession = {
        ...session,
        conversation: [...updatedConversation, errorMessage],
      };
      onSessionUpdate(errorSession);
      }
  };

  // Generate SOAP Note and Prescription (triggered by Conclude button)
  const handleConcludeConversation = async () => {
    try {
      console.log('📋 [CONCLUDE] Starting SOAP note and prescription generation...');
      setShowConcludeButton(false);
      
      // Step 1: Generate SOAP Note
      setIsGeneratingSOAP(true);
      
      // Extract vitals from various possible locations
      let vitalsData = {};
      if (medicalCase?.nurseReport?.vitals && Object.keys(medicalCase.nurseReport.vitals).length > 0) {
        vitalsData = medicalCase.nurseReport.vitals;
      } else if (medicalCase?.vitals && Object.keys(medicalCase.vitals).length > 0) {
        vitalsData = medicalCase.vitals;
      } else if (medicalCase?.vitalSigns && Object.keys(medicalCase.vitalSigns).length > 0) {
        vitalsData = medicalCase.vitalSigns;
      }
      
      console.log('📊 [SOAP GENERATION] Extracted vitals:', vitalsData);
      
      const soapResponse = await fetch('/api/learning/generate-soap-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientInfo: {
            name: medicalCase?.patientProfile?.name || 'Patient',
            age: medicalCase?.patientProfile?.age || medicalCase?.age || 'Unknown',
            gender: medicalCase?.patientProfile?.gender || medicalCase?.gender || 'Unknown',
            occupation: medicalCase?.patientProfile?.occupation || medicalCase?.occupation || 'Not specified',
            chiefComplaint: medicalCase?.chiefComplaint || medicalCase?.patientProfile?.chiefComplaint || 'Not specified',
            symptoms: medicalCase?.symptoms || medicalCase?.patientProfile?.symptoms || [],
            vitals: vitalsData,
            allergies: medicalCase?.patientProfile?.allergies || 'NKDA',
            medicalHistory: medicalCase?.patientProfile?.medicalHistory || medicalCase?.medicalHistory || 'Not specified'
          },
          conversation: getConversationForPrompt(),
          doctorThoughts: doctorThoughts,
          differentialDiagnosis: differentialDiagnosis,
          currentCase: medicalCase,
          reports: getAllReports()
        })
      });

      if (!soapResponse.ok) {
        throw new Error('Failed to generate SOAP note');
      }

      const soapData = await soapResponse.json();
      const generatedSOAP = soapData.soapNote;
      
      console.log('✅ [SOAP GENERATION] SOAP note generated successfully');
      console.log('📄 [SOAP GENERATION] SOAP note length:', generatedSOAP?.length || 0);
      
      setSoapNote(generatedSOAP);
      setIsGeneratingSOAP(false);
      setViewingDocumentType(null); // Clear viewing type when opening initially
      setShowSOAPModal(true);
      
      console.log('🎯 [SOAP MODAL] showSOAPModal set to TRUE, soapNote set');

      // Step 2: Extract primary diagnosis from SOAP note
      const diagnosisMatch = soapData.soapNote.match(/\*\*ASSESSMENT:\*\*[\s\S]*?Primary diagnosis[:\s]+(.*?)(?:\n|with|$)/i);
      const extractedDiagnosis = diagnosisMatch ? diagnosisMatch[1].trim() : 'Clinical diagnosis based on assessment';
      setPrimaryDiagnosis(extractedDiagnosis); // Store for follow-up session

      // Step 3: Generate Prescription
      setIsGeneratingPrescription(true);
      const prescriptionResponse = await fetch('/api/learning/generate-prescription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientInfo: {
            name: medicalCase?.patientProfile?.name || 'Patient',
            age: medicalCase?.patientProfile?.age || medicalCase?.age || 'Unknown',
            gender: medicalCase?.patientProfile?.gender || medicalCase?.gender || 'Unknown',
            weight: medicalCase?.patientProfile?.weight || 'Not specified',
            allergies: medicalCase?.patientProfile?.allergies || 'NKDA'
          },
          soapNote: soapData.soapNote,
          diagnosis: extractedDiagnosis,
          currentCase: medicalCase
        })
      });

      if (!prescriptionResponse.ok) {
        throw new Error('Failed to generate prescription');
      }

      const prescriptionData = await prescriptionResponse.json();
      setPrescription(prescriptionData.prescription);
      setIsGeneratingPrescription(false);
      
      console.log('✅ [PRESCRIPTION GENERATION] Prescription generated successfully');

      // Step 4: Parse Plan section and extract test names (but don't generate reports yet)
      const testNames = soapPlanParserService.parseTestsFromPlan(soapData.soapNote);
      console.log('🔬 [TEST EXTRACTION] Extracted tests from SOAP Plan:', testNames);
      setExtractedTestNames(testNames); // Store for later when "Generate Reports" is clicked

      // Show the combined SOAP + Prescription modal
      setViewingDocumentType(null); // Clear viewing type when opening initially
      setShowSOAPModal(true);

      console.log('✅ [CONCLUDE] SOAP and Prescription generated successfully. Both now displayed in modal.');

    } catch (error) {
      console.error('❌ [CONCLUDE] Error:', error);
      setIsGeneratingSOAP(false);
      setIsGeneratingPrescription(false);
      setIsGeneratingFinalReports(false);
      setShowConcludeButton(true); // Re-show button on error
    }
  };
  
  // Generate medical test reports (triggered by button in SOAP modal)
  const handleGenerateReports = async () => {
    try {
      console.log('🔬 [GENERATE REPORTS] Starting medical test report generation...');
      console.log('🔬 [GENERATE REPORTS] Test names to generate:', extractedTestNames);
      
      if (extractedTestNames.length === 0) {
        console.log('⚠️ [GENERATE REPORTS] No tests found in SOAP Plan. Skipping report generation.');
        // Still show prescription modal
        setShowSOAPModal(false);
        setShowPrescriptionModal(true);
        return;
      }

      setIsGeneratingFinalReports(true);
      
      const reportResults = await soapReportGenerationService.generateReportsFromTests(
        extractedTestNames,
        {
          name: medicalCase?.patientProfile?.name || 'Patient',
          age: medicalCase?.patientProfile?.age || medicalCase?.age || 'Unknown',
          gender: medicalCase?.patientProfile?.gender || medicalCase?.gender || 'Unknown',
          occupation: medicalCase?.patientProfile?.occupation || medicalCase?.occupation || 'Not specified'
        },
        session.conversation,
        doctorThoughts,
        differentialDiagnosis,
        soapNote,
        medicalCase,
        (progress) => {
          console.log(`📊 [REPORT PROGRESS] ${progress.completed}/${progress.total} - ${progress.current}`);
        }
      );

      // Convert successful reports to the Report format
      const generatedReports: Report[] = reportResults
        .filter(result => result.success && result.report)
        .map(result => ({
          type: result.testType,
          summary: result.report.summary || '',
          fullReport: result.report.fullReport || '',
          reportContent: result.report.reportContent || result.report.fullReport || '',
          timestamp: new Date().toISOString()
        }));

      setFinalReports(generatedReports);
      setIsGeneratingFinalReports(false);
      
      console.log(`✅ [GENERATE REPORTS] Generated ${generatedReports.length} reports successfully`);
      
      // Close SOAP modal and show reports sequentially
      setShowSOAPModal(false);
      setIsViewingIndividualReport(false); // Sequential viewing mode
      if (generatedReports.length > 0) {
        setCurrentReportIndex(0); // Start showing first report
      }

    } catch (error) {
      console.error('❌ [GENERATE REPORTS] Error generating reports:', error);
      setIsGeneratingFinalReports(false);
      // Close modal even on error
      setShowSOAPModal(false);
    }
  };
  
  // Handle next action after SOAP modal (without generating reports - deprecated)
  const handleSOAPNext = () => {
    setShowSOAPModal(false);
    setShowPrescriptionModal(true);
  };
  
  // Handle next action after Prescription modal
  const handlePrescriptionNext = () => {
    setShowPrescriptionModal(false);
    if (finalReports.length > 0) {
      setCurrentReportIndex(0);
    }
  };
  
  // Handle next report
  const handleNextReport = () => {
    if (currentReportIndex < finalReports.length - 1) {
      setCurrentReportIndex(currentReportIndex + 1);
    } else {
      // All reports viewed, show consultation complete modal
      setCurrentReportIndex(-1);
      setShowConsultationCompleteModal(true);
    }
  };
  
  // Handle previous report
  const handlePreviousReport = () => {
    if (currentReportIndex > 0) {
      setCurrentReportIndex(currentReportIndex - 1);
    }
  };

  // Generate final AI conclusion message when conversation should terminate
  // Handle moving to follow-up consultation session
  const handleMoveToFollowUpSession = async () => {
    try {
      console.log('🔄 [FOLLOW-UP] Starting transition to follow-up consultation...');
      
      // Step 1: Preserve initial session data
      const initialData = {
        conversation: [...session.conversation],
        soapNote: soapNote || '',
        prescription: prescription || '',
        reports: finalReports || [],
        differentialDiagnosis: [...differentialDiagnosis],
        doctorThoughts: [...doctorThoughts],
        timestamp: new Date().toISOString()
      };
      
      console.log('📊 [FOLLOW-UP] Initial session data preserved:', {
        conversationLength: initialData.conversation.length,
        hasSOAP: !!initialData.soapNote,
        hasPrescription: !!initialData.prescription,
        reportsCount: initialData.reports.length
      });
      
      // Step 2: Move to follow-up phase in store
      if (typeof moveToFollowUp === 'function') {
        moveToFollowUp(initialData);
      } else {
        // Fallback: directly set state if action not available (older store shape)
        useShadowModeStore.setState({
          sessionPhase: 'follow-up',
          initialSessionData: initialData,
        } as any);
      }
      
      // Step 3: Close the consultation complete modal
      setShowConsultationCompleteModal(false);
      
      // Step 4: Generate follow-up greeting from AI
      console.log('👋 [FOLLOW-UP] Generating AI greeting...');
      const greetingResponse = await fetch('/api/learning/follow-up-greeting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientInfo: {
            name: medicalCase?.patientProfile?.name || 'Patient',
            age: medicalCase?.patientProfile?.age || medicalCase?.age || 'Unknown',
            gender: medicalCase?.patientProfile?.gender || medicalCase?.gender || 'Unknown'
          },
          soapNote: initialData.soapNote,
          prescription: initialData.prescription,
          reports: initialData.reports,
          previousDiagnosis: primaryDiagnosis || 'Clinical assessment completed',
          daysSinceLastVisit: 7
        })
      });
      
      if (!greetingResponse.ok) {
        throw new Error('Failed to generate follow-up greeting');
      }
      
      const { greeting } = await greetingResponse.json();
      console.log('✅ [FOLLOW-UP] Greeting generated:', greeting.substring(0, 100));
      
      // Step 5: Clear current conversation for follow-up (but preserve in store)
      const followUpConversation: ChatMessage[] = [
        {
          id: `follow-up-greeting-${Date.now()}`,
          role: 'doctor',
          content: greeting,
          timestamp: new Date().toISOString(),
          isFollowUp: true
        }
      ];
      
      // Step 6: Update session with new conversation
      const updatedSession = {
        ...session,
        conversation: followUpConversation,
        isFollowUp: true,
        isComplete: false // IMPORTANT: Reset to allow continuation
      };
      
      onSessionUpdate(updatedSession);
      
      // Step 7: Stream the greeting with text animation
      streamText(greeting, 'doctor', undefined, `follow-up-greeting-${Date.now()}`);
      
      // Step 8: Restore SOAP/Prescription from initial session data (keep them visible in follow-up)
      // These should remain available from the initial consultation
      if (initialData.soapNote) {
        setSoapNote(initialData.soapNote);
        console.log('✅ [FOLLOW-UP] Restored SOAP note from initial session');
      }
      if (initialData.prescription) {
        setPrescription(initialData.prescription);
        console.log('✅ [FOLLOW-UP] Restored prescription from initial session');
      }
      // Keep final reports from initial session as well
      if (initialData.reports && initialData.reports.length > 0) {
        setFinalReports(initialData.reports);
        console.log('✅ [FOLLOW-UP] Restored', initialData.reports.length, 'reports from initial session');
      }
      setExtractedTestNames([]);
      setShowConcludeButton(false);
      
      // Step 9: Reset conversation controls
      setConversationStatus('idle');
      setIsProcessing(false);
      setIsPaused(false);
      setConversationPaused(false);
      
      // Step 10: Clear differential diagnosis and doctor thoughts for fresh follow-up
      setDifferentialDiagnosis([]);
      setDoctorThoughts([]);
      setIsDiagnosisReady(false);
      setTerminationDecision(null);
      
      // Step 11: Reset conversation states tracking
      if (conversationStatesRef.current) {
        conversationStatesRef.current = [];
        setCurrentStateIndex(0);
        console.log('🔄 [FOLLOW-UP] Reset conversation states');
      }
      
      // Step 12: Initialize first state with the greeting
      if (conversationMode === 'manual') {
        setTimeout(() => {
          addConversationState(followUpConversation, [], []);
          console.log('💾 [FOLLOW-UP] Saved initial greeting state');
        }, 100);
      }
      
      console.log('✅ [FOLLOW-UP] Transition complete - ready for follow-up consultation');
      
      // Step 13: Auto-trigger continuation after a brief delay (if in auto mode)
      if (conversationMode === 'auto') {
        setTimeout(() => {
          console.log('🔄 [FOLLOW-UP] Auto-continuing conversation after greeting');
          continueConversation();
        }, 2000); // Wait 2 seconds after greeting
      }
      
    } catch (error) {
      console.error('❌ [FOLLOW-UP] Error transitioning to follow-up:', error);
      alert('Failed to start follow-up consultation. Please try again.');
    }
  };
  
  const generateFinalDoctorConclusion = async (conversation: ChatMessage[]) => {
    try {
      console.log('🎬 [FINAL CONCLUSION] Generating AI conclusion message...');
      
      const response = await fetch('/api/learning/doctor-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId: session.caseId,
          currentCase: medicalCase,
          patientInfo: medicalCase?.patientProfile || session.patientProfile,
          conversation: conversation, // Changed from conversationHistory to match API expectation
          reports: getAllReports(),
          disease: session.disease,
          isConclusion: true, // Special flag to indicate this is the conclusion
          instruction: `Based on the comprehensive conversation history, you have gathered sufficient clinical information to make a diagnosis. Generate a brief, professional conclusion statement indicating that you have enough information and will now formulate your assessment. The statement should:
- Acknowledge the information gathered
- Be empathetic and professional
- Indicate readiness to conclude the consultation
- Be 2-3 sentences maximum
Example: "Thank you for providing all this information. Based on what you've shared about your symptoms, medical history, and risk factors, I have sufficient clinical data to formulate a comprehensive assessment of your condition. Let me now conclude our consultation with a detailed evaluation."
Do NOT ask any more questions. This is a conclusion statement only.`
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate conclusion');
      }

      const data = await response.json();
      const conclusionText = data.question || data.nextQuestion || "I believe I have gathered enough information to make a comprehensive assessment of your condition. Let me conclude our consultation.";
      
      console.log('✅ [FINAL CONCLUSION] AI conclusion generated:', conclusionText);

      // Add the AI-generated conclusion to conversation
      const finalDoctorMessage: ChatMessage = {
        id: `msg-final-${Date.now()}`,
        role: "doctor",
        content: conclusionText,
        timestamp: new Date().toISOString(),
      };
      
      const updatedConversation = [...conversation, finalDoctorMessage];
      
      console.log('🎯 [FINAL CONCLUSION] Setting showConcludeButton to TRUE');
      console.log('📝 [FINAL CONCLUSION] Final conversation length:', updatedConversation.length);
      
      setIsDiagnosisReady(true);
      setConversationStatus("diagnosis-ready");
      setShowConcludeButton(true);
      
      // Update session with final message
      const updatedSession = {
        ...session,
        conversation: updatedConversation,
        isComplete: true,
      };
      onSessionUpdate(updatedSession);
      
      console.log('✅ [FINAL CONCLUSION] State updates complete - Conclude button should now be visible');
      
    } catch (error) {
      console.error('❌ [FINAL CONCLUSION] Error generating conclusion:', error);
      
      // Fallback to hardcoded message if API fails
      const fallbackMessage: ChatMessage = {
        id: `msg-final-${Date.now()}`,
        role: "doctor",
        content: "I believe I have gathered enough information to make a comprehensive assessment of your condition. Let me conclude our consultation.",
        timestamp: new Date().toISOString(),
      };
      
      const updatedConversation = [...conversation, fallbackMessage];
      
      setIsDiagnosisReady(true);
      setConversationStatus("diagnosis-ready");
      setShowConcludeButton(true);
      
      const updatedSession = {
        ...session,
        conversation: updatedConversation,
        isComplete: true,
      };
      onSessionUpdate(updatedSession);
    }
  };

  // Check if conversation should be terminated
  const checkConversationTermination = async (conversation: ChatMessage[]) => {
    try {
      const currentPhase = getCurrentSessionPhase();
      const isFollowUpSession = currentPhase === 'follow-up';
      
      // Count doctor-patient exchanges (each exchange = doctor question + patient response)
      const doctorMessages = conversation.filter(msg => msg.role === 'doctor').length;
      const patientMessages = conversation.filter(msg => msg.role === 'patient').length;
      const exchanges = Math.min(doctorMessages, patientMessages); // Actual exchanges completed
      
      // For follow-up sessions, require minimum 3 exchanges (6 messages) before checking termination
      // This ensures proper discussion of test results, patient concerns, and treatment options
      if (isFollowUpSession && conversation.length < 6) {
        console.log(`⏸️ [TERMINATION CHECK] Follow-up session too short (${conversation.length} messages, ${exchanges} exchanges). Minimum 6 messages (3 exchanges) required before termination check.`);
        return false;
      }
      
      // For follow-up sessions, also check that we have at least 3 doctor-patient exchanges
      if (isFollowUpSession && exchanges < 3) {
        console.log(`⏸️ [TERMINATION CHECK] Follow-up session needs more exchanges (${exchanges} exchanges). Minimum 3 exchanges required.`);
        return false;
      }
      
      const context = {
        caseId: session.caseId,
        disease: session.disease,
        symptoms: medicalCase?.symptoms || [],
        patientProfile: session.patientProfile,
        conversationHistory: conversation,
        nurseReport: medicalCase?.nurseReport || null,
        mode: currentPhase,
        isFollowUp: isFollowUpSession,
      };

      console.log("🔍 Checking conversation termination:", {
        conversationLength: conversation.length,
        exchanges: exchanges,
        doctorMessages: doctorMessages,
        patientMessages: patientMessages,
        mode: currentPhase,
        isFollowUp: isFollowUpSession,
        context: context
      });

      const decision =
        await conversationTerminationService.shouldTerminateConversation(
          context
        );
      
      console.log("🔍 Termination decision:", decision);
      setTerminationDecision(decision);

      if (
        decision.shouldTerminate &&
        decision.diagnosticClarity === "sufficient"
      ) {
        console.log(
          "Conversation should be terminated - sufficient clinical information gathered"
        );
        
        // Generate AI conclusion message via doctor-question API
        await generateFinalDoctorConclusion(conversation);
        
        return true;
      }
      
      return false;
    } catch (error) {
      console.error("Error checking conversation termination:", error);
      return false;
    }
  };


  // Intelligent Report Detection and Handling (legacy - for pattern matching)
  const detectAndHandleReportRecommendations = async (
    doctorThought: string,
    conversationHistory: any[]
  ) => {
    try {
      console.log("🔍 [REPORT DETECTION] Analyzing doctor thought:", doctorThought);
      
      // Analyze doctor's thought for test recommendations
      const detectionResult = reportDetectionService.analyzeDoctorThought(doctorThought, true); // Enable debug mode
      
      console.log("🔍 [REPORT DETECTION] Detection result:", {
        hasRecommendations: detectionResult.hasRecommendations,
        detectedTestsCount: detectionResult.detectedTests.length,
        detectedTests: detectionResult.detectedTests
      });
      
      if (detectionResult.hasRecommendations && detectionResult.detectedTests.length > 0) {
        console.log("🔍 [REPORT DETECTION] ✅ Detected test recommendations:", detectionResult.detectedTests);
        
        // Get patient ID for duplicate checking
        const patientId = session?.caseId || medicalCase?.id || `patient-${Date.now()}`;
        
        // Check for duplicates and filter out already available tests
        const filteredTests: DetectedTest[] = [];
        const duplicateNotes: string[] = [];
        
        for (const test of detectionResult.detectedTests) {
          try {
            const duplicateCheck = await duplicateTestPreventionService.checkForDuplicate({
              testType: test.type,
              patientId,
              specificTestName: test.type
            });
            
            if (duplicateCheck.isDuplicate) {
              console.log(`🚫 [DUPLICATE PREVENTION] Preventing duplicate ${test.type} request`);
              duplicateNotes.push(duplicateCheck.systemNote || `[SYSTEM NOTE: ${test.type} report already available in patient records.]`);
              
              // Note: System note added to duplicate prevention (no longer using context manager)
            } else {
              console.log(`✅ [DUPLICATE PREVENTION] ${test.type} is available for generation`);
              filteredTests.push(test);
            }
          } catch (error) {
            console.error(`❌ [DUPLICATE PREVENTION] Error checking ${test.type}:`, error);
            // If duplicate check fails, allow the test to proceed
            filteredTests.push(test);
          }
        }
        
        // Show duplicate notes if any
        if (duplicateNotes.length > 0) {
          console.log("📝 [DUPLICATE PREVENTION] Duplicate notes:", duplicateNotes);
          // You could show these notes in the UI if needed
        }
        
        // Only proceed if there are tests that can be generated
        if (filteredTests.length > 0) {
          console.log("🔍 [REPORT DETECTION] ✅ Filtered tests available for generation:", filteredTests);
          
          // Store filtered detection results
          setDetectedTests(filteredTests);
          setCurrentDoctorThought(doctorThought);
          
          console.log("🔍 [REPORT DETECTION] State updated - filteredTests:", filteredTests.length);
          
          console.log("🔍 [REPORT DETECTION] Showing smart popup for user selection");
          console.log("🔍 [REPORT DETECTION] Setting showSmartReportPopup to true");
          // Show smart popup for user selection
          setShowSmartReportPopup(true);
          setConversationPaused(true);
          console.log("🔍 [REPORT DETECTION] Popup state set - should show popup now");
        } else {
          console.log("🔍 [REPORT DETECTION] ❌ All detected tests are duplicates - no new tests to generate");
        }
      } else {
        console.log("🔍 [REPORT DETECTION] ❌ No test recommendations detected");
      }
    } catch (error) {
      console.error("❌ [REPORT DETECTION] Error in report detection:", error);
    }
  };

  // Handle generating selected reports
  const handleGenerateSelectedReports = async (selectedTests: DetectedTest[]) => {
    if (selectedTests.length === 0) return;
    
    setIsGeneratingMultipleReports(true);
    setShowSmartReportPopup(false);
    setShowGeneratedReports(true);
    
    try {
      // Build comprehensive patient info for report generation
      const patientInfo = {
        // Basic demographics
        name: propMedicalCase?.patientProfile?.name || 'Patient',
        age: propMedicalCase?.patientProfile?.age || 45,
        gender: propMedicalCase?.patientProfile?.gender || 'Unknown',
        
        // Current presentation
        chiefComplaint: propMedicalCase?.chiefComplaint || propMedicalCase?.patientProfile?.chiefComplaint || 'Not specified',
        symptoms: propMedicalCase?.symptoms || [],
        disease: propMedicalCase?.diseaseName || propMedicalCase?.disease || 'Under investigation',
        
        // Medical history
        medicalHistory: Array.isArray(propMedicalCase?.history) 
          ? propMedicalCase.history.join(', ') 
          : (propMedicalCase?.history || 'Not specified'),
        pastMedicalHistory: propMedicalCase?.patientProfile?.pastMedicalHistory || 'Not specified',
        familyHistory: propMedicalCase?.patientProfile?.familyHistory || 'Not specified',
        socialHistory: propMedicalCase?.patientProfile?.socialHistory || 'Not specified',
        medications: propMedicalCase?.patientProfile?.medications || 'Not specified',
        allergies: propMedicalCase?.patientProfile?.allergies || 'None known',
        
        // Clinical data
        vitals: propMedicalCase?.vitalSigns || {},
        physicalExam: propMedicalCase?.physicalExam || 'Not performed',
        
        // Additional context
        occupation: propMedicalCase?.patientProfile?.occupation || 'Not specified'
      };
      
      const results = await parallelReportGenerationService.generateReports(
        selectedTests,
        patientInfo,
        session.conversation || [],
        currentDoctorThought,
        session?.caseId || propMedicalCase?.id || `patient-${Date.now()}`,
        (progress) => {
          setGenerationProgress(progress);
        }
      );
      
      // Process successful results
      const successfulReports = results
        .filter(result => result.success && result.report)
        .map(result => ({
          id: `report-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          reportType: result.testType,
          reportContent: result.report,
          patientInfo: {
            name: propMedicalCase?.patientProfile?.name || 'Patient',
            age: propMedicalCase?.patientProfile?.age || 45,
            gender: propMedicalCase?.patientProfile?.gender || 'Unknown'
          },
          timestamp: new Date().toISOString(),
          doctorThoughtContext: currentDoctorThought
        }));
      
      // Convert to shadow mode report format with new structured content
      // Calculate questionIndex - count doctor messages in conversation (conversation alternates doctor/patient)
      const currentQuestionIndex = Math.floor(session.conversation.length / 2);
      const shadowModeReports = successfulReports.map(report => ({
        type: report.reportType,
        summary: report.reportContent.summary || 'Report generated',
        fullReport: report.reportContent.fullReport || report.reportContent.reportContent || JSON.stringify(report.reportContent),
        reportContent: report.reportContent.reportContent || report.reportContent.fullReport || JSON.stringify(report.reportContent),
        timestamp: report.timestamp,
        questionIndex: currentQuestionIndex, // Track which doctor question generated this report
        conversationLength: session.conversation.length // Track conversation length at time of generation
      }));

      // Add reports to cache
      shadowModeReports.forEach(report => {
        addReportToCache(report);
        console.log("📋 [SHADOW STORE] Added report to cache:", report.type, "for question index:", report.questionIndex);
      });
      
      // Verify reports were added
      const allReportsAfter = getAllReports();
      console.log("📋 [SHADOW STORE] Total reports after adding:", allReportsAfter.length);
      console.log("📋 [SHADOW STORE] All reports:", (allReportsAfter as Report[]).map((r: Report) => ({ type: r.type, timestamp: r.timestamp })));

      // Insert report state into timeline
      console.log(`🧾 [STATE] Inserting report state (${shadowModeReports.length} reports)`);
      addReportState(shadowModeReports, currentDoctorThought);
      
      // Report states are now automatically available through shadow mode store
      console.log(`📋 [REPORTS] Reports saved to shadow mode store:`, shadowModeReports.length, "reports");
      
      console.log("📋 [REPORT GENERATION] Successfully generated and cached reports:", successfulReports.length);
      
    } catch (error) {
      console.error("Error generating reports:", error);
    } finally {
      setIsGeneratingMultipleReports(false);
    }
  };

  // Handle continue conversation after reports
  const handleContinueAfterReports = () => {
    setShowGeneratedReports(false);
    setConversationPaused(false);
    console.log("🔄 Conversation resumed with new report context");
  };

  // Generate real-time doctor thoughts
  const generateDoctorThought = async (
    context: string,
    conversationHistory: any[]
  ): Promise<any[]> => {
    if (isGeneratingThought) return doctorThoughts;

    // Check if conversation is paused for report generation
    if (conversationPaused) {
      console.log("Conversation paused for report generation");
      return doctorThoughts;
    }

    setIsGeneratingThought(true);
    setCurrentThought("");
    
    // Use consistent patient ID across all API calls
    const consistentPatientId = session?.caseId || medicalCase?.id || `patient-${Date.now()}`;
    
    console.log('🔍 [DOCTOR THOUGHT] Using consistent patient ID:', consistentPatientId);
    
    try {
      const response = await fetch("/api/learning/doctor-thought", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          context, 
          conversation: getConversationForPrompt(), // Use merged conversation (initial + follow-up)
          currentCase: medicalCase,
          patientInfo: {
            age: medicalCase?.age || "Not specified",
            gender: medicalCase?.gender || "Not specified",
            name: medicalCase?.patientProfile?.name || "Patient",
            occupation: medicalCase?.occupation || "Not specified",
            },
            instruction:
              "Generate exactly 2 lines of focused clinical reasoning that synthesizes all available patient data (conversation history, patient info, reports). Be concise but comprehensive - think like a senior attending physician making a quick but thorough assessment.",
            medicalReport: medicalReport || null,
            reports: mapReportsForPrompt(getCurrentSessionPhase() === 'follow-up' ? (getReportsForPrompt() as Report[]) : []),
            mode: getCurrentSessionPhase(), // Always pass mode
            isFollowUp: getCurrentSessionPhase() === 'follow-up', // Always pass isFollowUp
            patientId: consistentPatientId
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to generate doctor thought");
      }

      const { thought, redFlags, fullResponse } = await response.json();
      
      console.log("🔍 [DOCTOR THOUGHT] Received response:", { thought, redFlags });
      
      // Add thought to history
      const newThought = {
        time: new Date().toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }),
        thought: thought,
      };

      const updatedThoughts = [...doctorThoughts, newThought];
      setDoctorThoughts(updatedThoughts);
      setCurrentThought(thought);
      
      // Store thought with the current conversation length as key
      const conversationKey = session.conversation.length.toString();
      setHistoricalThoughts(prev => {
        const newMap = new Map(prev);
        // Store only the thoughts for this specific conversation point
        const existingThoughts = newMap.get(conversationKey) || [];
        newMap.set(conversationKey, [...existingThoughts, newThought]);
        return newMap;
      });
      
      setIsGeneratingThought(false);
      return updatedThoughts;
    } catch (error) {
      console.error("Error generating doctor thought:", error);
      setCurrentThought("Analyzing patient presentation...");
      setIsGeneratingThought(false);
      return doctorThoughts;
    }
  };

  const evaluateWithAISupervisor = async (question: string, role: "doctor" | "student") => {
    if (!aiSupervisorEnabled) return null;

    // Check if conversation is paused for report generation
    if (conversationPaused) {
      console.log("Conversation paused for report generation");
      return null;
    }

    const startTime = Date.now();
    setIsEvaluating(true);
    try {
      const context = {
        disease: medicalCase?.disease || session.disease,
        symptoms: medicalCase?.symptoms || [],
        patientProfile: medicalCase?.patientProfile || session.patientProfile,
        conversationHistory: session.conversation || [],
      };

      const response = await fetch("/api/learning/ai-supervisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          role,
          context,
        }),
      });

      const responseTime = Date.now() - startTime;
      console.log(`🛡️ AI Supervisor API Response Time: ${responseTime}ms`);

      if (!response.ok) {
        throw new Error("Failed to evaluate with AI supervisor");
      }

      const { evaluation } = await response.json();
      
      if (evaluation.shouldIntervene) {
        const intervention = {
          id: `intervention-${Date.now()}`,
          timestamp: new Date().toISOString(),
          role,
          question,
          reason: evaluation.interventionReason,
          content: evaluation.content,
        };
        
        setSupervisorInterventions(prev => [...prev, intervention]);
        return intervention;
      }
      
      return null;
    } catch (error) {
      console.error("Error evaluating with AI supervisor:", error);
      return null;
    } finally {
      setIsEvaluating(false);
    }
  };

  // Test API connectivity (simplified - no doctor thought call)
  const testAPIConnectivity = async () => {
    try {
      // Simple connectivity test without making actual API calls
      console.log("🔍 API Connectivity Test - Skipping actual API call to prevent duplicate doctor thought calls");
      return true; // Assume API is available
    } catch (error) {
      console.error("🔍 API Connectivity Test - Error:", error);
      return false;
    }
  };

  // Track last message that triggered API calls to prevent duplicates
  const lastAPITriggerRef = useRef<string | null>(null);

  // Parallel API calls after doctor question or patient response
  const handleParallelAPICalls = async (message: ChatMessage, conversationHistory: ChatMessage[]): Promise<DifferentialDiagnosisItem[]> => {
    const startTime = Date.now();
    console.log(`🚀 Starting parallel API calls after ${message.role} message...`);
    console.log(`📝 Message content:`, message.content);
    console.log(`📊 Conversation history length:`, conversationHistory.length);

    // Prevent duplicate API calls for the same message
    const messageKey = `${message.id}-${message.role}`;
    if (lastAPITriggerRef.current === messageKey) {
      console.log("BLOCKED: Duplicate API call prevented for message:", messageKey);
      return differentialDiagnosis;
    }
    lastAPITriggerRef.current = messageKey;

    // Check if conversation is paused - block API calls
    if (isPaused || conversationPaused) {
      console.log("BLOCKED: Conversation paused - skipping API calls");
      return differentialDiagnosis;
    }

    // Check network connectivity
    if (!navigator.onLine) {
      console.warn("⚠️ Network is offline - skipping API calls");
      return differentialDiagnosis;
    }

    // Test API connectivity first
    const isAPIAvailable = await testAPIConnectivity();
    if (!isAPIAvailable) {
      console.warn("⚠️ API is not available - skipping API calls");
      return differentialDiagnosis;
    }

    // Prepare context for all API calls
    const context = {
      caseId: session.caseId,
      disease: session.disease,
      symptoms: medicalCase?.symptoms || [],
      patientProfile: session.patientProfile,
      conversationHistory: conversationHistory,
    };

    // Variable to capture the latest diagnosis from API
    let latestDiagnosis = differentialDiagnosis;

    // Create all API calls as promises
    const apiCalls = [];

    // 1. AI Supervisor Evaluation
    if (aiSupervisorEnabled) {
      apiCalls.push(
        (async () => {
          const startTime = Date.now();
          try {
            const response = await fetch("/api/learning/ai-supervisor", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                question: message.content,
                role: message.role,
                context: {
                  disease: medicalCase?.disease || session.disease,
                  symptoms: medicalCase?.symptoms || [],
                  patientProfile: medicalCase?.patientProfile || session.patientProfile,
                  conversationHistory: conversationHistory,
                },
              }),
            });
            const responseTime = Date.now() - startTime;
            console.log(`🛡️ AI Supervisor API Response Time: ${responseTime}ms`);
            
            // Record API timing for the message
            setMessageTimings(prev => {
              const current = prev.get(message.id) || { apiTime: 0, speechTime: 0 };
              return new Map(prev.set(message.id, { ...current, apiTime: responseTime }));
            });
            
            if (response.ok) {
              const { evaluation } = await response.json();
              if (evaluation.shouldIntervene) {
                const intervention = {
                  id: `intervention-${Date.now()}`,
                  timestamp: new Date().toISOString(),
                  role: "doctor",
                  question: message.content,
                  reason: evaluation.interventionReason,
                  content: evaluation.content,
                };
                setSupervisorInterventions(prev => [...prev, intervention]);
              }
            } else {
              console.warn("AI Supervisor API returned non-ok status:", response.status);
            }
          } catch (error) {
            console.error("AI Supervisor API Error:", error);
            // Don't throw - let other API calls continue
          }
        })()
      );
    }

    // Doctor Thought is now handled separately in the main conversation flow
    // This ensures the correct sequence: doctor question -> doctor thought -> differential diagnosis -> patient response

    // 2. Differential Diagnosis Update (Optimized)
    apiCalls.push(
      (async () => {
        const startTime = Date.now();
        console.log("🔍 [DIFFERENTIAL DIAGNOSIS] Starting optimized differential diagnosis generation...");
        
        // Add loading state immediately
        setDifferentialDiagnosis([{
          condition: "Analyzing...",
          probability: 0,
          reason: "Generating differential diagnosis",
          category: "loading" as any
        }]);
        
        // Optimize: Only send recent context (last 3 exchanges)
        const recentConversation = conversationHistory.slice(-6);
        const optimizedContext = {
          ...context,
          conversationHistory: recentConversation
        };
        
        const requestBody = {
          context: optimizedContext,
          conversation: recentConversation, // Optimized: reduced context
          currentCase: medicalCase,
          medicalReport: medicalReport || null,
          reports: mapReportsForPrompt(getReportsForPrompt() as Report[])
        };
        
        try {
          
          // Use regular API for consistency
          const response = await fetch("/api/learning/differential-diagnosis", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ...requestBody,
              // Ensure follow-up sends reports; initial can omit
              reports: mapReportsForPrompt(getCurrentSessionPhase() === 'follow-up' ? (getReportsForPrompt() as Report[]) : []),
              mode: getCurrentSessionPhase(), // Always pass mode
              isFollowUp: getCurrentSessionPhase() === 'follow-up' // Always pass isFollowUp
            }),
          });

          if (!response.ok) {
            throw new Error("Failed to generate differential diagnosis");
          }

          const { diagnosis } = await response.json();
          const responseTime = Date.now() - startTime;
                
                if (Array.isArray(diagnosis) && diagnosis.length > 0) {
                  setDifferentialDiagnosis(diagnosis);
                  latestDiagnosis = diagnosis; // Capture for immediate return
                  
                  // Store diagnosis with the current conversation length as key
                  const conversationKey = session.conversation.length.toString();
                  setHistoricalDiagnosis(prev => {
                    const newMap = new Map(prev);
                    newMap.set(conversationKey, diagnosis);
                    return newMap;
                  });
                  
            console.log("🔍 Differential Diagnosis Complete:", diagnosis);
                } else {
            console.error("❌ Diagnosis is not an array:", diagnosis);
            setDifferentialDiagnosis([]);
            latestDiagnosis = [];
                }
              } catch (error) {
          console.error("Differential Diagnosis API Error:", error);
          setDifferentialDiagnosis([]);
          latestDiagnosis = [];
        }
      })()
    );

    // Note: Patient Response Generation is handled separately in the main conversation flow
    // This parallel API call is only for doctor questions, not patient responses

    // Execute all API calls in parallel with extended timeout for streaming
    console.log(`🚀 Executing ${apiCalls.length} optimized parallel API calls...`);
    try {
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('API calls timeout')), 15000); // Extended to 15s for streaming
      });
      
      await Promise.race([
        Promise.allSettled(apiCalls), // Use allSettled to not fail if one API fails
        timeoutPromise
      ]);
      
      const totalTime = Date.now() - startTime;
      console.log(`✅ All optimized parallel API calls completed in: ${totalTime}ms`);
      console.log(`📊 Returning diagnosis with ${latestDiagnosis.length} items`);
      
      // Return the captured diagnosis from API for immediate use
      return latestDiagnosis;
    } catch (error) {
      console.error("Error in optimized parallel API calls:", error);
      console.error("Error details:", error instanceof Error ? error.message : "Unknown error");
      // Don't throw - let the conversation continue
      return latestDiagnosis;
    }
  };

  const handleStudentQuestion = async () => {
    if (!studentQuestionInput.trim() || isProcessing) return;

    // Check if conversation is paused for report generation
    if (conversationPaused) {
      console.log("Conversation paused for report generation");
      return;
    }

    setIsProcessing(true);
    try {
      // Create student message
      const studentMessage: ChatMessage = {
        id: `student-${Date.now()}`,
        role: "student",
        content: studentQuestionInput,
        timestamp: new Date().toISOString(),
      };

      // Add student message to conversation
      const updatedConversation = [...session.conversation, studentMessage];
      const updatedSession = {
        ...session,
        conversation: updatedConversation,
      };

      onSessionUpdate(updatedSession);

      // Trigger parallel API calls for student question
      const startTime = Date.now();
      console.log("🚀 Starting parallel API calls after student question...");

      const apiCalls = [];

      // 1. AI Supervisor Evaluation
      if (aiSupervisorEnabled) {
        apiCalls.push(
          (async () => {
            const startTime = Date.now();
            try {
              const response = await fetch("/api/learning/ai-supervisor", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  question: studentQuestionInput,
                  role: "student",
                  context: {
                    disease: medicalCase?.disease || session.disease,
                    symptoms: medicalCase?.symptoms || [],
                    patientProfile: medicalCase?.patientProfile || session.patientProfile,
                    conversationHistory: updatedConversation,
                  },
                }),
              });
              const responseTime = Date.now() - startTime;
              console.log(`🛡️ AI Supervisor API Response Time: ${responseTime}ms`);
              
              if (response.ok) {
                const { evaluation } = await response.json();
                if (evaluation.shouldIntervene) {
                  const intervention = {
                    id: `intervention-${Date.now()}`,
                    timestamp: new Date().toISOString(),
                    role: "student",
                    question: studentQuestionInput,
                    reason: evaluation.interventionReason,
                    content: evaluation.content,
                  };
                  setSupervisorInterventions(prev => [...prev, intervention]);
                }
              }
            } catch (error) {
              console.error("AI Supervisor API Error:", error);
            }
          })()
        );
      }

      // 2. Patient Response Generation
      apiCalls.push(
        (async () => {
          const startTime = Date.now();
          try {
            const context = {
              caseId: session.caseId,
              disease: session.disease,
              symptoms: medicalCase?.symptoms || [],
              patientProfile: session.patientProfile,
              conversationHistory: updatedConversation,
            };

            // Use consistent patient ID across all API calls
            const consistentPatientId = session?.caseId || medicalCase?.id || `patient-${Date.now()}`;
            
            console.log('🔍 [PATIENT RESPONSE] Using consistent patient ID:', consistentPatientId);
            
            const response = await fetch("/api/learning/patient-response", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                context,
                conversation: updatedConversation,
                question: studentQuestionInput,
                patientId: consistentPatientId
              }),
            });
            const responseTime = Date.now() - startTime;
            console.log(`👤 Patient Response API Response Time: ${responseTime}ms`);
            
            if (response.ok) {
              const { response: patientText } = await response.json();
              const patientMessage: ChatMessage = {
                id: `patient-${Date.now()}`,
                role: "patient",
                content: patientText,
                timestamp: new Date().toISOString(),
              };
              
              // Update conversation with patient response
              const finalConversation = [...updatedConversation, patientMessage];
              const finalSession = {
                ...updatedSession,
                conversation: finalConversation,
              };
              onSessionUpdate(finalSession);
              
              // Update differential diagnosis after patient response
              updateDifferentialDiagnosis(finalConversation);
            }
          } catch (error) {
            console.error("Patient Response API Error:", error);
          }
        })()
      );

      // Execute all API calls in parallel
      try {
        await Promise.all(apiCalls);
        const totalTime = Date.now() - startTime;
        console.log(`✅ All parallel API calls completed in: ${totalTime}ms`);
      } catch (error) {
        console.error("Error in parallel API calls:", error);
      }

      // Clear student question
      setStudentQuestionInput("");

    } catch (error) {
      console.error("Error handling student question:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // Update messages when conversation changes
  useEffect(() => {
    const conversationMessages = session.conversation.map((msg, index) => {
      const timing = getMessageTiming(msg.id);
      return {
        speaker: msg.role === "doctor" ? "doctor" : msg.role === "student" ? "student" : "patient",
      text: msg.content,
        time: new Date(msg.timestamp).toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }),
        id: msg.id,
        timing: timing,
      };
    });
    setMessages(conversationMessages);
    
    // Smart auto-scroll when new messages are added - use multiple timeouts to ensure scroll happens
    if (conversationMessages.length > 0) {
      // Immediate scroll attempt
      setTimeout(() => smartAutoScroll(), 100);
      // Second attempt after DOM fully updates
      setTimeout(() => smartAutoScroll(), 300);
      // Third attempt for longer content like interventions
      setTimeout(() => smartAutoScroll(), 500);
    }
  }, [session.conversation]);

  // Handle speech queue processing when audio is resumed
  useEffect(() => {
    if (!isAudioPaused) {
      processNextInQueue();
    }
  }, [isAudioPaused]);

  // Scroll when supervisor interventions are added (they can be long)
  useEffect(() => {
    if (supervisorInterventions.length > 0) {
      setTimeout(() => smartAutoScroll(), 200);
      setTimeout(() => smartAutoScroll(), 500);
      setTimeout(() => smartAutoScroll(), 800);
    }
  }, [supervisorInterventions.length]);

  // Scroll when streaming message completes
  useEffect(() => {
    if (streamingMessage?.isComplete) {
      setTimeout(() => smartAutoScroll(), 200);
      setTimeout(() => smartAutoScroll(), 500);
    }
  }, [streamingMessage?.isComplete]);

  // Fallback: Ensure speech happens for complete messages if streaming speech fails
  useEffect(() => {
    if (session.conversation.length > 0 && !isPaused && !streamingMessage) {
      const latestMessage =
        session.conversation[session.conversation.length - 1];
      const messageKey = `${
        latestMessage.role
      }-${latestMessage.content.substring(0, 50)}`;
      
      // Only speak if this message hasn't been spoken yet and no speech is queued/playing
      if (
        !spokenMessagesRef.current.has(messageKey) &&
        speechQueueRef.current.length === 0 &&
        !isPlayingSpeechRef.current
      ) {
        console.log(
          `Fallback speech for: ${
            latestMessage.role
          } - "${latestMessage.content.substring(0, 50)}..."`
        );
        spokenMessagesRef.current.add(messageKey);
        addToSpeechQueue(
          latestMessage.content,
          latestMessage.role as "doctor" | "patient"
        );
      }
    }
  }, [session.conversation.length, isPaused, streamingMessage]);
  
  // Handle pause/resume for conversation flow
  useEffect(() => {
    if (isPaused) {
      setConversationStatus("paused");
    } else if (conversationStatus === "paused") {
      setConversationStatus("idle");
    }
  }, [isPaused]);

  // Auto-continue conversation when not paused and not processing
  useEffect(() => {
    if (
      !isPaused &&
      !isProcessing &&
      !session.isComplete &&
      session.conversation.length > 0 &&
      !studentQuestionMode
    ) {
      const lastMessage = session.conversation[session.conversation.length - 1];
      
      // Auto-continue after doctor questions to generate patient response (only in auto mode)
      if (lastMessage.role === "doctor" && conversationMode === "auto" && !conversationPaused) {
        // Calculate delay based on doctor question length
        const textLength = lastMessage.content.length;
        const estimatedSpeechDuration = Math.max(textLength * 50, 2000); // 50ms per character, minimum 2 seconds
        const speechDelay = estimatedSpeechDuration + 2000; // Add 2 seconds buffer for speech completion

        console.log(
          `Doctor question length: ${textLength} chars, estimated speech duration: ${estimatedSpeechDuration}ms, delay: ${speechDelay}ms`
        );
        
        const autoContinueTimer = setTimeout(() => {
          if (!isPaused && !isProcessing && !session.isComplete && !conversationPaused) {
            console.log(
              "Auto-continuing after doctor question to generate patient response"
            );
            continueConversation();
          } else if (conversationPaused) {
            console.log("BLOCKED: Auto-continue skipped - conversation paused for report generation");
          }
        }, speechDelay);

        return () => clearTimeout(autoContinueTimer);
      }
      
      // Note: Patient responses now handle their own next doctor question generation
      // No auto-continue needed after patient responses
    }
  }, [isPaused, isProcessing, session.isComplete, session.conversation.length, studentQuestionMode, conversationMode, conversationPaused]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (streamingTimeoutRef.current) {
        clearTimeout(streamingTimeoutRef.current);
      }
      if (autoContinueTimeoutRef.current) {
        clearTimeout(autoContinueTimeoutRef.current);
      }
    };
  }, []);

  // Auto-scroll to latest thought when new thoughts are added
  useEffect(() => {
    if (
      thoughtsScrollRef.current &&
      (doctorThoughts.length > 0 || currentThought)
    ) {
      const scrollContainer = thoughtsScrollRef.current;
      // Smooth scroll to bottom with a small delay to ensure content is rendered
      setTimeout(() => {
        scrollContainer.scrollTo({
          top: scrollContainer.scrollHeight,
          behavior: "smooth",
        });
      }, 100);
    }
  }, [doctorThoughts.length, currentThought]);

  // Update duration in real-time (stops when diagnosis is ready)
  useEffect(() => {
    // Don't update timer if diagnosis is ready
    if (isDiagnosisReady) {
      return;
    }

    const interval = setInterval(() => {
      const progress = calculateCaseProgress();
      setCurrentDuration(progress.duration);
    }, 1000); // Update every second

    return () => clearInterval(interval);
  }, [
    sessionStartTime,
    session.conversation.length,
    differentialDiagnosis?.length || 0,
    isDiagnosisReady,
  ]);

  const toggleSection = (section: keyof typeof collapsedSections) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const setActiveTabForSection = (
    section: keyof typeof activeTabs,
    tab: string
  ) => {
    setActiveTabs((prev) => ({
      ...prev,
      [section]: tab,
    }));
  };

  // Get medical case data
  const medicalCase =
    propMedicalCase || sampleCases.find((c) => c.id === session.caseId);

  if (!medicalCase) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Case Not Found
          </h1>
          <p className="text-gray-600 mb-6">
            The requested learning case could not be found.
          </p>
        </div>
      </div>
    );
  }

  // Show loading state until hydration is complete
  if (!isHydrated) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mainContentRef}
      className={`${isFullHeight ? 'h-screen' : 'h-full'} w-full overflow-hidden flex flex-col transition-colors duration-300 ${
      isDarkMode 
          ? "bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900"
          : "bg-gradient-to-br from-gray-50 via-white to-gray-100"
      }`}
      role="main"
      aria-label="Enhanced Learning Interface"
    >
      {/* Header */}
      <div
        className={`border-b px-8 py-4 flex justify-between items-center transition-colors duration-300 ${
        isDarkMode 
            ? "bg-slate-800 border-slate-700"
            : "bg-white border-gray-200"
        }`}
      >
        {/* Left Section - Title */}
        <div className="flex items-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Medical Training Simulator
          </h1>
        </div>
        
        {/* Center Section - Case Information */}
        <div className="flex items-center gap-4">
          <span className="px-3 py-1 bg-emerald-600 dark:bg-emerald-700 text-white dark:text-gray-100 rounded-full font-semibold text-sm">
            {medicalCase.title || `Case #${medicalCase.id}`}
          </span>
          <span
            className={`px-3 py-1 rounded-full text-sm ${
            isDarkMode 
                ? "bg-slate-700 text-gray-300"
                : "bg-gray-200 text-gray-700"
            }`}
          >
            {medicalCase.difficulty || "Intermediate"}
          </span>
        </div>
        
        {/* Right Section - Controls */}
        <div className="flex items-center gap-4 ml-8">
          {/* Enhanced Controls */}
          <div className="flex items-center gap-3">
            {/* Diagnosis Ready Badge */}
            {conversationStatus === "diagnosis-ready" && (
                  <button
                    onClick={() => setShowDiagnosisModal(true)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-all bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckCircle size={14} />
                    Diagnosis Ready!
                  </button>
            )}
            
            {/* Student Question Toggle */}
            <button
              onClick={handleStudentModeToggle}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                studentQuestionMode
                  ? "bg-purple-600 hover:bg-purple-700 text-white"
                  : "bg-gray-600 hover:bg-gray-700 text-white"
              }`}
            >
              <GraduationCap size={14} />
              Student Mode
            </button>

            {/* Patient Information Button */}
            <button
              onClick={() => setShowPatientInfoModal(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-all bg-purple-600 hover:bg-purple-700 text-white"
            >
              <User size={14} />
              Patient Info
            </button>


            
            {/* Debug Mode Toggle */}
            <button
              onClick={handleDebugModeToggle}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                debugMode
                  ? "bg-orange-600 hover:bg-orange-700 text-white"
                  : "bg-gray-600 hover:bg-gray-700 text-white"
              }`}
            >
              <Settings size={14} />
              Debug Mode
            </button>

            {/* Reports Button */}
            {getAllReports().length > 0 && (
              <button
                onClick={() => {
                  setShowGeneratedReports(true);
                  setIsViewingIndividualReport(false); // Show all reports first
                  setCurrentReportIndex(-1); // Reset to show list
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium bg-green-600 hover:bg-green-700 text-white transition-colors cursor-pointer"
              >
                <FlaskConical size={14} />
                Reports ({getAllReports().length})
              </button>
            )}

            {/* SOAP Note Button */}
            {soapNote && (
              <button
                onClick={() => {
                  setViewingDocumentType('soap');
                  setShowSOAPModal(true);
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white transition-colors cursor-pointer"
              >
                <ClipboardList size={14} />
                SOAP Note
              </button>
            )}

            {/* Prescription Button */}
            {prescription && (
              <button
                onClick={() => {
                  setViewingDocumentType('prescription');
                  setShowPrescriptionModal(true);
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium bg-pink-600 hover:bg-pink-700 text-white transition-colors cursor-pointer"
              >
                <Pill size={14} />
                Prescription
              </button>
            )}

            {/* AI Supervisor Status */}
            {isEvaluating && (
              <div className="flex items-center gap-2 text-sm text-blue-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                Evaluating...
              </div>
            )}

            
            {/* Speaking Indicator */}
            {(isSpeaking.doctor || isSpeaking.patient) && (
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                <span>
                  {currentSpeaker === "doctor"
                    ? "Doctor Speaking"
                    : "Patient Speaking"}
                </span>
              </div>
            )}
   
          </div>
          {/* Professional Timer - Top Right */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-md border transition-colors duration-300 ${
            isDarkMode 
              ? "bg-slate-900 border-slate-600 text-slate-200"
              : "bg-white border-gray-300 text-gray-800 shadow-sm"
          }`}>
            <Clock size={14} className="text-gray-500 dark:text-slate-400" />
            <span className="font-mono text-sm font-medium tracking-wider">
              {currentDuration}
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.location.href = "/dashboard"}
              className={`${
                isDarkMode 
                  ? "text-gray-300 border-gray-600 hover:bg-slate-700"
                  : "text-gray-600 border-gray-300 hover:bg-gray-100"
              }`}
            >
              <ArrowLeft size={16} className="mr-2" />
              Back
            </Button>
            
            {/* Consultation Page Button - shows when consultation is complete */}
            {finalReports.length > 0 && !showConsultationCompleteModal && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  console.log("📋 [CONSULTATION] Opening consultation complete modal");
                  setShowConsultationCompleteModal(true);
                }}
                className={`${
                  isDarkMode 
                    ? "text-emerald-300 border-emerald-600 hover:bg-emerald-900/20"
                    : "text-emerald-600 border-emerald-300 hover:bg-emerald-50"
                }`}
              >
                <CheckCircle size={16} className="mr-2" />
                Consultation Page
              </Button>
            )}
            
            {onEndCase && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  // Report states are managed by shadow mode store
                  onEndCase();
                }}
                className={`${
                  isDarkMode 
                    ? "text-red-300 border-red-600 hover:bg-red-900/20"
                    : "text-red-600 border-red-300 hover:bg-red-50"
                }`}
              >
                <X size={16} className="mr-2" />
                End Case
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content - 3 Column Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Column - Video Call & Conversation */}
        <div
          className={`flex-1 flex flex-col border-r transition-colors duration-300 ${
          isDarkMode 
              ? "bg-slate-800 border-slate-700"
              : "bg-white border-gray-200"
          }`}
        >
          {/* Video Call Section */}
          <div
            className={`p-6 border-b transition-colors duration-300 ${
            isDarkMode 
                ? "bg-slate-900 border-slate-700"
                : "bg-gray-100 border-gray-200"
            }`}
            style={{ minHeight: '200px' }}
          >
            <div className="h-full grid grid-cols-2 gap-4">
              {/* Doctor Video */}
              <div
                className={`relative rounded-xl overflow-hidden border-2 flex items-center justify-center transition-all duration-300 ${
                  isDarkMode ? "bg-slate-800" : "bg-gray-200"
              } ${
                isSpeaking.doctor 
                    ? "border-blue-400 shadow-lg shadow-blue-400/50"
                    : isDarkMode
                    ? "border-slate-600"
                    : "border-gray-300"
                }`}
              >
                <div className="absolute top-4 left-4 px-3 py-1 bg-black bg-opacity-70 text-gray-100 text-sm rounded-full font-semibold flex items-center gap-2 z-10">
                  AI Doctor
                  {isSpeaking.doctor && (
                    <div className="flex gap-1">
                      <div className="w-1 h-1 bg-blue-400 rounded-full animate-pulse"></div>
                      <div
                        className="w-1 h-1 bg-blue-400 rounded-full animate-pulse"
                        style={{ animationDelay: "0.2s" }}
                      ></div>
                      <div
                        className="w-1 h-1 bg-blue-400 rounded-full animate-pulse"
                        style={{ animationDelay: "0.4s" }}
                      ></div>
                    </div>
                  )}
                </div>
                <div className="relative z-0">
                  <div
                    className={`w-24 h-24 rounded-full border-4 flex items-center justify-center transition-all duration-300 ${
                    isSpeaking.doctor 
                        ? "bg-blue-600 border-blue-300 shadow-lg shadow-blue-400/50"
                        : "bg-slate-700 border-white"
                    }`}
                  >
                    <div
                      className={`text-4xl transition-all duration-300 ${
                        isSpeaking.doctor ? "animate-pulse" : ""
                      }`}
                    >
                      👨‍⚕️
                  </div>
                  </div>
                  <div
                    className={`absolute bottom-2 right-2 w-4 h-4 rounded-full border-2 border-white transition-all duration-300 ${
                      isSpeaking.doctor
                        ? "bg-blue-400 animate-pulse"
                        : "bg-green-500"
                    }`}
                  ></div>
                </div>
              </div>

              {/* Patient Video */}
              <div
                className={`relative rounded-xl overflow-hidden border-2 flex items-center justify-center transition-all duration-300 ${
                  isDarkMode ? "bg-slate-800" : "bg-gray-200"
              } ${
                isSpeaking.patient 
                    ? "border-green-400 shadow-lg shadow-green-400/50"
                    : isDarkMode
                    ? "border-slate-600"
                    : "border-gray-300"
                }`}
              >
                <div className="absolute top-4 left-4 px-3 py-1 bg-black bg-opacity-70 text-gray-100 text-sm rounded-full font-semibold flex items-center gap-2 z-10">
                  AI Patient
                  {isSpeaking.patient && (
                    <div className="flex gap-1">
                      <div className="w-1 h-1 bg-green-400 rounded-full animate-pulse"></div>
                      <div
                        className="w-1 h-1 bg-green-400 rounded-full animate-pulse"
                        style={{ animationDelay: "0.2s" }}
                      ></div>
                      <div
                        className="w-1 h-1 bg-green-400 rounded-full animate-pulse"
                        style={{ animationDelay: "0.4s" }}
                      ></div>
                    </div>
                  )}
                </div>
                <div className="relative z-0">
                  <div
                    className={`w-24 h-24 rounded-full border-4 flex items-center justify-center transition-all duration-300 ${
                    isSpeaking.patient 
                        ? "bg-green-600 border-green-300 shadow-lg shadow-green-400/50"
                        : "bg-slate-700 border-white"
                    }`}
                  >
                    <div
                      className={`text-4xl transition-all duration-300 ${
                        isSpeaking.patient ? "animate-pulse" : ""
                      }`}
                    >
                      🧑
                  </div>
                  </div>
                  <div
                    className={`absolute bottom-2 right-2 w-4 h-4 rounded-full border-2 border-white transition-all duration-300 ${
                      isSpeaking.patient
                        ? "bg-green-400 animate-pulse"
                        : "bg-green-500"
                    }`}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          {/* Conversation Transcript */}
        <div className="flex-1 flex flex-col transition-colors duration-300 bg-white dark:bg-slate-800">
            {/* Session Phase Indicator Banner */}
            {sessionPhase === 'follow-up' && activeSessionView === 'current' && (
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 border-l-4 border-emerald-500 dark:border-emerald-600 px-6 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 bg-emerald-500 dark:bg-emerald-600 rounded-full">
                    <RefreshCw className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-emerald-900 dark:text-emerald-100 flex items-center gap-2">
                      Follow-Up Consultation
                      <Badge className="bg-emerald-600 dark:bg-emerald-700 text-white text-xs">
                        Session 2
                      </Badge>
                    </h3>
                    <p className="text-sm text-emerald-700 dark:text-emerald-300">
                      Patient has returned with test results from initial visit. All previous reports are available for review.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActiveSessionView('initial');
                    }}
                    className="text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-800"
                  >
                    <FileText className="w-4 h-4 mr-1" />
                    View Initial Session
                  </Button>
                </div>
              </div>
            )}

            {/* Initial Session View Banner */}
            {sessionPhase === 'follow-up' && activeSessionView === 'initial' && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-l-4 border-blue-500 dark:border-blue-600 px-6 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 bg-blue-500 dark:bg-blue-600 rounded-full">
                    <ClipboardList className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-blue-900 dark:text-blue-100 flex items-center gap-2">
                      Initial Consultation (Review Mode)
                      <Badge className="bg-blue-600 dark:bg-blue-700 text-white text-xs">
                        Session 1
                      </Badge>
                    </h3>
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      Reviewing the conversation and diagnosis from the first visit
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActiveSessionView('current');
                    }}
                    className="text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-600 hover:bg-blue-100 dark:hover:bg-blue-800"
                  >
                    <ChevronRight className="w-4 h-4 mr-1" />
                    Go to Current Session
                  </Button>
                </div>
              </div>
            )}
            
            <div className="px-6 py-3 border-b flex justify-between items-center transition-colors duration-300 border-gray-200 dark:border-slate-700">
              <h2 className="text-lg font-bold flex items-center gap-2 text-gray-900 dark:text-gray-100">
                <MessageCircle size={20} />
                {sessionPhase === 'follow-up' ? 'Follow-Up Conversation' : 'Live Conversation'}
                {sessionPhase === 'initial' && (
                  <Badge variant="secondary" className="text-xs">
                    Initial Consultation
                  </Badge>
                )}
              </h2>
              {session.conversation.length === 0 ? (
                sessionPhase === 'follow-up' && activeSessionView === 'initial' ? (
                  <Button
                    onClick={startInitialPlayback}
                    className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800 text-white dark:text-gray-100 text-sm py-1.5 px-3 h-auto"
                  >
                    <Play size={14} className="mr-1.5" />
                    Replay
                  </Button>
                ) : (
                  <Button
                    onClick={startConversation}
                    disabled={isProcessing}
                    className="bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-800 text-white dark:text-gray-100 text-sm py-1.5 px-3 h-auto"
                  >
                    {isProcessing ? (
                      <>
                        <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1.5"></div>
                        Starting...
                      </>
                    ) : (
                      <>
                        <Play size={14} className="mr-1.5" />
                        Start Simulation
                      </>
                    )}
                  </Button>
                )
              ) : session.isComplete && !isPlaybackMode ? (
                <div className="flex items-center gap-2">
                  {sessionPhase === 'follow-up' && activeSessionView === 'initial' ? (
                    <Button
                      onClick={startInitialPlayback}
                      className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800 text-white dark:text-gray-100 text-sm py-1.5 px-3 h-auto"
                    >
                      <Play size={14} className="mr-1.5" />
                      Replay
                    </Button>
                  ) : (
                    <Button
                      onClick={startPlayback}
                      className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800 text-white dark:text-gray-100 text-sm py-1.5 px-3 h-auto"
                    >
                      <Play size={14} className="mr-1.5" />
                      Replay
                    </Button>
                  )}
                  
                </div>
              ) : isPlaybackMode ? (
                <div className="flex items-center gap-2">
                  <Button
                    onClick={goToPrevious}
                    disabled={currentPlaybackIndex === 0}
                    aria-label="Go to previous conversation"
                    className="bg-gray-600 hover:bg-gray-700 text-white text-sm py-1.5 px-2 h-auto"
                  >
                    <ChevronRight size={14} className="mr-1 rotate-180" />
                    Back
                  </Button>
                  <Button
                    onClick={toggleAutoPlay}
                    className={`text-sm py-1.5 px-2 h-auto ${
                      isAutoPlaying 
                        ? "bg-red-600 hover:bg-red-700 text-white" 
                        : "bg-green-600 hover:bg-green-700 text-white"
                    }`}
                  >
                    {isAutoPlaying ? (
                      <>
                        <Pause size={14} className="mr-1" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play size={14} className="mr-1" />
                        Play
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={goToNext}
                    disabled={currentPlaybackIndex === conversationHistory.length - 1}
                    aria-label="Go to next conversation"
                    className="bg-gray-600 hover:bg-gray-700 text-white text-sm py-1.5 px-2 h-auto"
                  >
                    Next
                    <ChevronRight size={14} className="ml-1" />
                  </Button>
                  <Button
                    onClick={stopPlayback}
                    className="bg-gray-500 hover:bg-gray-600 text-white text-sm py-1.5 px-2 h-auto"
                  >
                    <X size={14} className="mr-1" />
                    Exit
                  </Button>
                  <div className="text-xs text-gray-500">
                    {currentPlaybackIndex + 1} / {conversationHistory.length}
                  </div>
                </div>
              ) : !session.isComplete ? (
                <div className="flex items-center gap-2">
                  {/* Status Indicators */}
                  {conversationStatus === "doctor-thinking" && (
                    <Badge className="bg-blue-600 dark:bg-blue-700 text-white dark:text-gray-100">
                      Doctor Thinking...
                    </Badge>
                  )}
                  {conversationStatus === "patient-responding" && (
                    <Badge className="bg-green-600 dark:bg-green-700 text-white dark:text-gray-100">
                      Patient Responding...
                    </Badge>
                  )}
                  {conversationStatus === "paused" && (
                    <Badge className="bg-amber-600 dark:bg-amber-700 text-white dark:text-gray-100">
                      Paused
                    </Badge>
                  )}
                  
                  {isProcessing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-emerald-400 mr-2"></div>
                      <span className="text-emerald-400">Processing...</span>
                    </>
                  ) : conversationMode === "manual" ? (
                    <div className="flex items-center gap-2">
                      {/* Back Button */}
                      <button
                        onClick={handleBackState}
                        disabled={currentStateIndex <= 0 || isProcessing}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-all bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white"
                        title={`Back to previous state (${currentStateIndex} of ${conversationStates.length})`}
                      >
                        <ChevronLeft className="w-3 h-3" />
                        Back
                      </button>
                      
                      {/* Continue Button */}
                      <button
                        onClick={handleContinueConversation}
                        disabled={isProcessing}
                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white text-sm py-1.5 px-3 rounded-md transition-colors flex items-center gap-1.5"
                      >
                        {isProcessing ? (
                          <>
                            <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
                            Processing...
                        </>
                      ) : (
                            <>
                              <PlayCircle className="w-3 h-3" />
                              Continue
                            </>
                          )}
                      </button>
                      
                      {/* Next Button */}
                      <button
                        onClick={handleNextState}
                        disabled={currentStateIndex >= conversationStates.length - 1 || isProcessing}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-all bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white"
                        title={`Next state (${currentStateIndex + 2} of ${conversationStates.length})`}
                      >
                        Next
                        <ChevronRight className="w-3 h-3" />
                      </button>
                      
                      {/* State indicator */}
                      {conversationStates.length > 0 && (
                        <div className="text-xs text-gray-400 ml-1">
                          {currentStateIndex + 1} / {conversationStates.length}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Badge className="bg-emerald-600 text-white">
                        Auto-Continuing
                      </Badge>
                    </div>
                  )}
                </div>
              ) : (
                <Badge className="bg-green-600 text-white">Complete</Badge>
              )}
            </div>
            <div 
              ref={scrollAreaRef}
              className="h-[calc(70vh-120px)] overflow-y-auto px-6 py-4 pb-8 space-y-3 scroll-smooth conversation-scroll"
            >
              {(() => {
                const initialData = getInitialSessionData();
                const showingInitial = sessionPhase === 'follow-up' && activeSessionView === 'initial' && initialData;
                const convList = isPlaybackMode 
                  ? conversationHistory.slice(0, currentPlaybackIndex + 1)
                  : (showingInitial ? initialData!.conversation : messages);
                if (convList.length === 0) {
                <div className="text-center text-gray-400 py-8">
                  <MessageCircle
                    size={48}
                    className="mx-auto mb-4 opacity-50"
                  />
                  <p>Click "Start Simulation" to begin the conversation</p>
                </div>
                } else {
                return (<>
                  {convList.map((msg: any, idx: number) => {
                    // Normalize message to display format
                    let displayMsg: any;
                    const raw = msg as any;
                    if (isPlaybackMode) {
                      displayMsg = {
                        speaker: raw.role === "doctor" ? "doctor" : raw.role === "patient" ? "patient" : "student",
                        text: raw.content,
                        time: new Date(raw.timestamp).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false }),
                        id: raw.id,
                        timing: raw.timing
                      };
                    } else {
                      // If already in display shape, keep as is; otherwise map from ChatMessage
                      if (raw && typeof raw === 'object' && 'speaker' in raw && 'text' in raw) {
                        displayMsg = raw;
                      } else {
                        displayMsg = {
                          speaker: raw.role === "doctor" ? "doctor" : raw.role === "patient" ? "patient" : "student",
                          text: raw.content,
                          time: new Date(raw.timestamp).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false }),
                          id: raw.id,
                          timing: raw.timing
                        };
                      }
                    }
                    
                    // Check if there's an intervention for this message
                    const intervention = supervisorInterventions.find(
                      (int) => int.question === (displayMsg as any).text && int.role === ((displayMsg as any).speaker === "student" ? "student" : (displayMsg as any).speaker)
                    );

                    return (
                      <div key={idx} className="space-y-2">
                        <div
                          className={`flex gap-3 ${
                            (displayMsg as any).speaker === "patient"
                              ? "justify-end"
                              : "justify-start"
                          }`}
                        >
                          <div
                            className={`max-w-[75%] ${
                              (displayMsg as any).speaker === "patient" ? "order-2" : ""
                            }`}
                          >
                            <div
                              className={`rounded-lg px-4 py-2 transition-all duration-300 ${
                                (displayMsg as any).speaker === "doctor"
                                  ? "bg-blue-600 dark:bg-blue-700 text-white dark:text-gray-100"
                                  : (displayMsg as any).speaker === "student"
                                  ? "bg-purple-600 dark:bg-purple-700 text-white dark:text-gray-100"
                                  : "bg-green-600 dark:bg-green-700 text-white dark:text-gray-100"
                              } ${
                                ((displayMsg as any).speaker === "doctor" && isSpeaking.doctor) ||
                                ((displayMsg as any).speaker === "patient" && isSpeaking.patient)
                                  ? "ring-2 ring-opacity-50 animate-pulse"
                                  : ""
                              }`}
                            >
                        <div className="font-semibold text-xs mb-1 opacity-90 flex items-center gap-2">
                                {(displayMsg as any).speaker === "doctor"
                                  ? "AI Doctor"
                                  : (displayMsg as any).speaker === "student"
                                  ? "Student"
                                  : "AI Patient"}
                                {(((displayMsg as any).speaker === "doctor" && isSpeaking.doctor) ||
                                  ((displayMsg as any).speaker === "patient" &&
                                    isSpeaking.patient)) && (
                            <div className="flex gap-1">
                              <div className="w-1 h-1 bg-white rounded-full animate-pulse"></div>
                                    <div
                                      className="w-1 h-1 bg-white rounded-full animate-pulse"
                                      style={{ animationDelay: "0.2s" }}
                                    ></div>
                                    <div
                                      className="w-1 h-1 bg-white rounded-full animate-pulse"
                                      style={{ animationDelay: "0.4s" }}
                                    ></div>
                            </div>
                          )}
                        </div>
                          <p className="text-sm">{(displayMsg as any).text}</p>
                        </div>
                            
                            {/* Doctor Question Explanation Button */}
                            {(displayMsg as any).speaker === "doctor" && (
                              <div className="mt-2 px-2">
                                <button
                                  onClick={() => fetchQuestionExplanation((displayMsg as any).id, (displayMsg as any).text)}
                                  disabled={loadingExplanations.has((displayMsg as any).id)}
                                  className={`
                                    text-xs font-medium px-3 py-1.5 rounded-full transition-all duration-200 
                                    flex items-center gap-1.5 shadow-sm border
                                    ${loadingExplanations.has((displayMsg as any).id) 
                                      ? 'bg-gray-100 text-gray-500 border-gray-200 cursor-not-allowed' 
                                      : questionExplanations.has((displayMsg as any).id)
                                      ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                                      : 'bg-gray-50 dark:bg-slate-700 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:border-blue-300 dark:hover:border-blue-500 hover:shadow-md'
                                    }
                                  `}
                                >
                                  {loadingExplanations.has((displayMsg as any).id) ? (
                                    <>
                                      <div className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                                      <span>Loading explanation...</span>
                                    </>
                                  ) : questionExplanations.has((displayMsg as any).id) ? (
                                    <>
                                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                      </svg>
                                      <span>Explanation loaded</span>
                                    </>
                                  ) : (
                                    <>
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                      </svg>
                                      <span>Why did doctor ask this?</span>
                                    </>
                                  )}
                                </button>
                                
                                {/* Show explanation if available */}
                                {questionExplanations.has((displayMsg as any).id) && (
                                  <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-xs text-blue-700 dark:text-blue-300">
                                    <strong>Why this question:</strong> {questionExplanations.get((displayMsg as any).id)}
                      </div>
                                )}
                    </div>
                            )}
                            
                            <span className="text-xs text-gray-500 mt-1 block px-2">
                              {(displayMsg as any).time}
                            </span>
                            
                            {/* Debug Mode Timing Information */}
                            {debugMode && (displayMsg as any).timing && (
                              <div className="mt-2 px-2 space-y-1">
                                <div className="text-xs font-mono text-gray-400 dark:text-gray-500">
                                  POST /api/learning/{(displayMsg as any).speaker === "doctor" ? "doctor-question" : "patient-response"} 200 in {(displayMsg as any).timing.apiTime}ms
                      </div>
                                <div className="text-xs font-mono text-gray-400 dark:text-gray-500">
                                  Speech Time: {(displayMsg as any).timing.speechTime}ms
                    </div>
                              </div>
                            )}
                      </div>
                    </div>
                        
                        {/* AI Supervisor Intervention */}
                        {intervention && (
                          <div className="ml-4 p-3 bg-red-50 dark:bg-red-900/20 border-l-4 border-red-400 rounded-r-lg">
                            <div className="flex items-center space-x-2 mb-2">
                              <Shield className="w-4 h-4 text-red-500" />
                              <span className="font-medium text-sm text-red-700 dark:text-red-300">
                                AI Supervisor Intervention
                              </span>
                              <span className="text-xs text-red-600 dark:text-red-400">
                                {new Date(intervention.timestamp).toLocaleTimeString()}
                              </span>
                            </div>
                            <p className="text-sm text-red-800 dark:text-red-200 mb-2">
                              <strong>Issue:</strong> {intervention.reason}
                            </p>
                            <p className="text-sm text-red-700 dark:text-red-300">
                              <strong>Recommendation:</strong> {intervention.content}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  
                  {/* Streaming message */}
                  {streamingMessage && (
                    <div
                      className={`flex gap-3 ${
                        streamingMessage.role === "patient"
                          ? "justify-end"
                          : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[75%] ${
                          streamingMessage.role === "patient" ? "order-2" : ""
                        }`}
                      >
                        <div
                          className={`rounded-lg px-4 py-2 transition-all duration-300 ${
                            streamingMessage.role === "doctor"
                              ? "bg-blue-600 dark:bg-blue-700 text-white dark:text-gray-100"
                              : "bg-green-600 dark:bg-green-700 text-white dark:text-gray-100"
                          } ${
                            !streamingMessage.isComplete
                              ? "ring-2 ring-opacity-50 animate-pulse"
                              : ""
                          }`}
                        >
                          <div className="font-semibold text-xs mb-1 opacity-90 flex items-center gap-2">
                            {streamingMessage.role === "doctor"
                              ? "AI Doctor"
                              : "AI Patient"}
                            {!streamingMessage.isComplete && (
                              <div className="flex gap-1">
                                <div className="w-1 h-1 bg-white rounded-full animate-pulse"></div>
                                <div
                                  className="w-1 h-1 bg-white rounded-full animate-pulse"
                                  style={{ animationDelay: "0.2s" }}
                                ></div>
                                <div
                                  className="w-1 h-1 bg-white rounded-full animate-pulse"
                                  style={{ animationDelay: "0.4s" }}
                                ></div>
                              </div>
                            )}
                          </div>
                          <p className="text-sm">
                            {streamingMessage.content}
                            {!streamingMessage.isComplete && (
                              <span className="animate-pulse ml-1">|</span>
                            )}
                          </p>
                        </div>
                        <span className="text-xs text-gray-500 mt-1 block px-2">
                          {new Date().toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: false,
                          })}
                        </span>
                      </div>
                    </div>
                  )}
                </>);
                }
              })()}
            </div>
            
          </div>
        </div>

        {/* Middle Column - Doctor's Thoughts & Student Input */}
          <div className="w-[30%] lg:w-[30%] md:w-[35%] sm:w-[40%] flex flex-col transition-colors duration-300 bg-gray-50 dark:bg-slate-850">
          {/* Doctor's Thought Process */}
          <div
            className={`h-[300px] border-r flex flex-col transition-colors duration-300 ${
              isDarkMode
                ? "bg-slate-800 border-slate-700"
                : "bg-white border-gray-200"
            }`}
          >
            <div
              className={`px-4 py-3 border-b transition-colors duration-300 ${
                isDarkMode ? "border-slate-700" : "border-gray-200"
              }`}
            >
              <h2
                  className={`text-lg font-bold flex items-center gap-2 ${
                  isDarkMode ? "text-gray-100" : "text-gray-900"
                }`}
              >
                <Brain size={20} className="text-purple-400" />
                Doctor's Thought Process
              </h2>
            </div>
            <div 
              ref={thoughtsScrollRef}
              className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scroll-smooth doctor-thoughts-scroll"
            >
              {(isPlaybackMode ? 
                // During replay, show thoughts that were generated up to the current conversation point
                (() => {
                  // Get all thoughts that were generated up to the current conversation point
                  const allThoughts = [];
                  for (let i = 1; i <= currentPlaybackIndex + 1; i++) {
                    const thoughtsForPoint = historicalThoughts.get(i.toString()) || [];
                    allThoughts.push(...thoughtsForPoint);
                  }
                  
                  // If no historical thoughts, show all current thoughts as fallback
                  if (allThoughts.length === 0) {
                    const initialData = getInitialSessionData();
                    return (sessionPhase === 'follow-up' && activeSessionView === 'initial' && initialData)
                      ? (initialData.doctorThoughts || [])
                      : doctorThoughts;
                  }
                  
                  return allThoughts;
                })() : 
                // Normal mode - show all thoughts (or initial if viewing initial)
                (() => {
                  const initialData = getInitialSessionData();
                  return (sessionPhase === 'follow-up' && activeSessionView === 'initial' && initialData)
                    ? (initialData.doctorThoughts || [])
                    : doctorThoughts;
                })()
              ).map((thought: any, idx: number) => (
                <div
                  key={idx}
                  className={`border-l-4 border-purple-500 p-4 rounded-r-lg transition-colors duration-300 ${
                  isDarkMode 
                      ? "bg-purple-900 bg-opacity-30"
                      : "bg-purple-50 border-purple-300"
                  } ${(thought as any).loading ? 'animate-pulse' : ''}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-purple-400 font-semibold">
                      {thought.time}
                    </span>
                    {(thought as any).loading && (
                      <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-purple-400"></div>
                    )}
                  </div>
                  <p
                    className={`text-sm ${
                      isDarkMode ? "text-gray-200" : "text-gray-700"
                    }`}
                  >
                    {thought.thought}
                  </p>
                  {debugMode && (
                    <div className="mt-2 space-y-1">
                      <div className="text-xs font-mono text-gray-400 dark:text-gray-500">
                        POST /api/learning/doctor-thought 200 in {(thought as any).apiTime || 0}ms
                      </div>
                    </div>
                  )}
                </div>
              ))}

            </div>
          </div>

          {/* AI Supervisor Panel */}
          <div
            className={`flex-1 border-r flex flex-col transition-colors duration-300 ${
                  isDarkMode 
                ? "bg-slate-800 border-slate-700"
                : "bg-white border-gray-200"
            }`}
          >
            <div
              className={`px-4 py-3 border-b transition-colors duration-300 ${
                isDarkMode ? "border-slate-700" : "border-gray-200"
              }`}
            >
              <h2
                  className={`text-lg font-bold flex items-center gap-2 ${
                  isDarkMode ? "text-gray-100" : "text-gray-900"
                }`}
              >
                <Shield size={20} className="text-green-400" />
                AI Supervisor
                <span
                  className={`px-2 py-1 text-xs rounded-full ${
                    aiSupervisorEnabled
                      ? "bg-green-100 text-green-800"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  {aiSupervisorEnabled ? "Active" : "Inactive"}
                </span>
              </h2>
            </div>
            <div
              className="flex-1 overflow-y-auto px-4 py-3 space-y-3"
            >
                  <div className="flex justify-between items-center mb-2">
                <span className={`text-sm ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>
                  Interventions: {supervisorInterventions.length}
                </span>
              <button
                  onClick={() => setAiSupervisorEnabled(!aiSupervisorEnabled)}
                  className={`px-2 py-1 text-xs rounded ${
                    aiSupervisorEnabled
                      ? "bg-green-100 text-green-800 hover:bg-green-200"
                      : "bg-gray-100 text-gray-800 hover:bg-gray-200"
                  }`}
                >
                  {aiSupervisorEnabled ? "Disable" : "Enable"}
              </button>
                        </div>
              
              {studentQuestionMode && (
                <div className="mb-2 p-2 bg-purple-50 dark:bg-purple-900/20 rounded text-xs">
                  <div className="flex items-center gap-1 mb-1">
                    <GraduationCap className="w-3 h-3 text-purple-500" />
                    <span className="font-medium text-purple-700 dark:text-purple-300">
                      Student Mode Active
                    </span>
                  </div>
                  <p className="text-purple-600 dark:text-purple-400 mb-2">
                    Students can ask questions directly to the patient
                  </p>
                  
                  {/* Student Question Input */}
                  <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                        value={studentQuestionInput}
                        onChange={(e) => setStudentQuestionInput(e.target.value)}
                        placeholder="Ask the patient a question..."
                        className="flex-1 px-2 py-1 text-xs border border-purple-200 dark:border-purple-700 rounded bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && !isProcessing) {
                            handleStudentQuestion();
                          }
                        }}
                        disabled={isProcessing}
              />
              <button
                        onClick={handleStudentQuestion}
                        disabled={!studentQuestionInput.trim() || isProcessing}
                        className="px-2 py-1 text-xs bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded transition-colors"
              >
                {isProcessing ? (
                          <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                          <Send className="w-3 h-3" />
                )}
              </button>
            </div>
                  </div>
                </div>
              )}
              
              {!studentQuestionMode && !session.isComplete && !isDiagnosisReady && (
                <div className="mb-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-xs">
                  <div className="flex items-center gap-1 mb-1">
                    <Stethoscope className="w-3 h-3 text-blue-500" />
                    <span className="font-medium text-blue-700 dark:text-blue-300">
                      AI Doctor Active
                    </span>
                  </div>
                  <p className="text-blue-600 dark:text-blue-400">
                    AI doctor will continue the conversation automatically
                  </p>
                </div>
              )}

              
              {supervisorInterventions.length > 0 && (
                <div className="space-y-2">
                  {supervisorInterventions.slice(-3).map((intervention, index) => (
                    <div
                      key={intervention.id}
                      className={`p-2 rounded text-xs ${
                isDarkMode 
                          ? "bg-red-900/20 border border-red-800"
                          : "bg-red-50 border border-red-200"
                      }`}
                    >
                      <div className="flex items-center gap-1 mb-1">
                        <AlertTriangle className="w-3 h-3 text-red-500" />
                        <span className="font-medium text-red-700 dark:text-red-300">
                          {intervention.role}
                        </span>
                      </div>
                      <p className="text-red-600 dark:text-red-400 break-words">
                        {intervention.reason}
                  </p>
                </div>
                  ))}
              </div>
            )}
              
              {supervisorInterventions.length === 0 && (
                <p className={`text-sm text-center ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                  No interventions yet
                </p>
            )}
          </div>
          </div>

        </div>

        {/* Right Column - Differential Diagnosis */}
        <div
          className="w-[40%] lg:w-[40%] md:w-[35%] sm:w-[60%] flex flex-col transition-colors duration-300 bg-white dark:bg-slate-800"
          style={{ maxWidth: '500px' }}
        >
          <div className="px-6 py-4 border-b transition-colors duration-300 border-gray-200 dark:border-slate-700">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Differential Diagnosis
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 scroll-smooth">
            {/* Differential Diagnosis */}
            <div
              className={`border rounded-lg p-4 transition-colors duration-300 ${
              isDarkMode 
                  ? "bg-slate-700 border-slate-600"
                  : "bg-gray-50 border-gray-200"
              }`}
            >
              <h3
                className={`font-semibold text-sm mb-3 flex items-center justify-between ${
                  isDarkMode ? "text-white" : "text-gray-900"
                }`}
              >
                <span>Differential Diagnosis</span>
                {debugMode && (() => {
                  if (isPlaybackMode) {
                    const currentConversation = conversationHistory.slice(0, currentPlaybackIndex + 1);
                    const diagnosisUpToNow = session.differentialDiagnosis?.filter(diagnosis => {
                      const diagnosisTime = new Date(diagnosis.timestamp || diagnosis.createdAt || new Date());
                      const lastMessageTime = currentConversation.length > 0 ? 
                        new Date(currentConversation[currentConversation.length - 1].timestamp) : 
                        new Date();
                      return diagnosisTime <= lastMessageTime;
                    }) || [];
                    return diagnosisUpToNow.length > 0;
                  } else {
                    return differentialDiagnosis && differentialDiagnosis.length > 0;
                  }
                })() && (
                  <span className="text-xs font-mono text-gray-400 dark:text-gray-500">
                    {(() => {
                      if (isPlaybackMode) {
                        const currentConversation = conversationHistory.slice(0, currentPlaybackIndex + 1);
                        const diagnosisUpToNow = session.differentialDiagnosis?.filter(diagnosis => {
                          const diagnosisTime = new Date(diagnosis.timestamp || diagnosis.createdAt || new Date());
                          const lastMessageTime = currentConversation.length > 0 ? 
                            new Date(currentConversation[currentConversation.length - 1].timestamp) : 
                            new Date();
                          return diagnosisTime <= lastMessageTime;
                        }) || [];
                        return (diagnosisUpToNow[0] as any)?.apiTime || 0;
                      } else {
                        return (differentialDiagnosis?.[0] as any)?.apiTime || 0;
                      }
                    })()}ms
                  </span>
                )}
              </h3>
              <div className="space-y-3">
                {(isPlaybackMode ? 
                  // During replay, show diagnosis that was generated up to the current conversation point
                  (() => {
                    // Get the latest diagnosis that was generated up to the current conversation point
                    let latestDiagnosis = [];
                    for (let i = 1; i <= currentPlaybackIndex + 1; i++) {
                      const diagnosisForPoint = historicalDiagnosis.get(i.toString()) || [];
                      if (diagnosisForPoint.length > 0) {
                        latestDiagnosis = diagnosisForPoint;
                      }
                    }
                    
                    // If no historical diagnosis, show current diagnosis as fallback
                    if (latestDiagnosis.length === 0) {
                      const initialData = getInitialSessionData();
                      return (sessionPhase === 'follow-up' && activeSessionView === 'initial' && initialData)
                        ? (initialData.differentialDiagnosis || [])
                        : (differentialDiagnosis || []);
                    }
                    
                    return latestDiagnosis;
                  })() :
                  // Normal mode - show current diagnosis (or initial)
                  (() => {
                    const initialData = getInitialSessionData();
                    return (sessionPhase === 'follow-up' && activeSessionView === 'initial' && initialData)
                      ? (initialData.differentialDiagnosis || [])
                      : (differentialDiagnosis || []);
                  })()
                ).length > 0 ? (
                  (isPlaybackMode ? 
                    // During replay, show diagnosis that was generated up to the current conversation point
                    (() => {
                      // Get the latest diagnosis that was generated up to the current conversation point
                      let latestDiagnosis = [];
                      for (let i = 1; i <= currentPlaybackIndex + 1; i++) {
                        const diagnosisForPoint = historicalDiagnosis.get(i.toString()) || [];
                        if (diagnosisForPoint.length > 0) {
                          latestDiagnosis = diagnosisForPoint;
                        }
                      }
                      
                      // If no historical diagnosis, show current diagnosis as fallback
                      if (latestDiagnosis.length === 0) {
                        const initialData = getInitialSessionData();
                        return (sessionPhase === 'follow-up' && activeSessionView === 'initial' && initialData)
                          ? (initialData.differentialDiagnosis || [])
                          : (differentialDiagnosis || []);
                      }
                      
                      return latestDiagnosis;
                    })() :
                    (() => {
                      const initialData = getInitialSessionData();
                      return (sessionPhase === 'follow-up' && activeSessionView === 'initial' && initialData)
                        ? (initialData.differentialDiagnosis || [])
                        : (differentialDiagnosis || []);
                    })()
                  ).map((diagnosis: any, idx: number) => (
                  <div
                    key={idx}
                    className={`border rounded-lg p-3 transition-colors duration-300 ${
                    isDarkMode 
                        ? "bg-slate-600 border-slate-500"
                        : "bg-white border-gray-300"
                    } ${(diagnosis.category as any) === 'loading' ? 'animate-pulse' : ''}`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <h4
                          className={`font-semibold text-xs ${
                            isDarkMode ? "text-white" : "text-gray-900"
                          }`}
                        >
                          {diagnosis.condition}
                        </h4>
                        {(diagnosis.category as any) === 'loading' && (
                          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-emerald-400"></div>
                        )}
                    </div>
                      <span className="text-lg font-bold text-emerald-400">
                        {diagnosis.probability}%
                      </span>
                    </div>
                    <div
                      className={`w-full rounded-full h-1.5 mb-2 ${
                        isDarkMode ? "bg-slate-900" : "bg-gray-200"
                      }`}
                    >
                      <div
                        className="bg-gradient-to-r from-emerald-500 to-emerald-600 h-1.5 rounded-full transition-all"
                        style={{ width: `${diagnosis.probability}%` }}
                      />
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        isDarkMode ? "text-gray-400" : "text-gray-600"
                      }`}
                    >
                      {diagnosis.reason}
                    </p>
                  </div>
                  ))
                ) : (
                  <div className={`text-center py-4 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                    <p className="text-sm">No differential diagnosis available yet</p>
                    <p className="text-xs mt-1">Continue the conversation to generate diagnosis</p>
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Screen Reader Announcements */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </div>

      {/* Patient Information Modal */}
      {showPatientInfoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Blurred Background */}
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowPatientInfoModal(false)}
          />
          
          {/* Modal Card */}
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700">
            {/* Header */}
            <div className="sticky top-0 bg-gradient-to-r from-purple-500 to-purple-600 text-white p-6 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                    <User className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">Patient Information</h2>
                    <p className="text-purple-100">
                      Complete patient details and clinical data
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPatientInfoModal(false)}
                  className="w-8 h-8 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Demographics */}
              <div className="bg-gray-50 dark:bg-slate-800 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <User className="w-5 h-5 text-purple-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Demographics
            </h3>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Name:</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {medicalCase.patientProfile?.name || "Patient"}
                </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Age:</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {medicalCase.patientProfile?.age || "Unknown"} years
                </span>
              </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Gender:</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {medicalCase.patientProfile?.gender || "Unknown"}
                </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Occupation:</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {medicalCase.patientProfile?.occupation || "Unknown"}
                </span>
              </div>
            </div>
              </div>

              {/* Chief Complaint */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <AlertCircle className="w-5 h-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Chief Complaint
                  </h3>
                </div>
                <p className="text-gray-700 dark:text-gray-300">
                  {nurseReportData?.chiefComplaint || 
                   medicalCase.symptoms?.[0] ||
                   "Patient presents with symptoms requiring evaluation"}
                </p>
              </div>

              {/* Symptoms */}
              {medicalCase.symptoms && medicalCase.symptoms.length > 0 && (
                <div className="bg-orange-50 dark:bg-orange-900/20 rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <AlertTriangle className="w-5 h-5 text-orange-600" />
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Symptoms
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {medicalCase.symptoms.map((symptom: string, index: number) => (
                      <div
                        key={index}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm border bg-white dark:bg-slate-700 border-gray-300 dark:border-slate-600 text-gray-700 dark:text-gray-300"
                      >
                        <span className="text-orange-500 text-xs">•</span>
                        <span>{symptom}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Current Vitals */}
              <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Activity className="w-5 h-5 text-green-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Current Vitals
                  </h3>
            </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  {(() => {
                    const vitals = nurseReportData?.vitalSigns || medicalCase.vitalSigns;
                    return (
                      <>
                        {vitals?.bloodPressure && (
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">BP:</span>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {vitals.bloodPressure}
                            </span>
          </div>
                        )}
                        {vitals?.heartRate && (
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">HR:</span>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {vitals.heartRate} bpm
                            </span>
        </div>
                        )}
                        {vitals?.temperature && (
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Temp:</span>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {vitals.temperature}
                            </span>
      </div>
                        )}
                        {vitals?.respiratoryRate && (
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">RR:</span>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {vitals.respiratoryRate} /min
                            </span>
                          </div>
                        )}
                        {vitals?.oxygenSaturation && (
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">SpO₂:</span>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {vitals.oxygenSaturation}%
                            </span>
                          </div>
                        )}
                        {!vitals && (
                          <div className="col-span-2 text-center py-4">
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                              {isLoadingNurseReport ? "Loading vitals..." : "Vitals not available"}
                            </span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Generated Reports Section */}
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="w-5 h-5 text-purple-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Generated Reports
                  </h3>
                </div>
                <div className="space-y-3">
                  {(() => {
                    // Get reports from shadow mode store
                    const reports = getAllReports();
                    
                    if (reports.length === 0) {
                      return (
                        <div className="text-center py-4">
                          <FileText className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                          <p className="text-sm text-gray-500 dark:text-gray-400">No reports generated yet</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500">Generate your first report to get started</p>
                        </div>
                      );
                    }
                    
                    return reports.map((report: any, index: number) => (
                      <div
                        key={report.id || `${report.type}-${index}`}
                        className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-gray-200 dark:border-slate-600 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-purple-600" />
                            <span className="font-medium text-gray-900 dark:text-white">
                              {report.type} Report
                            </span>
                          </div>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {new Date(report.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-300">
                          <p className="line-clamp-2">
                            <strong>Summary:</strong> {report.summary || report.fullReport?.substring(0, 100) || 'Report generated'}...
                          </p>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Diagnosis Ready Modal */}
      {showDiagnosisModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Blurred Background */}
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowDiagnosisModal(false)}
          />
          
          {/* Modal Card */}
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700">
            {/* Header */}
            <div className="sticky top-0 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white p-6 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">Diagnosis Ready!</h2>
                    <p className="text-emerald-100">
                      Sufficient clinical information gathered
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowDiagnosisModal(false)}
                  className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center hover:bg-white/30 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Patient Summary */}
              <div className="bg-gray-50 dark:bg-slate-800 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <User className="w-5 h-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Patient Summary
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Name
                    </p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {medicalCase?.name || "Patient"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Age
                    </p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {medicalCase?.age ||
                        session.patientProfile?.age ||
                        "Not specified"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Gender
                    </p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {medicalCase?.gender ||
                        session.patientProfile?.gender ||
                        "Not specified"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Occupation
                    </p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {medicalCase?.occupation ||
                        session.patientProfile?.occupation ||
                        "Not specified"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Chief Complaint & Presentation */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Stethoscope className="w-5 h-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Chief Complaint & Presentation
                  </h3>
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Primary Complaint
                    </p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {medicalCase?.chiefComplaint ||
                        medicalCase?.symptoms?.[0] ||
                        "Not specified"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Key Symptoms
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(medicalCase?.symptoms || []).map(
                        (symptom: string, index: number) => (
                          <span
                            key={index}
                            className="px-3 py-1 bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-200 rounded-full text-sm"
                          >
                          {symptom}
                        </span>
                        )
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Key Findings from Conversation */}
              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Brain className="w-5 h-5 text-amber-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Key Clinical Findings
                  </h3>
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                      Conversation Highlights
                    </p>
                    <div className="bg-white dark:bg-slate-800 rounded-lg p-3 max-h-32 overflow-y-auto">
                      <div className="space-y-2">
                        {session.conversation.slice(-3).map((msg, index) => (
                          <div
                            key={index}
                            className={`text-sm ${
                              msg.role === "doctor"
                                ? "text-blue-700 dark:text-blue-300"
                                : "text-green-700 dark:text-green-300"
                            }`}
                          >
                            <span className="font-medium">
                              {msg.role === "doctor" ? "Doctor:" : "Patient:"}
                            </span>{" "}
                            {msg.content}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Differential Diagnosis */}
              <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Target className="w-5 h-5 text-emerald-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Differential Diagnosis
                  </h3>
                </div>
                <div className="space-y-3">
                  {differentialDiagnosis?.map((diagnosis, index) => (
                    <div
                      key={index}
                      className="bg-white dark:bg-slate-800 rounded-lg p-4"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-semibold text-gray-900 dark:text-white">
                          {diagnosis.condition}
                        </h4>
                        <span className="text-lg font-bold text-emerald-600">
                          {diagnosis.probability}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-2 mb-2">
                        <div
                          className="bg-gradient-to-r from-emerald-500 to-emerald-600 h-2 rounded-full transition-all"
                          style={{ width: `${diagnosis.probability}%` }}
                        />
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {diagnosis.reason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Case Statistics */}
              <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Case Statistics
                  </h3>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-indigo-600">
                      {currentDuration}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Duration
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-indigo-600">
                      {
                        session.conversation.filter(
                          (msg) => msg.role === "doctor"
                        ).length
                      }
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Questions Asked
                    </p>
                  </div>
                </div>
              </div>

              {/* Next Steps */}
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Activity className="w-5 h-5 text-purple-600" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Recommended Next Steps
                  </h3>
                </div>
                <div className="space-y-2">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-purple-100 dark:bg-purple-800 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-bold text-purple-600">
                        1
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      Order appropriate diagnostic tests based on differential
                      diagnosis
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-purple-100 dark:bg-purple-800 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-bold text-purple-600">
                        2
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      Consider immediate interventions if red flags are present
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-purple-100 dark:bg-purple-800 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-bold text-purple-600">
                        3
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      Refer to appropriate specialist if needed
                    </p>
                  </div>
                </div>
              </div>


              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                <button
                  onClick={() => {
                    setShowDiagnosisModal(false);
                    // Navigate to dashboard
                    window.location.href = "/dashboard";
                  }}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-5 h-5" />
                  Complete Case
                </button>
                <button
                  onClick={() => {
                    console.log("📚 [STUDY CASE] Study Case More clicked - closing modal and staying in interface");
                    
                    // Exit replay mode if active (to return to normal learning interface)
                    if (isReplayMode) {
                      console.log("📚 [STUDY CASE] Exiting replay mode");
                      exitReplayMode();
                    }
                    
                    // Simply close the diagnosis modal and stay in the learning interface
                    setShowDiagnosisModal(false);
                    
                    console.log("📚 [STUDY CASE] Modal closed - remaining in learning interface");
                  }}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <BookOpen className="w-5 h-5" />
                  Study Case More
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ask Doctor Popup Modal */}
      {showAskDoctorPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                  <MessageCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
    </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Ask Doctor a Question
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Get educational insights from the AI doctor
                  </p>
                </div>
              </div>
              <button
                onClick={handleCloseAskDoctorPopup}
                className="p-2 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Question Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Your Question
                </label>
                <textarea
                  value={askDoctorQuestion}
                  onChange={(e) => setAskDoctorQuestion(e.target.value)}
                  placeholder="Ask the AI doctor about this case, medical concepts, or clinical reasoning..."
                  className="w-full px-4 py-3 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none text-sm transition-colors bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                  rows={4}
                  disabled={isProcessing}
                />
              </div>

              {/* Response Display */}
              {askDoctorResponse && (
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">
                      Doctor's Response:
                    </span>
                  </div>
                  <div className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed prose prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown
                      components={{
                        h1: ({ children }) => <h1 className="text-lg font-bold mb-2 text-gray-900 dark:text-white">{children}</h1>,
                        h2: ({ children }) => <h2 className="text-base font-semibold mb-2 text-gray-800 dark:text-gray-200">{children}</h2>,
                        h3: ({ children }) => <h3 className="text-sm font-semibold mb-1 text-gray-700 dark:text-gray-300">{children}</h3>,
                        p: ({ children }) => <p className="mb-2">{children}</p>,
                        ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
                        ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
                        li: ({ children }) => <li className="text-sm">{children}</li>,
                        strong: ({ children }) => <strong className="font-semibold text-gray-900 dark:text-white">{children}</strong>,
                        em: ({ children }) => <em className="italic">{children}</em>,
                        code: ({ children }) => <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded text-xs font-mono">{children}</code>,
                        blockquote: ({ children }) => <blockquote className="border-l-4 border-blue-500 pl-4 italic text-gray-600 dark:text-gray-400">{children}</blockquote>,
                      }}
                    >
                      {askDoctorResponse}
                    </ReactMarkdown>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200 dark:border-slate-700">
              <button
                onClick={handleCloseAskDoctorPopup}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAskDoctorSubmit}
                disabled={!askDoctorQuestion.trim() || isProcessing}
                className="flex items-center gap-2 px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Asking...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Ask Doctor
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Type Selection Modal */}
      <ReportTypeSelectionModal
        isOpen={showReportTypeSelection}
        onClose={() => {
          setShowReportTypeSelection(false);
          // Resume conversation if user closes without selecting
          setConversationPaused(false);
          console.log("Conversation resumed - report generation cancelled");
        }}
        onSelectReportType={handleReportTypeSelected}
        isGenerating={isGeneratingReport}
      />

      {/* Report Management Modal */}
      <ReportManagementModal
        isOpen={showReportManagement}
        onClose={() => {
          setShowReportManagement(false);
          // Resume conversation if user closes without generating
          setConversationPaused(false);
        }}
        onGenerateNew={handleGenerateNewReport}
        medicalReport={medicalReport}
        isGeneratingReport={isGeneratingReport}
        patientInfo={session?.patientProfile}
        caseId={session?.caseId}
      />

      {/* Medical Report Modal */}
      <MedicalReportModal
        isOpen={showMedicalReportModal}
        onClose={() => setShowMedicalReportModal(false)}
        report={medicalReport}
        onResumeConversation={resumeConversation}
        reportType={selectedReportType}
      />


      {/* Smart Report Popup - Only render when needed */}
      {showSmartReportPopup && (
        <SmartReportPopup
          isOpen={showSmartReportPopup}
          onClose={() => {
            setShowSmartReportPopup(false);
            setConversationPaused(false);
          }}
          onGenerateReports={handleGenerateSelectedReports}
          detectedTests={detectedTests}
          isGenerating={isGeneratingMultipleReports}
          doctorThought={currentDoctorThought}
        />
      )}

      {/* Generated Reports Display */}
      {showGeneratedReports && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-50 dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-gray-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                    <FileText className="w-6 h-6 text-gray-100" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                      Generated Reports
                    </h2>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Based on doctor's clinical recommendations
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGeneratedReports(false)}
                  className="w-8 h-8 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 rounded-full flex items-center justify-center transition-colors"
                >
                  <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                </button>
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              <AnimatedReportCards
                reports={(getAllReports() as Report[]).map((report: Report) => ({
                  id: report.type + '-' + report.timestamp,
                  reportType: report.type,
                  reportContent: {
                    reportContent: report.reportContent || report.fullReport,
                    type: report.type,
                    summary: report.summary,
                    fullReport: report.fullReport,
                    timestamp: report.timestamp
                  },
                  patientInfo: session?.patientProfile || { name: 'Unknown', age: 'Unknown', gender: 'Unknown' },
                  timestamp: report.timestamp
                }))}
                onContinueConversation={handleContinueAfterReports}
                onReportClick={(reportIndex) => {
                  // Find the report in finalReports array
                  const allReports = getAllReports() as Report[];
                  const clickedReport = allReports[reportIndex];
                  const finalReportIndex = finalReports.findIndex(r => 
                    r.type === clickedReport.type && r.timestamp === clickedReport.timestamp
                  );
                  
                  if (finalReportIndex >= 0) {
                    setCurrentReportIndex(finalReportIndex);
                    setIsViewingIndividualReport(true);
                    setShowGeneratedReports(false); // Close the reports modal
                  }
                }}
                isGenerating={isGeneratingMultipleReports}
                generationProgress={generationProgress}
              />
            </div>
          </div>
        </div>
      )}

      {/* Conclude Button */}
      {showConcludeButton && (
        <div className="fixed bottom-6 right-6 z-50">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, type: "spring" }}
          >
            <Button
              onClick={handleConcludeConversation}
              disabled={isGeneratingSOAP || isGeneratingPrescription || isGeneratingFinalReports}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold px-8 py-6 rounded-xl shadow-2xl hover:shadow-purple-500/50 transition-all duration-300 flex items-center gap-3 text-lg"
            >
              <CheckCircle className="w-6 h-6" />
              Conclude Consultation
            </Button>
          </motion.div>
        </div>
      )}

      {/* Complete Consultation Button (for follow-up sessions with no tests suggested) */}
      {getCurrentSessionPhase() === 'follow-up' && 
       soapNote && 
       prescription && 
       extractedTestNames.length === 0 && 
       finalReports.length === 0 && 
       !showConsultationCompletedModal && 
       !showSOAPModal && 
       !showPrescriptionModal && (
        <div className="fixed bottom-6 right-6 z-50">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, type: "spring" }}
          >
            <Button
              onClick={() => {
                console.log('✅ [COMPLETE CONSULTATION] Opening consultation completed modal');
                setShowConsultationCompletedModal(true);
              }}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold px-8 py-6 rounded-xl shadow-2xl hover:shadow-green-500/50 transition-all duration-300 flex items-center gap-3 text-lg"
            >
              <CheckCircle className="w-6 h-6" />
              Complete Consultation
            </Button>
          </motion.div>
        </div>
      )}

      {/* Loading Overlay for Documentation Generation */}
      <AnimatePresence>
        {(isGeneratingSOAP || isGeneratingPrescription) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-[60] backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4"
            >
              <div className="flex flex-col items-center gap-6">
                <div className="relative">
                  <Loader2 className="w-16 h-16 text-purple-600 animate-spin" />
                  <div className="absolute inset-0 w-16 h-16 border-4 border-purple-200 rounded-full animate-pulse"></div>
                </div>
                
                <div className="text-center space-y-2">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                    {isGeneratingSOAP && !isGeneratingPrescription && "Generating SOAP Note..."}
                    {isGeneratingPrescription && !isGeneratingSOAP && "Generating Prescription..."}
                    {isGeneratingSOAP && isGeneratingPrescription && "Generating Clinical Documentation..."}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    Please wait while AI creates your clinical documentation
                  </p>
                </div>

                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-purple-600 to-pink-600"
                    initial={{ width: "0%" }}
                    animate={{ width: isGeneratingSOAP && !isGeneratingPrescription ? "50%" : "100%" }}
                    transition={{ duration: 0.5 }}
                  />
                </div>

                <div className="flex gap-4 text-sm text-gray-500 dark:text-gray-400">
                  <div className="flex items-center gap-2">
                    {isGeneratingSOAP ? (
                      <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                    ) : (
                      <CheckCircle className="w-4 h-4 text-green-600" />
                    )}
                    <span>SOAP Note</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isGeneratingPrescription ? (
                      <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                    ) : !isGeneratingSOAP ? (
                      <CheckCircle className="w-4 h-4 text-green-600" />
                    ) : (
                      <Clock className="w-4 h-4 text-gray-400" />
                    )}
                    <span>Prescription</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SOAP Note Modal */}
      {showSOAPModal && soapNote && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[70] p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
          >
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 p-6 text-white">
              <div className="flex items-center gap-3">
                <ClipboardList className="w-8 h-8" />
                <div>
                  <h2 className="text-2xl font-bold">
                    {viewingDocumentType === 'soap' ? 'SOAP Note' : 'Clinical Documentation'}
                  </h2>
                  <p className="text-purple-100 text-sm">
                    {viewingDocumentType === 'soap' ? 'Clinical Documentation' : 'SOAP Note & Prescription'}
                  </p>
                </div>
              </div>
            </div>
            
            {/* Show tabs only when both SOAP Note and Prescription are available and not viewing from completion */}
            {prescription && viewingDocumentType !== 'soap' ? (
              <Tabs defaultValue="soap" className="w-full">
                <TabsList className="w-full grid grid-cols-2 rounded-none border-b">
                  <TabsTrigger value="soap" className="gap-2">
                    <ClipboardList className="w-4 h-4" />
                    SOAP Note
                  </TabsTrigger>
                  <TabsTrigger value="prescription" className="gap-2">
                    <Pill className="w-4 h-4" />
                    Prescription
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="soap" className="m-0">
                  <ScrollArea className="max-h-[calc(90vh-200px)] p-6">
                    <div className="prose prose-sm max-w-none dark:prose-invert">
                      <ReactMarkdown>{soapNote}</ReactMarkdown>
                    </div>
                  </ScrollArea>
                </TabsContent>
                
                <TabsContent value="prescription" className="m-0">
                  <ScrollArea className="max-h-[calc(90vh-200px)] p-6">
                    <div className="prose prose-sm max-w-none dark:prose-invert">
                      <ReactMarkdown>{prescription}</ReactMarkdown>
                    </div>
                  </ScrollArea>
                </TabsContent>
              </Tabs>
            ) : (
              /* Show only SOAP Note content when opened later */
              <ScrollArea className="max-h-[calc(90vh-200px)] p-6">
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <ReactMarkdown>{soapNote}</ReactMarkdown>
                </div>
              </ScrollArea>
            )}
            
            <div className="border-t border-gray-200 dark:border-slate-700 p-4 flex justify-between items-center">
              {/* Only show test count when not viewing from completion */}
              {viewingDocumentType !== 'soap' && (
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  {extractedTestNames.length > 0 ? (
                    <span>📋 {extractedTestNames.length} diagnostic test(s) identified in plan</span>
                  ) : (
                    <span>No diagnostic tests in plan</span>
                  )}
                </div>
              )}
              <div className={`flex gap-3 ${viewingDocumentType === 'soap' ? 'ml-auto' : ''}`}>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowSOAPModal(false);
                    // If viewed from completion screen, show completion modal again
                    if (viewingDocumentType === 'soap' && finalReports.length > 0) {
                      setShowConsultationCompleteModal(true);
                      setViewingDocumentType(null);
                    }
                  }}
                  className="px-6"
                  disabled={isGeneratingFinalReports}
                >
                  Close
                </Button>
                {/* Show Generate Reports button if tests are suggested and reports haven't been generated yet (only on initial view) */}
                {viewingDocumentType !== 'soap' && finalReports.length === 0 && extractedTestNames.length > 0 && (
                  <Button
                    onClick={handleGenerateReports}
                    disabled={isGeneratingFinalReports}
                    className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white px-8 flex items-center gap-2"
                  >
                    {isGeneratingFinalReports ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating Reports...
                      </>
                    ) : (
                      <>
                        <FlaskConical className="w-4 h-4" />
                        Generate Reports & Continue
                      </>
                    )}
                  </Button>
                )}
                {/* Show Complete Consultation button if NO tests suggested (in follow-up session, only on initial view) */}
                {viewingDocumentType !== 'soap' && finalReports.length === 0 && extractedTestNames.length === 0 && getCurrentSessionPhase() === 'follow-up' && (
                  <Button
                    onClick={() => {
                      setShowSOAPModal(false);
                      setShowConsultationCompletedModal(true);
                    }}
                    className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white px-8 flex items-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Complete Consultation
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Prescription Modal */}
      {showPrescriptionModal && prescription && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[70] p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
          >
            <div className="bg-gradient-to-r from-pink-600 to-rose-600 p-6 text-white">
              <div className="flex items-center gap-3">
                <Pill className="w-8 h-8" />
                <div>
                  <h2 className="text-2xl font-bold">Patient Prescription</h2>
                  <p className="text-pink-100 text-sm">Medications and Treatment Plan</p>
                </div>
              </div>
            </div>
            <ScrollArea className="max-h-[calc(90vh-200px)] p-6">
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{prescription}</ReactMarkdown>
              </div>
              
            </ScrollArea>
            <div className="border-t border-gray-200 dark:border-slate-700 p-4 flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowPrescriptionModal(false);
                  // If viewed from completion screen, show completion modal again
                  if (viewingDocumentType === 'prescription' && finalReports.length > 0) {
                    setShowConsultationCompleteModal(true);
                    setViewingDocumentType(null);
                  }
                }}
                className="px-6"
              >
                Close
              </Button>
              {/* Only show Next button in sequential flow, not when viewing from completion */}
              {!(currentReportIndex === -1 && finalReports.length > 0) && (
                <Button
                  onClick={handlePrescriptionNext}
                  className="bg-gradient-to-r from-pink-600 to-rose-600 text-white px-6"
                  disabled={finalReports.length === 0}
                >
                  {finalReports.length > 0 ? 'Next: View Reports' : 'No Reports Generated'}
                  {finalReports.length > 0 && <ChevronRight className="w-4 h-4 ml-2" />}
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Reports Modal */}
      {currentReportIndex >= 0 && finalReports[currentReportIndex] && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[70] p-4">
          <motion.div
            key={currentReportIndex}
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
          >
            <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FlaskConical className="w-8 h-8" />
                  <div>
                    <h2 className="text-2xl font-bold">{finalReports[currentReportIndex].type}</h2>
                    <p className="text-indigo-100 text-sm">
                      Report {currentReportIndex + 1} of {finalReports.length}
                    </p>
                  </div>
                </div>
                <Badge variant="secondary" className="text-sm">
                  Test Report
                </Badge>
              </div>
            </div>
            <ScrollArea className="max-h-[calc(90vh-220px)] p-6">
              <div className="space-y-4">
                {/* Full Report Content - LLM Generated with Test-Specific Sections */}
                <div className="bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-950 border border-slate-200 dark:border-slate-700 rounded-lg p-6">
                  <div className="prose prose-sm max-w-none dark:prose-invert 
                    prose-headings:text-slate-900 dark:prose-headings:text-slate-100
                    prose-p:text-slate-700 dark:prose-p:text-slate-300
                    prose-strong:text-slate-900 dark:prose-strong:text-slate-100
                    prose-ul:text-slate-700 dark:prose-ul:text-slate-300
                    prose-ol:text-slate-700 dark:prose-ol:text-slate-300">
                    <ReactMarkdown>
                      {finalReports[currentReportIndex].reportContent || 
                       finalReports[currentReportIndex].fullReport || 
                       'Report content not available'}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            </ScrollArea>
            {/* Conditional Footer: Show navigation for sequential viewing, close button for individual viewing */}
            {!isViewingIndividualReport ? (
              <div className="border-t border-gray-200 dark:border-slate-700 p-4 flex justify-between items-center">
                <Button
                  variant="outline"
                  onClick={handlePreviousReport}
                  disabled={currentReportIndex === 0}
                  className="px-6"
                >
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Previous
                </Button>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  {currentReportIndex + 1} / {finalReports.length}
                </div>
                <Button
                  onClick={handleNextReport}
                  className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-6"
                >
                  {currentReportIndex < finalReports.length - 1 ? 'Next Report' : 'Complete'}
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            ) : (
              <div className="border-t border-gray-200 dark:border-slate-700 p-4 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() => {
                    setCurrentReportIndex(-1);
                    setIsViewingIndividualReport(false);
                    // If viewed from completion screen, show completion modal again
                    if (finalReports.length > 0) {
                      setShowConsultationCompleteModal(true);
                    }
                  }}
                  className="px-8"
                >
                  <X className="w-4 h-4 mr-2" />
                  Close
                </Button>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* Completion Message */}
      {showConsultationCompleteModal && finalReports.length > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full p-8 relative"
          >
            {/* Close Button */}
            <button
              onClick={() => {
                console.log("❌ [MODAL] Closing consultation complete modal");
                setShowConsultationCompleteModal(false);
              }}
              className="absolute top-4 right-4 w-10 h-10 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 rounded-full flex items-center justify-center transition-colors z-10"
            >
              <X className="w-5 h-5 text-gray-700 dark:text-gray-300" />
            </button>

            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-12 h-12 text-white" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Consultation Complete!</h2>
              <p className="text-gray-600 dark:text-gray-400">
                You have reviewed the SOAP note, prescription, and all {finalReports.length} diagnostic report{finalReports.length !== 1 ? 's' : ''}.
              </p>
            </div>

            {/* Clinical Documentation Section */}
            <div className="mb-6">
              <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-purple-600" />
                Clinical Documentation
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setViewingDocumentType('soap');
                    setShowConsultationCompleteModal(false);
                    setShowSOAPModal(true);
                  }}
                  className="flex items-center gap-2 justify-start h-auto py-4"
                >
                  <ClipboardList className="w-5 h-5 text-purple-600" />
                  <div className="text-left">
                    <div className="font-semibold">SOAP Note</div>
                    <div className="text-xs text-gray-500">View clinical note</div>
                  </div>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setViewingDocumentType('prescription');
                    setShowConsultationCompleteModal(false);
                    setShowPrescriptionModal(true);
                  }}
                  className="flex items-center gap-2 justify-start h-auto py-4"
                >
                  <Pill className="w-5 h-5 text-pink-600" />
                  <div className="text-left">
                    <div className="font-semibold">Prescription</div>
                    <div className="text-xs text-gray-500">View medications</div>
                  </div>
                </Button>
              </div>
            </div>

            {/* Test Reports Section */}
            <div className="mb-6">
              <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                <FlaskConical className="w-5 h-5 text-blue-600" />
                Diagnostic Reports ({finalReports.length})
              </h3>
              <div className="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto">
                {finalReports.map((report, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    onClick={() => {
                      setViewingReportIndex(index);
                      setCurrentReportIndex(index);
                      setIsViewingIndividualReport(true); // Flag to show only this report
                      setShowConsultationCompleteModal(false);
                    }}
                    className="flex items-center gap-2 justify-start h-auto py-4"
                  >
                    <FlaskConical className="w-5 h-5 text-blue-600" />
                    <div className="text-left">
                      <div className="font-semibold text-sm">{report.type}</div>
                      <div className="text-xs text-gray-500">Report {index + 1}</div>
                    </div>
                  </Button>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <Button
                onClick={() => {
                  console.log("📚 [STUDY CASE] Study Case More clicked - closing modal");
                  
                  // Exit replay mode if active (to return to normal learning interface)
                  if (isReplayMode) {
                    console.log("📚 [STUDY CASE] Exiting replay mode");
                    exitReplayMode();
                  }
                  
                  // Close the consultation complete modal
                  setShowConsultationCompleteModal(false);
                  
                  console.log("📚 [STUDY CASE] Modal closed - remaining in learning interface");
                }}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white h-12 flex items-center justify-center gap-2"
              >
                <Brain className="w-5 h-5" />
                Study Case More
              </Button>
              
              {sessionPhase === 'follow-up' ? (
                <Button
                  onClick={() => {
                    console.log('🏠 [DASHBOARD] Navigating to dashboard');
                    window.location.href = '/dashboard';
                  }}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white h-12 flex items-center justify-center gap-2"
                >
                  <ChevronRight className="w-5 h-5" />
                  Dashboard
                </Button>
              ) : (
                <Button
                  onClick={handleMoveToFollowUpSession}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white h-12 flex items-center justify-center gap-2"
                >
                  <ChevronRight className="w-5 h-5" />
                  Move to Follow-Up Session
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Initial Session Modal removed - using integrated view */}

      {/* Consultation Completed Modal (for follow-up sessions with no tests) */}
      {showConsultationCompletedModal && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full p-8 relative"
          >
            {/* Close Button */}
            <button
              onClick={() => {
                console.log("❌ [MODAL] Closing consultation completed modal");
                setShowConsultationCompletedModal(false);
              }}
              className="absolute top-4 right-4 w-10 h-10 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 rounded-full flex items-center justify-center transition-colors z-10"
            >
              <X className="w-5 h-5 text-gray-700 dark:text-gray-300" />
            </button>

            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-12 h-12 text-white" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Consultation Completed!</h2>
              <p className="text-gray-600 dark:text-gray-400">
                The follow-up consultation has been completed successfully. All clinical documentation has been reviewed and no additional tests are required at this time.
              </p>
            </div>

            {/* Clinical Documentation Section */}
            <div className="mb-6">
              <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-purple-600" />
                Clinical Documentation
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setViewingDocumentType('soap');
                    setShowConsultationCompletedModal(false);
                    setShowSOAPModal(true);
                  }}
                  className="flex items-center gap-2 justify-start h-auto py-4"
                >
                  <ClipboardList className="w-5 h-5 text-purple-600" />
                  <div className="text-left">
                    <div className="font-semibold">SOAP Note</div>
                    <div className="text-xs text-gray-500">View clinical note</div>
                  </div>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setViewingDocumentType('prescription');
                    setShowConsultationCompletedModal(false);
                    setShowPrescriptionModal(true);
                  }}
                  className="flex items-center gap-2 justify-start h-auto py-4"
                >
                  <Pill className="w-5 h-5 text-pink-600" />
                  <div className="text-left">
                    <div className="font-semibold">Prescription</div>
                    <div className="text-xs text-gray-500">View medications</div>
                  </div>
                </Button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <Button
                onClick={() => {
                  console.log("📚 [STUDY CASE] Study Case More clicked - closing modal");
                  
                  // Exit replay mode if active (to return to normal learning interface)
                  if (isReplayMode) {
                    console.log("📚 [STUDY CASE] Exiting replay mode");
                    exitReplayMode();
                  }
                  
                  // Close the consultation completed modal
                  setShowConsultationCompletedModal(false);
                  
                  console.log("📚 [STUDY CASE] Modal closed - remaining in learning interface");
                }}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white h-12 flex items-center justify-center gap-2"
              >
                <Brain className="w-5 h-5" />
                Study Case More
              </Button>
              
              {sessionPhase === 'follow-up' && (
                <Button
                  onClick={() => {
                    console.log('🏠 [DASHBOARD] Navigating to dashboard from consultation completed modal');
                    window.location.href = '/dashboard';
                  }}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white h-12 flex items-center justify-center gap-2"
                >
                  <ChevronRight className="w-5 h-5" />
                  Dashboard
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Floating Ask Doctor Button */}
      <button
        onClick={handleAskDoctorPopup}
        className="fixed bottom-6 left-6 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-2 px-4 py-3 z-50 group"
        title="Ask Doctor a Question"
      >
        <div className="relative">
          {/* Sparkle icons */}
          <div className="absolute -top-1 -right-1 w-3 h-3 text-white opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full">
              <path d="M12 2l2.4 7.2h7.6l-6 4.8 2.4 7.2L12 17.6l-6 4.8 2.4-7.2L2 9.2h7.6L12 2z"/>
            </svg>
          </div>
          <div className="absolute -bottom-1 -left-1 w-2 h-2 text-white opacity-60 group-hover:opacity-80 transition-opacity">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full">
              <path d="M12 2l1.5 4.5h4.5l-3.5 2.5 1.5 4.5L12 13l-3.5 2.5 1.5-4.5L6 6.5h4.5L12 2z"/>
            </svg>
          </div>
          {/* Main icon */}
          <MessageCircle className="w-5 h-5" />
        </div>
        <span className="text-sm font-medium">Ask Doctor</span>
      </button>
    </div>
  );
}
