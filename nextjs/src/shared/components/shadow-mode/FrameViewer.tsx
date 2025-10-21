"use client";

import React from "react";
import { useShadowModeStore } from "@/shared/state/shadowModeStore";

export default function FrameViewer() {
  const { states, currentStep, pendingRecommendedTests } = useShadowModeStore();
  const frame = states[currentStep];

  if (!frame) {
    return <div className="text-muted-foreground">No cycles yet. Click Next (Live Mode) to start.</div>;
  }

  return (
    <div className="grid gap-3">
      <div className="text-xs text-muted-foreground">{frame.timestamp}</div>
      {frame.doctorQuestion && (
        <div className="rounded border p-3">
          <div className="font-semibold mb-1">Doctor Question</div>
          <div>{frame.doctorQuestion}</div>
        </div>
      )}
      {frame.doctorThought && (
        <div className="rounded border p-3">
          <div className="font-semibold mb-1">Doctor Thought</div>
          <div>{frame.doctorThought}</div>
        </div>
      )}
      {frame.differentialDiagnosis && (
        <div className="rounded border p-3">
          <div className="font-semibold mb-1">Differential (pre-response)</div>
          <div>{frame.differentialDiagnosis}</div>
        </div>
      )}
      {frame.patientResponse && (
        <div className="rounded border p-3">
          <div className="font-semibold mb-1">Patient Response</div>
          <div>{frame.patientResponse}</div>
        </div>
      )}
      {frame.postResponseDifferentialDiagnosis && (
        <div className="rounded border p-3">
          <div className="font-semibold mb-1">Differential (post-response)</div>
          <div>{frame.postResponseDifferentialDiagnosis}</div>
        </div>
      )}
      {frame.generatedReports && frame.generatedReports.length > 0 && (
        <div className="rounded border p-3">
          <div className="font-semibold mb-1">Reports</div>
          <ul className="list-disc pl-5">
            {frame.generatedReports.map((r, i) => (
              <li key={i}>
                <span className="font-medium">{r.type}</span>: {r.summary}
              </li>
            ))}
          </ul>
        </div>
      )}
      {pendingRecommendedTests && pendingRecommendedTests.length > 0 && (
        <div className="rounded border p-3 bg-amber-50">
          <div className="font-semibold mb-1">Doctor recommends tests</div>
          <div className="text-sm">{pendingRecommendedTests.join(", ")}</div>
          <div className="mt-2 text-xs text-muted-foreground">Confirm in the controls or dedicated modal to generate them in this cycle.</div>
        </div>
      )}
    </div>
  );
}



