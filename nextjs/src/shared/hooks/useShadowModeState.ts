"use client";

import { useState, useEffect, useCallback } from "react";
import { MedicalCase, LearningSession } from "@/shared/types/learning.types";

type ViewMode = "landing" | "generate" | "nurse-report" | "selection" | "learning";

interface ShadowModeState {
  viewMode: ViewMode;
  selectedCase: MedicalCase | null;
  currentSession: LearningSession | null;
  setViewMode: (mode: ViewMode) => void;
  setSelectedCase: (medicalCase: MedicalCase | null) => void;
  setCurrentSession: (session: LearningSession | null) => void;
  clearState: () => void;
  resetToLanding: () => void;
  clearCompletedSessions: () => void;
  isCaseCompleted: (caseId: string) => boolean;
  markCaseAsCompleted: (caseId: string) => void;
  hasIncompleteCase: () => boolean;
  getIncompleteCase: () => { case: MedicalCase | null; session: LearningSession | null };
  setInitializationFlag: () => void;
}

const STORAGE_KEYS = {
  VIEW_MODE: "shadow-mode-view-mode",
  SELECTED_CASE: "shadow-mode-selected-case",
  CURRENT_SESSION: "shadow-mode-current-session",
  COMPLETED_CASES: "shadow-mode-completed-cases",
  INITIALIZATION_FLAG: "shadow-mode-initialization-flag",
} as const;

