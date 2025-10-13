"use client";

import { useState, useEffect } from "react";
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
}

const STORAGE_KEYS = {
  VIEW_MODE: "shadow-mode-view-mode",
  SELECTED_CASE: "shadow-mode-selected-case",
  CURRENT_SESSION: "shadow-mode-current-session",
} as const;

export function useShadowModeState(): ShadowModeState {
  // Initialize state from localStorage
  const [viewMode, setViewModeState] = useState<ViewMode>(() => {
    // Always start with landing page to ensure fresh start
    return "landing";
  });

  const [selectedCase, setSelectedCaseState] = useState<MedicalCase | null>(() => {
    // Always start with no selected case to force new case generation
    return null;
  });

  const [currentSession, setCurrentSessionState] = useState<LearningSession | null>(() => {
    // Always start with no session to force new session creation
    return null;
  });

  // Clear localStorage on mount to ensure fresh start
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEYS.VIEW_MODE);
      localStorage.removeItem(STORAGE_KEYS.SELECTED_CASE);
      localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
    }
  }, []);

  // Persist state to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEYS.VIEW_MODE, viewMode);
    }
  }, [viewMode]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (selectedCase) {
        localStorage.setItem(STORAGE_KEYS.SELECTED_CASE, JSON.stringify(selectedCase));
      } else {
        localStorage.removeItem(STORAGE_KEYS.SELECTED_CASE);
      }
    }
  }, [selectedCase]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (currentSession) {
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

  // Clear all shadow mode state
  const clearState = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEYS.VIEW_MODE);
      localStorage.removeItem(STORAGE_KEYS.SELECTED_CASE);
      localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
    }
    setViewModeState("landing");
    setSelectedCaseState(null);
    setCurrentSessionState(null);
  };

  return {
    viewMode,
    selectedCase,
    currentSession,
    setViewMode,
    setSelectedCase,
    setCurrentSession,
    clearState,
  };
}
