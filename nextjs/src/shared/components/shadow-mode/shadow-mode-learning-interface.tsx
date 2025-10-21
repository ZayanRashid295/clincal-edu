"use client";

import React from "react";
import { LearningInterfaceProps } from "@/shared/types/learning.types";
import { useShadowModeStore } from "@/shared/state/shadowModeStore";
import { advanceState } from "@/shared/state/advanceState";
import ControlsBar from "./ControlsBar";
import FrameViewer from "./FrameViewer";
import ReportConfirmModal from "./ReportConfirmModal";
import DebugPanel from "./DebugPanel";

export default function ShadowModeLearningInterface({
  session,
  onSessionUpdate,
  medicalCase,
  isFullScreen = false,
}: LearningInterfaceProps) {
  const { isAdvancing, pendingRecommendedTests } = useShadowModeStore();

  return (
                <div className="space-y-3">
      <ControlsBar currentCase={medicalCase} />
      <FrameViewer />
      <ReportConfirmModal currentCase={medicalCase} />
      <DebugPanel />
    </div>
  );
}
