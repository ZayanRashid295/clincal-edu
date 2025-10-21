"use client";

import React from "react";
import { useShadowModeStore } from "@/shared/state/shadowModeStore";
import { advanceState } from "@/shared/state/advanceState";

export default function ReportConfirmModal({ currentCase }: { currentCase: any }) {
  const { pendingRecommendedTests, isAdvancing } = useShadowModeStore();
  const open = !!pendingRecommendedTests && pendingRecommendedTests.length > 0;
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-md bg-white p-4 shadow-lg">
        <div className="text-lg font-semibold mb-2">Doctor recommends tests</div>
        <div className="text-sm text-muted-foreground mb-4">{pendingRecommendedTests?.join(", ")}</div>
        <div className="flex items-center gap-2 justify-end">
          <button
            className="btn"
            disabled={isAdvancing}
            onClick={() => advanceState({ action: "finalizeWithoutReports", currentCase })}
          >
            Skip
          </button>
          <button
            className="btn"
            disabled={isAdvancing}
            onClick={() => advanceState({ action: "generateReports", payload: { tests: pendingRecommendedTests }, currentCase })}
          >
            Generate
          </button>
        </div>
      </div>
    </div>
  );
}



