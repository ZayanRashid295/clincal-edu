import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ShadowModeLearningInterface from '@/shared/components/shadow-mode/shadow-mode-learning-interface';
import { useShadowModeStore } from '@/shared/state/shadowModeStore';

describe('Shadow Mode UI controls', () => {
  beforeEach(() => {
    useShadowModeStore.getState().reset();
    (global.fetch as any) = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/learning/doctor-question')) return new Response(JSON.stringify({ question: 'Q1' }), { status: 200 });
      if (url.includes('/api/learning/doctor-thought')) return new Response(JSON.stringify({ thought: 'T1 recommend ECG' }), { status: 200 });
      if (url.includes('/api/learning/differential-diagnosis')) return new Response(JSON.stringify({ diagnosis: [{ condition: 'Test Condition', probability: 50, reason: 'Test reason', category: 'primary' }] }), { status: 200 });
      if (url.includes('/api/learning/generate-report')) return new Response(JSON.stringify({ reports: [ { type: 'ECG', summary: 'SR' } ] }), { status: 200 });
      if (url.includes('/api/learning/patient-response')) return new Response(JSON.stringify({ response: 'P1' }), { status: 200 });
      return new Response('Not found', { status: 404 });
    });
  });

  it('Next triggers orchestration and shows frame data after confirmation', async () => {
    render(<ShadowModeLearningInterface session={{} as any} onSessionUpdate={() => {}} medicalCase={{ disease: 'x' } as any} />);
    const nextBtn = screen.getByText('Next');
    fireEvent.click(nextBtn);
    // modal shows recommendation
    await screen.findByText(/Doctor recommends tests/i);
    const generateBtn = screen.getByText('Generate');
    fireEvent.click(generateBtn);
    await waitFor(() => expect(screen.getByText('Doctor Question')).toBeInTheDocument());
    expect(screen.getByText('Q1')).toBeInTheDocument();
    expect(screen.getByText('Doctor Thought')).toBeInTheDocument();
    expect(screen.getByText('Differential (pre-response)')).toBeInTheDocument();
    expect(screen.getByText('Patient Response')).toBeInTheDocument();
    expect(screen.getByText('Differential (post-response)')).toBeInTheDocument();
    expect(screen.getByText(/Reports/)).toBeInTheDocument();
  });
});



