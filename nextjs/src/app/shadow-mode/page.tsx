"use client";

import React, { useEffect } from "react";
import ShadowModeContent from "@/shared/components/shadow-mode/shadow-mode-content";
import { useShadowModeStore } from "@/shared/state/shadowModeStore";

export default function ShadowModePage() {
  // Clear all cache on page refresh
  useEffect(() => {
    console.log("🧹 Clearing all cache on page refresh...");
    
    // IMPORTANT: Clear localStorage FIRST before resetting store
    // This prevents Zustand persist middleware from rehydrating old data
    
    // Clear shadow mode state localStorage keys
    const shadowModeKeys = [
      "shadow-mode-view-mode",
      "shadow-mode-selected-case",
      "shadow-mode-current-session",
      "shadow-mode-completed-cases",
      "shadow-mode-initialization-flag",
    ];
    
    shadowModeKeys.forEach((key) => {
      localStorage.removeItem(key);
      console.log(`  ✓ Cleared: ${key}`);
    });
    
    // Clear shadow mode store (Zustand persist) - MUST be cleared before reset()
    localStorage.removeItem("shadow-mode-store");
    console.log("  ✓ Cleared: shadow-mode-store");
    
    // Clear learning session cache (all learn_* keys)
    const learningSessionKeys: string[] = [];
    // Clear patient context cache (all patientContext_* keys)
    const patientContextKeys: string[] = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        if (key.startsWith("learn_")) {
          learningSessionKeys.push(key);
        } else if (key.startsWith("patientContext_")) {
          patientContextKeys.push(key);
        }
      }
    }
    
    learningSessionKeys.forEach((key) => {
      localStorage.removeItem(key);
      console.log(`  ✓ Cleared: ${key}`);
    });
    
    patientContextKeys.forEach((key) => {
      localStorage.removeItem(key);
      console.log(`  ✓ Cleared: ${key}`);
    });
    
    // Clear other shadow mode related cache
    localStorage.removeItem("generatedCase");
    localStorage.removeItem("lastSelectedReportType");
    console.log("  ✓ Cleared: generatedCase, lastSelectedReportType");
    
    // Reset shadow mode store state AFTER clearing localStorage
    // This ensures initialSessionData and followUpSessionData are cleared
    const store = useShadowModeStore.getState();
    store.reset();
    console.log("  ✓ Reset shadow mode store state (including initialSessionData and followUpSessionData)");
    
    console.log("✅ All cache cleared successfully");
  }, []); // Run only on mount (page refresh)

  return (
    <div className="bg-gray-50 overflow-hidden" style={{ height: 'calc(100vh - 100px)' }}>
      <ShadowModeContent isFullScreen={false} />
    </div>
  );
}
