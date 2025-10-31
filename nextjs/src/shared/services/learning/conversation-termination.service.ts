export interface TerminationDecision {
  shouldTerminate: boolean;
  diagnosticClarity: "insufficient" | "sufficient" | "complete";
  reasoning: string;
  confidence: number;
}

export class ConversationTerminationService {
  async shouldTerminateConversation(
    context: any
  ): Promise<TerminationDecision> {
    try {
      // Call the API route instead of using AI SDK directly (which requires server-side API key)
      const response = await fetch('/api/learning/check-termination', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          caseId: context.caseId,
          disease: context.disease,
          symptoms: context.symptoms,
          patientProfile: context.patientProfile,
          conversationHistory: context.conversationHistory,
          nurseReport: context.nurseReport,
          mode: context.mode,
          isFollowUp: context.isFollowUp
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to check conversation termination');
      }

      const data = await response.json();
      
      if (data.success) {
        console.log('✅ [TERMINATION SERVICE] Received decision:', data);
        return {
          shouldTerminate: data.shouldTerminate,
          diagnosticClarity: data.diagnosticClarity,
          reasoning: data.reasoning,
          confidence: data.confidence
        };
      } else {
        throw new Error('API returned unsuccessful response');
      }
    } catch (error) {
      console.error('❌ [TERMINATION SERVICE] Error:', error);
      
      // Fallback to conservative estimate - don't terminate prematurely
      const conversationLength = context.conversationHistory?.length || 0;
      return {
        shouldTerminate: false,
        diagnosticClarity: "insufficient",
        reasoning: `AI evaluation failed - continuing conversation (${conversationLength} exchanges so far)`,
        confidence: 0.5,
      };
    }
  }
}

export const conversationTerminationService =
  new ConversationTerminationService();
