"use client";

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  FileText, 
  Clock, 
  User, 
  CheckCircle, 
  Download, 
  Copy,
  Eye,
  EyeOff,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

interface GeneratedReport {
  id: string;
  reportType: string;
  reportContent: {
    findings?: string;
    impression?: string;
    recommendations?: string;
    report_type?: string;
    generated_at?: string;
    // New API format
    type?: string;
    summary?: string;
    fullReport?: string;
    timestamp?: string;
  };
  patientInfo: any;
  timestamp: string;
  doctorThoughtContext?: string;
}

interface AnimatedReportCardsProps {
  reports: GeneratedReport[];
  onContinueConversation: () => void;
  onReportAction?: (reportId: string, action: 'copy' | 'download') => void;
  isGenerating?: boolean;
  generationProgress?: { completed: number; total: number };
}

const getReportIcon = (reportType: string) => {
  if (!reportType || typeof reportType !== 'string') {
    console.warn('getReportIcon: Invalid reportType:', reportType);
    return '📋';
  }
  const type = reportType.toLowerCase();
  if (type.includes('ct') || type.includes('mri') || type.includes('x-ray')) return '🩻';
  if (type.includes('blood') || type.includes('lab')) return '🧪';
  if (type.includes('ecg') || type.includes('ekg')) return '❤️';
  if (type.includes('neuro')) return '🧠';
  return '📋';
};

const getReportColor = (reportType: string) => {
  if (!reportType || typeof reportType !== 'string') {
    console.warn('getReportColor: Invalid reportType:', reportType);
    return 'border-gray-200 bg-gray-50';
  }
  const type = reportType.toLowerCase();
  if (type.includes('ct') || type.includes('mri') || type.includes('x-ray')) return 'border-blue-200 bg-blue-50';
  if (type.includes('blood') || type.includes('lab')) return 'border-green-200 bg-green-50';
  if (type.includes('ecg') || type.includes('ekg')) return 'border-red-200 bg-red-50';
  if (type.includes('neuro')) return 'border-purple-200 bg-purple-50';
  return 'border-gray-200 bg-gray-50';
};

