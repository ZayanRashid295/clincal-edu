import { advanceState } from '@/shared/state/advanceState';
import { useShadowModeStore } from '@/shared/state/shadowModeStore';

describe('advanceState sequential pipeline', () => {
  beforeEach(() => {
    // reset store and mock fetch
    useShadowModeStore.getState().reset();
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/learning/doctor-question')) {
        return new Response(JSON.stringify({ question: 'Describe your chest pain.' }), { status: 200 });
      }
      if (url.includes('/api/learning/doctor-thought')) {
        return new Response(JSON.stringify({ thought: 'Consider cardiac ischemia. Recommend ECG and CBC.' }), { status: 200 });
      }
      if (url.includes('/api/learning/differential-diagnosis')) {
        return new Response(JSON.stringify({ differential: 'Angina vs GERD' }), { status: 200 });
      }
      if (url.includes('/api/learning/generate-report')) {
        return new Response(JSON.stringify({ reports: [ { type: 'ECG', summary: 'Sinus rhythm' }, { type: 'Blood Test', summary: 'CBC normal' } ] }), { status: 200 });
      }
      if (url.includes('/api/learning/patient-response')) {
        return new Response(JSON.stringify({ response: 'It radiates to my left arm.' }), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    }) as unknown as typeof fetch;
  });

  it('requests confirmation when doctor recommends reports, then generates and finalizes', async () => {
    const framePlaceholder = await advanceState({ currentCase: { disease: 'angina', symptoms: [], patientProfile: {} }, action: 'advanceCycle' });
    // Not added yet, pending tests should be set
    expect(useShadowModeStore.getState().pendingRecommendedTests).toEqual(['ECG', 'Blood Test']);
    expect(useShadowModeStore.getState().states.length).toBe(0);

    // Confirm generation
    await advanceState({ currentCase: { disease: 'angina' }, action: 'generateReports', payload: { tests: ['ECG', 'Blood Test'] } });
    const store = useShadowModeStore.getState();
    expect(store.pendingRecommendedTests).toBeNull();
    expect(store.states.length).toBe(1);
    const frame = store.states[0];
    expect(frame.doctorQuestion).toBeTruthy();
    expect(frame.doctorThought).toContain('Recommend ECG');
    expect(frame.generatedReports?.map(r => r.type)).toEqual(['ECG', 'Blood Test']);
    expect(frame.patientResponse).toBeTruthy();
    expect(frame.postResponseDifferentialDiagnosis).toBeTruthy();
  });

  it('skips report generation when finalized without reports', async () => {
    // doctor-thought will still recommend tests
    await advanceState({ currentCase: { disease: 'angina', symptoms: [], patientProfile: {} }, action: 'advanceCycle' });
    await advanceState({ currentCase: { disease: 'angina' }, action: 'finalizeWithoutReports' });
    const store = useShadowModeStore.getState();
    expect(store.states.length).toBe(1);
    expect(store.states[0].generatedReports?.length ?? 0).toBe(0);
  });

  it('replay next uses stored frame without new fetches', async () => {
    await advanceState({ currentCase: { disease: 'angina', symptoms: [], patientProfile: {} }, action: 'advanceCycle' });
    await advanceState({ currentCase: { disease: 'angina' }, action: 'finalizeWithoutReports' });
    const store = useShadowModeStore.getState();
    const prevFetch = fetch as unknown as any;
    (global.fetch as any) = jest.fn(() => prevFetch);
    // simulate next() call
    store.next();
    expect((global.fetch as any).mock.calls.length).toBe(0);
  });
});


