import { useShadowModeStore, ShadowStateFrame } from "./shadowModeStore";

type DoctorContext = {
  caseId?: string;
  patientInfo?: any;
  currentCase?: any;
  action?: "advanceCycle" | "generateReports";
  payload?: any;
};

async function postJSON<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Request failed: ${res.status} ${res.statusText} ${text}`);
  }
  return (await res.json()) as T;
}

function uid(): string {
  return `state-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function detectReportsFromThought(doctorThought?: string): string[] {
  if (!doctorThought) return [];
  const lower = doctorThought.toLowerCase();
  const requested: string[] = [];
  
  // ECG/EKG patterns
  if (/(ecg|ekg|electrocardiogram|electrocardiograph)/.test(lower)) requested.push("ECG");
  
  // Blood test patterns
  if (/(cbc|blood test|complete blood count|blood work|troponin|cardiac troponin|cardiac biomarkers|cardiac enzymes)/.test(lower)) requested.push("Blood Test");
  
  // X-ray patterns
  if (/(x-ray|xray|chest xray|chest radiograph|chest x-ray)/.test(lower)) requested.push("Chest X-Ray");
  
  // Additional common tests
  if (/(ct scan|computed tomography)/.test(lower)) requested.push("CT Scan");
  if (/(mri|magnetic resonance)/.test(lower)) requested.push("MRI");
  if (/(ultrasound|echo|echocardiogram)/.test(lower)) requested.push("Ultrasound");
  
  return Array.from(new Set(requested));
}

