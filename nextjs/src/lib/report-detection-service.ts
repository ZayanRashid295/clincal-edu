"use client";

export interface DetectedTest {
  type: string;
  category: 'imaging' | 'lab' | 'special' | 'other';
  confidence: number;
  originalText: string;
}

export interface ReportDetectionResult {
  detectedTests: DetectedTest[];
  hasRecommendations: boolean;
  triggerText: string;
}

class ReportDetectionService {
  private testPatterns = {
    imaging: [
      { pattern: /\b(?:CT|CAT)\s+scan\b/i, type: 'CT Scan' },
      { pattern: /\bMRI\s+(?:scan|imaging)\b/i, type: 'MRI' },
      { pattern: /\bX-?ray\b/i, type: 'X-Ray' },
      { pattern: /\bchest\s+X-?ray\b/i, type: 'Chest X-Ray' },
      { pattern: /\bultrasound\b/i, type: 'Ultrasound' },
      { pattern: /\bradiology\s+(?:report|study|exam)\b/i, type: 'Radiology Report' },
      { pattern: /\bimaging\s+(?:studies|tests)\b/i, type: 'Imaging Studies' },
      { pattern: /\bPET\s+scan\b/i, type: 'PET Scan' },
      { pattern: /\bMammogram\b/i, type: 'Mammogram' },
      { pattern: /\bBone\s+scan\b/i, type: 'Bone Scan' },
    ],
    lab: [
      { pattern: /\b(?:blood\s+)?test\b/i, type: 'Blood Test' },
      { pattern: /\bCBC\b/i, type: 'Complete Blood Count (CBC)' },
      { pattern: /\bcomplete\s+blood\s+count\b/i, type: 'Complete Blood Count (CBC)' },
      { pattern: /\bBMP\b/i, type: 'Basic Metabolic Panel' },
      { pattern: /\bCMP\b/i, type: 'Comprehensive Metabolic Panel' },
      { pattern: /\bmetabolic\s+panel\b/i, type: 'Metabolic Panel' },
      { pattern: /\bthorough\s+workup\b/i, type: 'Comprehensive Lab Workup' },
      { pattern: /\blab\s+(?:tests|workup)\b/i, type: 'Laboratory Tests' },
      { pattern: /\burinalysis\b/i, type: 'Urinalysis' },
      { pattern: /\b(?:liver|hepatic)\s+function\s+test\b/i, type: 'Liver Function Test' },
      { pattern: /\b(?:kidney|renal)\s+function\s+test\b/i, type: 'Kidney Function Test' },
      { pattern: /\bthyroid\s+(?:function\s+)?test\b/i, type: 'Thyroid Function Test' },
      { pattern: /\bglucose\s+(?:test|level)\b/i, type: 'Glucose Test' },
      { pattern: /\bcholesterol\s+(?:test|panel)\b/i, type: 'Cholesterol Panel' },
      { pattern: /\bcoagulation\s+(?:test|panel)\b/i, type: 'Coagulation Panel' },
      { pattern: /\bsputum\s+culture\b/i, type: 'Sputum Culture' },
    ],
    special: [
      { pattern: /\b(?:neurological|neuro)\s+(?:exam|assessment|evaluation)\b/i, type: 'Neurological Exam' },
      { pattern: /\bECG\b/i, type: 'Electrocardiogram (ECG)' },
      { pattern: /\bEKG\b/i, type: 'Electrocardiogram (EKG)' },
      { pattern: /\bEEG\b/i, type: 'Electroencephalogram (EEG)' },
      { pattern: /\bpathology\s+(?:report|study)\b/i, type: 'Pathology Report' },
      { pattern: /\bendoscopy\b/i, type: 'Endoscopy' },
      { pattern: /\bcolonoscopy\b/i, type: 'Colonoscopy' },
      { pattern: /\b(?:pulmonary|lung)\s+function\s+test\b/i, type: 'Pulmonary Function Test' },
      { pattern: /\bpulmonary\s+function\s+tests\b/i, type: 'Pulmonary Function Tests' },
      { pattern: /\b(?:cardiac|stress)\s+test\b/i, type: 'Cardiac Stress Test' },
      { pattern: /\b(?:cardiac\s+)?troponin\b/i, type: 'Cardiac Troponin' },
      { pattern: /\bcardiac\s+biomarkers\b/i, type: 'Cardiac Biomarkers' },
      { pattern: /\bcardiac\s+enzymes\b/i, type: 'Cardiac Enzymes' },
      { pattern: /\b(?:allergy|skin)\s+test\b/i, type: 'Allergy Test' },
    ],
    other: [
      { pattern: /\b(?:biopsy|tissue\s+sample)\b/i, type: 'Biopsy' },
      { pattern: /\b(?:culture|microbiology)\s+(?:test|study)\b/i, type: 'Microbiology Culture' },
      { pattern: /\b(?:genetic|DNA)\s+test\b/i, type: 'Genetic Test' },
      { pattern: /\b(?:drug|medication)\s+level\b/i, type: 'Drug Level Test' },
    ]
  };

