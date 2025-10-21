"use client";

import React from "react";
import { useShadowModeStore } from "@/shared/state/shadowModeStore";
import { advanceState } from "@/shared/state/advanceState";

export default function ControlsBar({ currentCase }: { currentCase: any }) {
  const { currentStep, states, next, prev, liveMode, setLiveMode, isAdvancing } = useShadowModeStore();
  const atEnd = currentStep >= Math.max(0, states.length - 1);

  async function handleNext() {
    if (currentStep < states.length - 1) {
      next();
      return;
    }
    if (liveMode && !isAdvancing) {
      try {
        await advanceState({ action: "advanceCycle", currentCase });
      } catch (err) {
        console.error("advanceState failed", err);
      }
    }
  }

  return (
    <div className="flex items-center gap-3 p-2 bg-gray-50 dark:bg-gray-900 rounded-md shadow-sm">
      <button className="btn" onClick={() => prev()} disabled={currentStep <= 0 || isAdvancing}>Prev</button>
      <button className="btn" onClick={handleNext} disabled={isAdvancing}>Next</button>
      <label className="ml-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={liveMode} onChange={(e) => setLiveMode(e.target.checked)} disabled={isAdvancing} />
        Live Mode
      </label>
      {isAdvancing && <span className="text-xs text-muted-foreground">Advancing...</span>}
    </div>
  );
}