export async function advanceState(context: DoctorContext): Promise<ShadowStateFrame> {
  const store = useShadowModeStore.getState();
  const { getReportFromCache, setReportInCache, getAllReports, setPendingRecommendedTests, setPendingFrame, setIsAdvancing, addReportState } = store;
  const action = context.action ?? "advanceCycle";

  console.group("Shadow Cycle");
  setIsAdvancing(true);
  
  // Get all reports from the store (this is our single source of truth)
  const allReports = getAllReports();

  // If action is generateReports, fulfill pending tests into current pending frame
  if (action === "generateReports") {
    try {
      const tests: string[] = Array.isArray(context.payload?.tests) ? context.payload.tests : [];
      const store = useShadowModeStore.getState();
      const partial = store.pendingFrame;
      if (!partial) {
        throw new Error("No pending frame found for report generation");
      }
      
      let generatedReports: ShadowStateFrame["generatedReports"] = [];
      const toGenerate = tests.filter((t) => !getReportFromCache(t));
      if (toGenerate.length > 0) {
        // Build patient info from current case
        const patientInfo = {
          name: context.currentCase?.patientProfile?.name || 'Patient',
          age: context.currentCase?.patientProfile?.age || 45,
          gender: context.currentCase?.patientProfile?.gender || 'Unknown',
          medicalHistory: Array.isArray(context.currentCase?.history) 
            ? context.currentCase.history.join(', ') 
            : (context.currentCase?.history || 'Not specified'),
          vitals: context.currentCase?.vitalSigns || {}
        };
        
        const { reports } = await postJSON<{ reports: { type: string; summary: string; fullReport?: string; findings?: string; impression?: string; recommendations?: string }[] }>(
          "/api/learning/generate-report",
          { 
            requestedReports: toGenerate, 
            currentCase: context.currentCase,
            patientInfo: patientInfo,
            doctorThought: partial.doctorThought || 'Clinical evaluation in progress',
            conversationContext: context.conversationHistory || []
          }
        );
        // Calculate questionIndex based on number of states (each state is a question-response cycle)
        const currentQuestionIndex = store.states.length;
        for (const r of reports) {
          const rep = { 
            type: r.type, 
            summary: r.summary, 
            fullReport: r.fullReport,
            findings: r.findings,
            impression: r.impression,
            recommendations: r.recommendations,
            timestamp: new Date().toISOString(),
            questionIndex: currentQuestionIndex, // Track which question cycle generated this report
            conversationLength: store.states.length * 2 // Approximate conversation length
          };
          setReportInCache(rep);
          generatedReports.push(rep);
        }
        
        // Insert report state into timeline immediately after doctor thought
        console.log(`🧾 [ADVANCE] Inserting report state (${generatedReports.length} reports)`);
        addReportState(generatedReports, partial.cycleId);
      }
      // Get updated reports array after adding new ones
      const updatedReports = getAllReports();
      
      // Continue steps 3 and 4 now that reports are available
      const { response: patientResponse } = await postJSON<{ response: string }>(
        "/api/learning/patient-response",
        {
          question: String(partial.doctorQuestion || ""),
          context: {
            disease: context.currentCase?.disease,
            symptoms: context.currentCase?.symptoms ?? [],
            patientProfile: context.currentCase?.patientProfile ?? {},
          },
          currentCase: context.currentCase,
        }
      );
      const { diagnosis: postResponseDifferentialDiagnosis } = await postJSON<{ diagnosis: any[] }>(
        "/api/learning/differential-diagnosis",
        {
          currentCase: context.currentCase,
          doctorQuestion: partial.doctorQuestion,
          doctorThought: partial.doctorThought,
          patientResponse,
          reports: updatedReports,
        }
      );
      const frame: ShadowStateFrame = {
        id: partial.cycleId || `state-${Date.now()}`,
        type: "doctor-turn",
        timestamp: partial.timestamp || new Date().toISOString(),
        doctorQuestion: partial.doctorQuestion as string,
        doctorThought: partial.doctorThought as string,
        patientResponse,
        differentialDiagnosis: partial.doctorDifferentialDiagnosis as any[],
        postResponseDifferentialDiagnosis,
        generatedReports,
      };
      store.addState(frame);
      setPendingRecommendedTests(null, null);
      console.groupEnd();
      return frame;
    } finally {
      setIsAdvancing(false);
    }
  }

  if (action === "finalizeWithoutReports") {
    try {
      const partial = useShadowModeStore.getState().pendingFrame;
      if (!partial) {
        throw new Error("No pending frame found for finalization");
      }
      const frame: ShadowStateFrame = {
        id: partial.cycleId || `state-${Date.now()}`,
        type: "doctor-turn",
        timestamp: partial.timestamp || new Date().toISOString(),
        doctorQuestion: partial.doctorQuestion,
        doctorThought: partial.doctorThought,
        patientResponse: partial.patientResponse,
        differentialDiagnosis: partial.doctorDifferentialDiagnosis,
        postResponseDifferentialDiagnosis: partial.postResponseDifferentialDiagnosis,
        generatedReports: [],
      };
      useShadowModeStore.getState().addState(frame);
      setPendingRecommendedTests(null, null);
      console.groupEnd();
      return frame;
    } finally {
      setIsAdvancing(false);
    }
  }

  // 1) Doctor Question
  const { question: doctorQuestion } = await postJSON<{ question: string }>(
    "/api/learning/doctor-question",
    { currentCase: context.currentCase, patientInfo: context.patientInfo, reports: allReports }
  );
  console.log("Doctor Question:", doctorQuestion);

  // 2) Doctor Thought + Differential (pre-response)
  // DISABLED: Doctor thought is now handled by the frontend component
  // const { thought: doctorThought } = await postJSON<{ thought: string }>(
  //   "/api/learning/doctor-thought",
  //   {
  //     currentCase: context.currentCase,
  //     patientInfo: context.patientInfo,
  //     conversation: [],
  //     instruction: "Generate focused clinical reasoning based on current context.",
  //     reports: allReports,
  //   }
  // );
  // console.log("Doctor Thought:", doctorThought);
  
  // Use a placeholder for the shadow mode system
  const doctorThought = "Analysis completed";

      const { diagnosis: doctorDifferentialDiagnosis } = await postJSON<{ diagnosis: any[] }>(
    "/api/learning/differential-diagnosis",
    {
      currentCase: context.currentCase,
      doctorQuestion,
      doctorThought,
      reports: allReports,
    }
  );
  console.log("Differential (pre):", doctorDifferentialDiagnosis);

  // Detect reports to generate; avoid duplicates via cache
  const requested = detectReportsFromThought(doctorThought);
  const toGenerate = requested.filter((t) => !getReportFromCache(t));
  if (toGenerate.length > 0) {
    // Pause for UI confirmation: store partial frame and recommended tests, then exit early
    const partial: Omit<ShadowCycle, 'reports'> = {
      cycleId: uid(),
      timestamp: new Date().toISOString(),
      doctorQuestion,
      doctorThought,
      doctorDifferentialDiagnosis,
      patientResponse: "", // Will be filled in later
      postResponseDifferentialDiagnosis: "", // Will be filled in later
    };
    // Set both pending tests and pending frame together
    setPendingRecommendedTests(toGenerate, partial);
    console.log("Recommended tests (awaiting confirmation):", toGenerate);
    console.groupEnd();
    setIsAdvancing(false);
    // Return a placeholder frame (not added yet); UI should present confirmation
    return {
      id: partial.cycleId,
      type: "doctor-turn",
      timestamp: partial.timestamp,
      doctorQuestion: partial.doctorQuestion,
      doctorThought: partial.doctorThought,
      patientResponse: "",
      differentialDiagnosis: partial.doctorDifferentialDiagnosis,
      postResponseDifferentialDiagnosis: "",
      generatedReports: [],
    };
  }
  const generatedReports: ShadowStateFrame["generatedReports"] = [];
  console.log("Reports in Context:", getAllReports().map((r) => r.type));

  // 3) Patient Response
  const { response: patientResponse } = await postJSON<{ response: string }>(
    "/api/learning/patient-response",
    {
      question: doctorQuestion,
      context: {
        disease: context.currentCase?.disease,
        symptoms: context.currentCase?.symptoms ?? [],
        patientProfile: context.currentCase?.patientProfile ?? {},
      },
      currentCase: context.currentCase,
    }
  );
  console.log("Patient Response:", patientResponse);

  // 4) Post-Response Differential Update
  // Get updated reports array in case any were generated during this cycle
  const updatedReports = getAllReports();
  const { diagnosis: postResponseDifferentialDiagnosis } = await postJSON<{ diagnosis: any[] }>(
    "/api/learning/differential-diagnosis",
    {
      currentCase: context.currentCase,
      doctorQuestion,
      doctorThought,
      patientResponse,
      reports: updatedReports,
    }
  );
  console.log("Differential (post):", postResponseDifferentialDiagnosis);

  // 5) Next Doctor Question is deferred to the next cycle's step 1

  const frame: ShadowStateFrame = {
    id: uid(),
    type: "doctor-turn",
    timestamp: new Date().toISOString(),
    doctorQuestion,
    doctorThought,
    patientResponse,
    differentialDiagnosis: doctorDifferentialDiagnosis,
    postResponseDifferentialDiagnosis,
    generatedReports,
  };

  store.addState(frame);
  console.groupEnd();
  setIsAdvancing(false);
  return frame;
}