export function useShadowModeState(): ShadowModeState {
  // Initialize state from localStorage
  const [viewMode, setViewModeState] = useState<ViewMode>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEYS.VIEW_MODE);
      return stored ? (stored as ViewMode) : "landing";
    }
    return "landing";
  });

  const [selectedCase, setSelectedCaseState] = useState<MedicalCase | null>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEYS.SELECTED_CASE);
      const sessionStored = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
      const initFlag = localStorage.getItem(STORAGE_KEYS.INITIALIZATION_FLAG);
      
      // If there's an incomplete case and no initialization flag, don't auto-restore
      if (stored && sessionStored && !initFlag) {
        const caseData = JSON.parse(stored);
        const session = JSON.parse(sessionStored);
        if (!session.isComplete) {
          // Don't auto-restore incomplete cases - let the popup handle it
          return null;
        }
      }
      
      if (stored) {
        const caseData = JSON.parse(stored);
        // Check if there's a completed session for this case
        if (sessionStored) {
          const session = JSON.parse(sessionStored);
          if (session.isComplete && session.caseId === caseData.id) {
            // Clear both case and session if session is completed
            localStorage.removeItem(STORAGE_KEYS.SELECTED_CASE);
            localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
            return null;
          }
        }
        return caseData;
      }
    }
    return null;
  });

  const [currentSession, setCurrentSessionState] = useState<LearningSession | null>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
      const initFlag = localStorage.getItem(STORAGE_KEYS.INITIALIZATION_FLAG);
      
      // If there's an incomplete session and no initialization flag, don't auto-restore
      if (stored && !initFlag) {
        const session = JSON.parse(stored);
        if (!session.isComplete) {
          // Don't auto-restore incomplete sessions - let the popup handle it
          return null;
        }
      }
      
      if (stored) {
        const session = JSON.parse(stored);
        // If session is completed, don't restore it
        if (session.isComplete) {
          localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
          return null;
        }
        return session;
      }
    }
    return null;
  });

  // Persist state to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEYS.VIEW_MODE, viewMode);
    }
  }, [viewMode]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (selectedCase) {
        // Don't auto-clear completed sessions - let user stay in learning interface
        localStorage.setItem(STORAGE_KEYS.SELECTED_CASE, JSON.stringify(selectedCase));
      } else {
        localStorage.removeItem(STORAGE_KEYS.SELECTED_CASE);
      }
    }
  }, [selectedCase]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (currentSession) {
        // Keep completed sessions in localStorage - don't auto-clear
        localStorage.setItem(STORAGE_KEYS.CURRENT_SESSION, JSON.stringify(currentSession));
      } else {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
      }
    }
  }, [currentSession]);

  // Wrapper functions that update both state and localStorage
  const setViewMode = (mode: ViewMode) => {
    setViewModeState(mode);
  };

  const setSelectedCase = (medicalCase: MedicalCase | null) => {
    setSelectedCaseState(medicalCase);
  };

  const setCurrentSession = (session: LearningSession | null) => {
    setCurrentSessionState(session);
  };

  // Clear all shadow mode state (only when explicitly called)
  const clearState = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEYS.VIEW_MODE);
      localStorage.removeItem(STORAGE_KEYS.SELECTED_CASE);
      localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
      localStorage.removeItem(STORAGE_KEYS.INITIALIZATION_FLAG);
    }
    setViewModeState("landing");
    setSelectedCaseState(null);
    setCurrentSessionState(null);
  };

  // Set initialization flag to allow auto-restoration
  const setInitializationFlag = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEYS.INITIALIZATION_FLAG, "true");
    }
  };

  // Reset to landing page only (preserve other state)
  const resetToLanding = () => {
    setViewModeState("landing");
  };

  // Clear completed sessions and cases
  const clearCompletedSessions = () => {
    if (typeof window !== "undefined") {
      const sessionStored = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
      if (sessionStored) {
        const session = JSON.parse(sessionStored);
        if (session.isComplete) {
          localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
          localStorage.removeItem(STORAGE_KEYS.SELECTED_CASE);
          setCurrentSessionState(null);
          setSelectedCaseState(null);
        }
      }
    }
  };

  // Check if a case is completed
  const isCaseCompleted = useCallback((caseId: string): boolean => {
    if (typeof window !== "undefined") {
      const completedCases = localStorage.getItem(STORAGE_KEYS.COMPLETED_CASES);
      if (completedCases) {
        const completed = JSON.parse(completedCases);
        return completed.includes(caseId);
      }
    }
    return false;
  }, []);

  // Mark a case as completed
  const markCaseAsCompleted = (caseId: string): void => {
    if (typeof window !== "undefined") {
      const completedCases = localStorage.getItem(STORAGE_KEYS.COMPLETED_CASES);
      let completed: string[] = completedCases ? JSON.parse(completedCases) : [];
      
      if (!completed.includes(caseId)) {
        completed.push(caseId);
        localStorage.setItem(STORAGE_KEYS.COMPLETED_CASES, JSON.stringify(completed));
      }
    }
  };

  // Check if there's an incomplete case
  const hasIncompleteCase = useCallback((): boolean => {
    if (typeof window !== "undefined") {
      const storedCase = localStorage.getItem(STORAGE_KEYS.SELECTED_CASE);
      const storedSession = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
      
      if (storedCase && storedSession) {
        const caseData = JSON.parse(storedCase);
        const session = JSON.parse(storedSession);
        
        // Check if case is not completed and session is not complete
        return !isCaseCompleted(caseData.id) && !session.isComplete;
      }
    }
    return false;
  }, [isCaseCompleted]);

  // Get incomplete case data
  const getIncompleteCase = useCallback((): { case: MedicalCase | null; session: LearningSession | null } => {
    if (typeof window !== "undefined") {
      const storedCase = localStorage.getItem(STORAGE_KEYS.SELECTED_CASE);
      const storedSession = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
      
      if (storedCase && storedSession) {
        const caseData = JSON.parse(storedCase);
        const session = JSON.parse(storedSession);
        
        if (!isCaseCompleted(caseData.id) && !session.isComplete) {
          return { case: caseData, session };
        }
      }
    }
    return { case: null, session: null };
  }, [isCaseCompleted]);

  const returnValue = {
    viewMode,
    selectedCase,
    currentSession,
    setViewMode,
    setSelectedCase,
    setCurrentSession,
    clearState,
    resetToLanding,
    clearCompletedSessions,
    isCaseCompleted,
    markCaseAsCompleted,
    hasIncompleteCase,
    getIncompleteCase,
    setInitializationFlag,
  };

  // Debug logging to understand hook state
  console.log("useShadowModeState returning:", {
    viewMode,
    selectedCase: !!selectedCase,
    currentSession: !!currentSession,
    hasIncompleteCase: hasIncompleteCase(),
    returnValueKeys: Object.keys(returnValue)
  });

  return returnValue;
}
