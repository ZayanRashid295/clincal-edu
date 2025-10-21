import { useShadowModeStore } from '@/shared/state/shadowModeStore';

function makeFrame(i: number) {
  return {
    cycleId: `state-${i}`,
    timestamp: new Date().toISOString(),
    doctorQuestion: `Q${i}`,
    doctorThought: `T${i}`,
    doctorDifferentialDiagnosis: `D${i}`,
    patientResponse: `R${i}`,
    postResponseDifferentialDiagnosis: `PD${i}`,
    reports: [],
  };
}

describe('shadowModeStore navigation and persistence', () => {
  const realGetItem = window.localStorage.getItem;
  const realSetItem = window.localStorage.setItem;
  beforeEach(() => {
    useShadowModeStore.getState().reset();
    const mem: Record<string, string> = {};
    window.localStorage.getItem = (k: string) => mem[k] ?? null;
    window.localStorage.setItem = (k: string, v: string) => { mem[k] = v; };
  });
  afterEach(() => {
    window.localStorage.getItem = realGetItem;
    window.localStorage.setItem = realSetItem;
  });

  it('adds states and moves next/prev correctly', () => {
    const s = useShadowModeStore.getState();
    s.addState(makeFrame(1));
    s.addState(makeFrame(2));
    expect(useShadowModeStore.getState().states.length).toBe(2);
    expect(useShadowModeStore.getState().currentStep).toBe(1);
    s.prev();
    expect(useShadowModeStore.getState().currentStep).toBe(0);
    s.next();
    expect(useShadowModeStore.getState().currentStep).toBe(1);
  });

  it('persists and rehydrates reportCache and timeline', () => {
    const s = useShadowModeStore.getState();
    s.setReportInCache({ type: 'ECG', summary: 'SR' });
    s.addState(makeFrame(1));
    // simulate reload by reading back persisted state
    const storageKey = 'shadow-mode-store';
    const rawData = window.localStorage.getItem(storageKey);
    if (!rawData) {
      throw new Error('No persisted data found in localStorage');
    }
    const persisted = JSON.parse(rawData);
    // The zustand persist middleware wraps data in a state object
    const actualState = persisted.state || persisted;
    expect(actualState.states?.length).toBe(1);
    expect(actualState.reportCache?.ECG?.summary).toBe('SR');
  });
});
