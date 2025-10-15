"use client";

import React from "react";
import ShadowModeContent from "@/shared/components/shadow-mode/shadow-mode-content";

export default function ShadowModePage() {
  return (
    <div className="bg-gray-50 overflow-hidden" style={{ height: 'calc(100vh - 100px)' }}>
      <ShadowModeContent isFullScreen={false} />
    </div>
  );
}
