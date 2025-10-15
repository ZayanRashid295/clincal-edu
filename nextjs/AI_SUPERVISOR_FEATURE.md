# AI Supervisor Feature for Shadow Mode

## Overview

The AI Supervisor is an intelligent monitoring system that operates in shadow mode during medical training conversations. It evaluates questions from both AI doctors and students to ensure they follow proper clinical practices and maintain relevance to the medical case.

## Features

### 1. Real-time Monitoring
- Monitors all questions asked by AI doctors and students
- Evaluates clinical appropriateness and relevance
- Provides immediate feedback when issues are detected

### 2. Intervention System
- Automatically detects inappropriate or irrelevant questions
- Provides specific reasons for interventions
- Offers recommendations for better clinical practice

### 3. Visual Indicators
- Red intervention panels appear below problematic messages
- Clear visual distinction between normal and flagged content
- Real-time status indicators in the UI

## How It Works

### AI Supervisor Evaluation Process

1. **Question Analysis**: Every question is analyzed for:
   - Clinical relevance
   - Appropriateness for the context
   - Adherence to medical interview best practices
   - Logical flow in the conversation

2. **Intervention Criteria**: The supervisor intervenes when:
   - Questions are irrelevant to the medical case
   - Questions demonstrate poor clinical reasoning
   - Questions are inappropriate for the clinical context
   - Questions don't follow logical interview flow

3. **Feedback Generation**: When intervention is needed:
   - Specific reason for the intervention is provided
   - Constructive recommendations are given
   - Alternative approaches are suggested

### Technical Implementation

#### Backend Components

1. **AI Service Enhancement** (`src/lib/ai-service.ts`)
   - `evaluateDoctorQuestion()`: Evaluates AI doctor questions
   - `evaluateStudentQuestion()`: Evaluates student questions
   - Uses GPT-4o-mini for intelligent evaluation

2. **API Endpoint** (`src/app/api/learning/ai-supervisor/route.ts`)
   - Handles evaluation requests
   - Returns intervention recommendations
   - Manages error handling and fallbacks

#### Frontend Components

1. **Shadow Mode Interface** (`src/shared/components/shadow-mode/shadow-mode-learning-interface.tsx`)
   - AI Supervisor toggle controls
   - Real-time intervention display
   - Visual feedback system

2. **UI Features**
   - Supervisor status indicator
   - Intervention counter
   - Real-time evaluation status
   - Historical intervention log

## Usage

### Enabling/Disabling AI Supervisor

1. Click the "AI Supervisor" button in the header
2. Toggle between "Active" and "Inactive" states
3. Status is indicated by button color and badge

### Monitoring Interventions

1. **Real-time Display**: Interventions appear immediately below flagged messages
2. **Supervisor Panel**: Shows intervention count and recent issues
3. **Visual Indicators**: Red panels with shield icons indicate problems

### Understanding Interventions

Each intervention includes:
- **Issue**: Specific problem identified
- **Recommendation**: Suggested improvement
- **Timestamp**: When the intervention occurred
- **Role**: Whether it was a doctor or student question

## Configuration

### Environment Variables

Ensure you have the OpenAI API key configured:
```bash
OPENAI_API_KEY=your_api_key_here
```

### Fallback Behavior

If the AI supervisor is unavailable:
- Basic pattern matching for obviously inappropriate content
- Graceful degradation without breaking the interface
- Clear error messages for configuration issues

## Benefits

1. **Educational Value**: Students learn from real-time feedback
2. **Quality Assurance**: Ensures conversations maintain clinical standards
3. **Learning Enhancement**: Provides immediate guidance for improvement
4. **Consistency**: Maintains high standards across all training sessions

## Future Enhancements

- Customizable intervention criteria
- Learning analytics and reporting
- Integration with assessment systems
- Advanced clinical reasoning evaluation
- Multi-language support

## Troubleshooting

### Common Issues

1. **API Key Missing**: Ensure OpenAI API key is configured
2. **No Interventions**: Check if supervisor is enabled
3. **Evaluation Errors**: Verify network connectivity and API limits

### Debug Information

- Check browser console for evaluation logs
- Monitor network requests to `/api/learning/ai-supervisor`
- Verify AI supervisor status in the UI panel

