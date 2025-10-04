"use client";

import React from "react";
import ShadowModeContent from "@/shared/components/shadow-mode/shadow-mode-content";

export default function ShadowModePage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <ShadowModeContent isFullScreen={false} />
    </div>
  );
}