export function AnimatedReportCards({
  reports,
  onContinueConversation,
  onReportAction,
  isGenerating = false,
  generationProgress
}: AnimatedReportCardsProps) {
  const [expandedReports, setExpandedReports] = useState<Set<string>>(new Set());
  const [isSliding, setIsSliding] = useState(false);

  const toggleExpanded = (reportId: string) => {
    const newExpanded = new Set(expandedReports);
    if (newExpanded.has(reportId)) {
      newExpanded.delete(reportId);
    } else {
      newExpanded.add(reportId);
    }
    setExpandedReports(newExpanded);
  };

  const handleContinue = () => {
    setIsSliding(true);
    setTimeout(() => {
      onContinueConversation();
      setIsSliding(false);
    }, 500);
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const copyReport = (report: GeneratedReport) => {
    const reportType = report.type || report.reportType || 'Unknown Report';
    const reportId = report.id || `${report.type}-${report.timestamp}`;
    const reportText = `
${reportType} Report
Generated: ${formatTimestamp(report.timestamp)}
Patient: ${report.patientInfo?.name || 'Unknown'}

FINDINGS:
${report.reportContent?.findings || report.reportContent?.summary || report.summary || report.fullReport || 'No findings available'}

IMPRESSION:
${report.reportContent?.impression || report.reportContent?.summary || report.summary || 'No impression available'}

RECOMMENDATIONS:
${report.reportContent?.recommendations || 'Follow-up as clinically indicated'}
    `.trim();
    
    navigator.clipboard.writeText(reportText);
    onReportAction?.(reportId, 'copy');
  };

  const downloadReport = (report: GeneratedReport) => {
    const reportId = report.id || `${report.type}-${report.timestamp}`;
    onReportAction?.(reportId, 'download');
  };

  return (
    <div className="space-y-4">
      {/* Generation Progress */}
      {isGenerating && generationProgress && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-4"
        >
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            <div className="flex-1">
              <p className="font-medium text-gray-900">
                Generating Reports...
              </p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <motion.div
                  className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ 
                    width: `${(generationProgress.completed / generationProgress.total) * 100}%` 
                  }}
                  transition={{ duration: 0.5 }}
                />
              </div>
              <p className="text-sm text-gray-600 mt-1">
                {generationProgress.completed} of {generationProgress.total} reports completed
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Report Cards */}
      <AnimatePresence>
        {reports.map((report, index) => {
          const reportId = report.id || `${report.type}-${report.timestamp}-${index}`;
          const isExpanded = expandedReports.has(reportId);
          const reportType = report.type || report.reportType || 'Unknown Report';
          const icon = getReportIcon(reportType);
          const colorClass = getReportColor(reportType);
          
          return (
            <motion.div
              key={reportId}
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ 
                opacity: 1, 
                y: 0, 
                scale: 1,
                transition: { delay: index * 0.1 }
              }}
              exit={{ 
                opacity: 0, 
                y: -50, 
                scale: 0.95,
                transition: { duration: 0.3 }
              }}
              className={`transition-all duration-300 ${isSliding ? 'transform -translate-x-full opacity-0' : ''}`}
            >
              <Card className={`border-2 ${colorClass} hover:shadow-lg transition-all duration-200`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">{icon}</div>
                      <div>
                        <CardTitle className="text-lg font-semibold text-gray-900">
                          {reportType}
                        </CardTitle>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Clock className="w-3 h-3" />
                          {formatTimestamp(report.timestamp)}
                          <User className="w-3 h-3 ml-2" />
                          {report.patientInfo?.name || 'Unknown Patient'}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleExpanded(reportId)}
                        className="text-gray-600 hover:text-gray-900"
                      >
                        {isExpanded ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        {isExpanded ? 'Collapse' : 'Expand'}
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-0">
                  {isExpanded ? (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <ScrollArea className="h-80 w-full">
                        <div className="space-y-4 pr-4">
                          {/* Findings */}
                          <div>
                            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                              <FileText className="w-4 h-4" />
                              Clinical Findings
                            </h4>
                            <div className="bg-white border border-gray-200 rounded-lg p-3">
                              <div className="prose prose-sm max-w-none">
                                <ReactMarkdown>
                                  {report.reportContent?.findings || report.reportContent?.summary || report.summary || report.fullReport || 'No findings available'}
                                </ReactMarkdown>
                              </div>
                            </div>
                          </div>

                          {/* Impression */}
                          <div>
                            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                              <CheckCircle className="w-4 h-4" />
                              Clinical Impression
                            </h4>
                            <div className="bg-white border border-gray-200 rounded-lg p-3">
                              <div className="prose prose-sm max-w-none">
                                <ReactMarkdown>
                                  {report.reportContent?.impression || report.reportContent?.summary || report.summary || 'No impression available'}
                                </ReactMarkdown>
                              </div>
                            </div>
                          </div>

                          {/* Recommendations */}
                          <div>
                            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                              <CheckCircle className="w-4 h-4" />
                              Recommendations
                            </h4>
                            <div className="bg-white border border-gray-200 rounded-lg p-3">
                              <div className="prose prose-sm max-w-none">
                                <ReactMarkdown>
                                  {report.reportContent?.recommendations || 'Follow-up as clinically indicated'}
                                </ReactMarkdown>
                              </div>
                            </div>
                          </div>

                          {/* Doctor's Context */}
                          {report.doctorThoughtContext && (
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                              <h4 className="font-semibold text-blue-900 mb-2">
                                Doctor's Clinical Reasoning
                              </h4>
                              <p className="text-sm text-blue-800 italic">
                                "{report.doctorThoughtContext}"
                              </p>
                            </div>
                          )}
                        </div>
                      </ScrollArea>

                      {/* Action Buttons */}
                      <div className="flex items-center justify-between pt-4 border-t mt-4">
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyReport(report)}
                            className="flex items-center gap-2"
                          >
                            <Copy className="w-4 h-4" />
                            Copy
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => downloadReport(report)}
                            className="flex items-center gap-2"
                          >
                            <Download className="w-4 h-4" />
                            Download
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm text-gray-600 line-clamp-2">
                        <strong>Findings:</strong> {
                          (report.reportContent?.findings || report.reportContent?.summary || report.summary || report.fullReport || 'No findings available')
                            .substring(0, 150)
                        }...
                      </p>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          {report.reportContent?.report_type || report.reportContent?.type || reportType}
                        </Badge>
                        <span className="text-xs text-gray-500">
                          Click to expand for full report
                        </span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Continue Conversation Button */}
      {reports.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reports.length * 0.1 + 0.3 }}
          className="flex justify-center pt-6"
        >
          <Button
            onClick={handleContinue}
            disabled={isGenerating}
            className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold px-8 py-3 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <CheckCircle className="w-5 h-5 mr-2" />
            Continue Conversation
          </Button>
        </motion.div>
      )}
    </div>
  );
}

