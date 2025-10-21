"use client";

import React, { useState, useEffect } from 'react';
import { useShadowModeStore, ReplayState } from '@/shared/state/shadowModeStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  ChevronLeft, 
  ChevronRight, 
  Play, 
  Pause, 
  RotateCcw,
  FileText,
  Brain,
  Stethoscope,
  User,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ReplayModeInterfaceProps {
  onExitReplay: () => void;
}

export default function ReplayModeInterface({ onExitReplay }: ReplayModeInterfaceProps) {
  const {
    replayStates,
    currentReplayStep,
    isReplayMode,
    nextReplayState,
    prevReplayState,
    getCurrentReplayState,
    getCurrentStateReports,
    exitReplayMode
  } = useShadowModeStore();

  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [autoPlaySpeed, setAutoPlaySpeed] = useState(3000); // 3 seconds

  const currentState = getCurrentReplayState();
  const currentReports = getCurrentStateReports();
  const canGoBack = currentReplayStep > 0;
  const canGoForward = currentReplayStep < replayStates.length - 1;

  // Auto-play functionality
  useEffect(() => {
    if (isAutoPlaying && canGoForward) {
      const timer = setTimeout(() => {
        nextReplayState();
      }, autoPlaySpeed);
      return () => clearTimeout(timer);
    } else if (isAutoPlaying && !canGoForward) {
      setIsAutoPlaying(false);
    }
  }, [isAutoPlaying, canGoForward, autoPlaySpeed, nextReplayState]);

  const handleAutoPlay = () => {
    setIsAutoPlaying(!isAutoPlaying);
  };

  const handleExitReplay = () => {
    exitReplayMode();
    onExitReplay();
  };

  const getStateIcon = (state: ReplayState) => {
    if (state.type === 'doctor-question') {
      return <Stethoscope className="w-5 h-5 text-blue-600" />;
    } else {
      return <User className="w-5 h-5 text-green-600" />;
    }
  };

  const getStateColor = (state: ReplayState) => {
    if (state.type === 'doctor-question') {
      return 'bg-blue-50 border-blue-200 text-blue-800';
    } else {
      return 'bg-green-50 border-green-200 text-green-800';
    }
  };

  if (!isReplayMode || !currentState) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Activity className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No replay states available</p>
          <Button onClick={handleExitReplay} className="mt-4">
            Exit Replay Mode
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with navigation controls */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-600 rounded-full flex items-center justify-center">
                <Play className="w-5 h-5 text-white" />
              </div>
              <div>
                <CardTitle className="text-xl">Replay Mode</CardTitle>
                <p className="text-sm text-gray-600">
                  State {currentReplayStep + 1} of {replayStates.length}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExitReplay}
                className="flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Exit Replay
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent>
          {/* Navigation Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={prevReplayState}
                disabled={!canGoBack}
                className="flex items-center gap-2"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={nextReplayState}
                disabled={!canGoForward}
                className="flex items-center gap-2"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant={isAutoPlaying ? "default" : "outline"}
                size="sm"
                onClick={handleAutoPlay}
                disabled={!canGoForward}
                className="flex items-center gap-2"
              >
                {isAutoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isAutoPlaying ? 'Pause' : 'Auto Play'}
              </Button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-purple-500 to-pink-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${((currentReplayStep + 1) / replayStates.length) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>Start</span>
              <span>End</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Current State Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentState.id}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.3 }}
        >
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                {getStateIcon(currentState)}
                <div>
                  <CardTitle className="text-lg">
                    {currentState.type === 'doctor-question' ? 'Doctor Question' : 'Patient Response'}
                  </CardTitle>
                  <p className="text-sm text-gray-600">
                    State {currentState.stateNumber} • {new Date(currentState.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Doctor Question */}
              {currentState.doctorQuestion && (
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Stethoscope className="w-4 h-4 text-blue-600" />
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100">Doctor's Question</h4>
                  </div>
                  <p className="text-blue-800 dark:text-blue-200">{currentState.doctorQuestion}</p>
                </div>
              )}

              {/* Doctor Thought */}
              {currentState.doctorThought && (
                <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Brain className="w-4 h-4 text-purple-600" />
                    <h4 className="font-semibold text-purple-900 dark:text-purple-100">Doctor's Clinical Reasoning</h4>
                  </div>
                  <p className="text-purple-800 dark:text-purple-200 italic">{currentState.doctorThought}</p>
                </div>
              )}

              {/* Patient Response */}
              {currentState.patientResponse && (
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <User className="w-4 h-4 text-green-600" />
                    <h4 className="font-semibold text-green-900 dark:text-green-100">Patient's Response</h4>
                  </div>
                  <p className="text-green-800 dark:text-green-200">{currentState.patientResponse}</p>
                </div>
              )}

              {/* Differential Diagnosis */}
              {(currentState.doctorDifferentialDiagnosis || currentState.postResponseDifferentialDiagnosis) && (
                <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Activity className="w-4 h-4 text-orange-600" />
                    <h4 className="font-semibold text-orange-900 dark:text-orange-100">Differential Diagnosis</h4>
                  </div>
                  
                  {currentState.doctorDifferentialDiagnosis && (
                    <div className="mb-3">
                      <h5 className="font-medium text-orange-800 dark:text-orange-200 mb-2">Pre-Response:</h5>
                      <div className="space-y-1">
                        {currentState.doctorDifferentialDiagnosis.map((diagnosis, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              {diagnosis.probability}%
                            </Badge>
                            <span className="text-sm text-orange-700 dark:text-orange-300">
                              {diagnosis.condition}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentState.postResponseDifferentialDiagnosis && (
                    <div>
                      <h5 className="font-medium text-orange-800 dark:text-orange-200 mb-2">Post-Response:</h5>
                      <div className="space-y-1">
                        {currentState.postResponseDifferentialDiagnosis.map((diagnosis, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              {diagnosis.probability}%
                            </Badge>
                            <span className="text-sm text-orange-700 dark:text-orange-300">
                              {diagnosis.condition}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Reports for this state */}
              {currentReports.length > 0 && (
                <div className="bg-gray-50 dark:bg-gray-900/20 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="w-4 h-4 text-gray-600" />
                    <h4 className="font-semibold text-gray-900 dark:text-gray-100">
                      Reports Generated in this State ({currentReports.length})
                    </h4>
                  </div>
                  <div className="space-y-2">
                    {currentReports.map((report, index) => (
                      <div key={index} className="bg-white dark:bg-gray-800 rounded border p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {report.type}
                          </span>
                          <Badge variant="secondary" className="text-xs">
                            {new Date(report.timestamp).toLocaleTimeString()}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                          {report.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
