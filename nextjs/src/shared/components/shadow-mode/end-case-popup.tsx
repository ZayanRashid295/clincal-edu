"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, CheckCircle, X } from "lucide-react";

interface EndCasePopupProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  caseTitle?: string;
}

export default function EndCasePopup({
  isOpen,
  onClose,
  onConfirm,
  caseTitle,
}: EndCasePopupProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <Card className="w-full max-w-md mx-4">
        <CardHeader className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="h-8 w-8 text-red-600" />
          </div>
          <CardTitle className="text-xl font-semibold text-gray-900">
            End Current Case?
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center">
            <p className="text-gray-600 mb-4">
              Are you sure you want to end the current case? This action will save your progress and return you to the dashboard.
            </p>
            
            {caseTitle && (
              <div className="bg-gray-50 rounded-lg p-4 mb-4">
                <h4 className="font-semibold text-gray-900 mb-2">Current Case:</h4>
                <p className="text-sm text-gray-600">{caseTitle}</p>
              </div>
            )}

            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
              <p className="text-sm text-amber-800">
                <strong>Note:</strong> Your progress will be saved and you can return to this case later from the dashboard.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              onClick={onClose}
              variant="outline"
              className="flex-1 flex items-center gap-2"
            >
              <X className="h-4 w-4" />
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              className="flex-1 flex items-center gap-2 bg-red-600 hover:bg-red-700"
            >
              <CheckCircle className="h-4 w-4" />
              End Case
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}








