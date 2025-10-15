"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { MedicalCase } from "@/shared/types/learning.types";
import { learningService } from "@/shared/services/learning/learning.service";
import { useAuth } from "./auth-context";

interface LearningContextType {
  cases: MedicalCase[];
  isLoading: boolean;
  error: string | null;
  loadCases: () => Promise<void>;
  reloadCases: () => Promise<void>;
  isLoaded: boolean;
}

const LearningContext = createContext<LearningContextType | undefined>(
  undefined
);

interface LearningProviderProps {
  children: ReactNode;
}

export function LearningProvider({ children }: LearningProviderProps) {
  const [cases, setCases] = useState<MedicalCase[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isLoadedRef = useRef(false);
  const { isAuthenticated, user } = useAuth();

  const loadCases = async () => {
    if (isLoadedRef.current) {
      return; // Already loaded
    }

    setIsLoading(true);
    setError(null);

    try {
      // Check if user is authenticated first
      if (!isAuthenticated || !user) {
        console.log("🔒 User not authenticated, using sample cases in learning context");
        // Import sample cases dynamically to avoid SSR issues
        const { sampleCases } = await import("@/shared/data/sample-cases");
        setCases(sampleCases);
        isLoadedRef.current = true;
        return;
      }

      console.log("🔐 User is authenticated, loading cases from API in learning context...");
      const loadedCases = await learningService.getAllCases();
      setCases(loadedCases);
      isLoadedRef.current = true;
    } catch (err) {
      console.warn("⚠️ Failed to load cases from API in learning context, falling back to sample cases:", err);
      // Fallback to sample cases if API fails
      try {
        const { sampleCases } = await import("@/shared/data/sample-cases");
        setCases(sampleCases);
        setError("Using sample cases (API unavailable)");
        isLoadedRef.current = true;
      } catch (fallbackErr) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load cases";
        setError(errorMessage);
        console.error("LearningContext: Failed to load cases:", err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const reloadCases = async () => {
    isLoadedRef.current = false; // Reset loaded state
    await loadCases();
  };

  // Load cases when user becomes authenticated or for unauthenticated users (sample cases)
  useEffect(() => {
    if (!isLoadedRef.current) {
      console.log("🔄 Loading learning cases...");
      loadCases();
    }
  }, [isAuthenticated, user]);

  const value: LearningContextType = {
    cases,
    isLoading,
    error,
    loadCases,
    reloadCases,
    isLoaded: isLoadedRef.current,
  };

  return (
    <LearningContext.Provider value={value}>
      {children}
    </LearningContext.Provider>
  );
}

export function useLearningContext() {
  const context = useContext(LearningContext);
  if (context === undefined) {
    throw new Error(
      "useLearningContext must be used within a LearningProvider"
    );
  }
  return context;
}