  private recommendationTriggers = [
    /\b(?:recommend|suggest|order|request|need|require|indicate|warrant)\b/i,
    /\b(?:should|must|ought\s+to|would\s+benefit\s+from)\b/i,
    /\b(?:consider|evaluate|assess|investigate)\b/i,
    /\b(?:rule\s+out|exclude|confirm|diagnose)\b/i,
    /\b(?:will\s+consider|will\s+order|will\s+request)\b/i,
    /\b(?:important\s+to|essential\s+to|necessary\s+to)\b/i,
    /\b(?:guide\s+further|further\s+evaluation)\b/i,
    /\b(?:thorough\s+workup|comprehensive\s+workup)\b/i,
    /suggestedtests?:/i, // Add this for the new format
  ];

  /**
   * Analyze doctor's thought process for test recommendations
   */
  analyzeDoctorThought(thoughtText: string, debug: boolean = false): ReportDetectionResult {
    if (!thoughtText || thoughtText.trim().length === 0) {
      if (debug) console.log("🔍 [DETECTION DEBUG] Empty thought text");
      return {
        detectedTests: [],
        hasRecommendations: false,
        triggerText: ''
      };
    }

    const detectedTests: DetectedTest[] = [];
    const normalizedText = thoughtText.toLowerCase();

    if (debug) console.log("🔍 [DETECTION DEBUG] Analyzing text:", thoughtText);

    // Check if the text contains recommendation language
    const hasRecommendationLanguage = this.recommendationTriggers.some(trigger => 
      trigger.test(thoughtText)
    );

    if (debug) console.log("🔍 [DETECTION DEBUG] Has recommendation language:", hasRecommendationLanguage);

    if (!hasRecommendationLanguage) {
      if (debug) console.log("🔍 [DETECTION DEBUG] No recommendation language found");
      return {
        detectedTests: [],
        hasRecommendations: false,
        triggerText: ''
      };
    }

    // Scan for test patterns in each category
    Object.entries(this.testPatterns).forEach(([category, patterns]) => {
      patterns.forEach(({ pattern, type }) => {
        const matches = thoughtText.match(new RegExp(pattern.source, 'gi'));
        if (matches && matches.length > 0) {
          matches.forEach(match => {
            // Calculate confidence based on context and specificity
            const confidence = this.calculateConfidence(match, thoughtText, category as any);
            
            detectedTests.push({
              type,
              category: category as any,
              confidence,
              originalText: match
            });
          });
        }
      });
    });

    // Remove duplicates and sort by confidence
    const uniqueTests = this.removeDuplicateTests(detectedTests);
    const sortedTests = uniqueTests.sort((a, b) => b.confidence - a.confidence);

    return {
      detectedTests: sortedTests,
      hasRecommendations: sortedTests.length > 0,
      triggerText: thoughtText
    };
  }

  /**
   * Calculate confidence score for a detected test
   */
  private calculateConfidence(match: string, fullText: string, category: string): number {
    let confidence = 0.6; // Increased base confidence

    // Higher confidence for more specific terms
    if (match.length > 10) confidence += 0.2;
    if (match.includes('scan') || match.includes('test')) confidence += 0.15;

    // Context-based confidence adjustments
    const contextWords = {
      high: ['urgent', 'immediate', 'critical', 'necessary', 'essential', 'important', 'thorough', 'comprehensive'],
      medium: ['recommend', 'suggest', 'consider', 'evaluate', 'order', 'will consider', 'will order'],
      low: ['might', 'could', 'possibly', 'perhaps']
    };

    const lowerText = fullText.toLowerCase();
    
    if (contextWords.high.some(word => lowerText.includes(word))) {
      confidence += 0.3;
    } else if (contextWords.medium.some(word => lowerText.includes(word))) {
      confidence += 0.2; // Increased from 0.1
    } else if (contextWords.low.some(word => lowerText.includes(word))) {
      confidence -= 0.05; // Reduced penalty
    }

    // Category-specific adjustments
    if (category === 'imaging') confidence += 0.1;
    if (category === 'lab') confidence += 0.1; // Increased from 0.05
    if (category === 'special') confidence += 0.1;

    return Math.min(Math.max(confidence, 0), 1);
  }

  /**
   * Remove duplicate tests and merge similar ones
   */
  private removeDuplicateTests(tests: DetectedTest[]): DetectedTest[] {
    const seen = new Set<string>();
    const unique: DetectedTest[] = [];

    tests.forEach(test => {
      const key = `${test.type}-${test.category}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(test);
      } else {
        // If duplicate, keep the one with higher confidence
        const existingIndex = unique.findIndex(t => 
          t.type === test.type && t.category === test.category
        );
        if (existingIndex !== -1 && test.confidence > unique[existingIndex].confidence) {
          unique[existingIndex] = test;
        }
      }
    });

    return unique;
  }

  /**
   * Get test category icon
   */
  getTestCategoryIcon(category: string): string {
    const icons = {
      imaging: '🩻',
      lab: '🧪',
      special: '🔬',
      other: '📋'
    };
    return icons[category as keyof typeof icons] || '📋';
  }

  /**
   * Get test category color
   */
  getTestCategoryColor(category: string): string {
    const colors = {
      imaging: 'text-blue-600',
      lab: 'text-green-600',
      special: 'text-purple-600',
      other: 'text-gray-600'
    };
    return colors[category as keyof typeof colors] || 'text-gray-600';
  }
}

export const reportDetectionService = new ReportDetectionService();
