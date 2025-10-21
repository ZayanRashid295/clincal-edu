"use client";

import React from "react";
import { useShadowModeStore } from "@/shared/state/shadowModeStore";

export default function DebugPanel() {
  const store = useShadowModeStore();
  const snapshot = {
    currentStep: store.currentStep,
    statesCount: store.states.length,
    isAdvancing: store.isAdvancing,
    liveMode: store.liveMode,
    pendingRecommendedTests: store.pendingRecommendedTests,
    reportCacheKeys: Object.keys(store.reportCache),
  };
  return (
    <pre className="text-xs bg-gray-50 dark:bg-gray-900 rounded p-2 border overflow-auto max-h-48">
{JSON.stringify(snapshot, null, 2)}
    </pre>
  );
}



