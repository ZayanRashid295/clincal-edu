"use client"

import { useState, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { sampleCases } from "@/lib/data-models"
import { nurseReportService, NurseReportData } from "@/lib/nurse-report-service"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { 
  FileText,
  Stethoscope,
  User,
  Target,
  Activity,
  AlertTriangle,
  BookOpen,
  ArrowLeft,
  Home
} from "lucide-react"
import Link from "next/link"
import ReactMarkdown from "react-markdown"

export default function LearningNurseReportPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [medicalCase, setMedicalCase] = useState<any>(null)
  const [nurseReportData, setNurseReportData] = useState<NurseReportData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isStartingSession, setIsStartingSession] = useState(false)

  // Helper function to format text with proper line breaks
  const formatTextWithLineBreaks = (text: string) => {
    // Split by bullet points first, then handle each line
    return text
      .split('\n')
      .map(line => {
        // If line starts with bullet point, keep it as is
        if (line.trim().startsWith('•')) {
          return line.trim()
        }
        // For other lines, split by periods and rejoin with proper formatting
        return line
          .split('.')
          .map(sentence => sentence.trim())
          .filter(sentence => sentence.length > 0)
          .map((sentence, index, array) => {
            // Add period back if it's not the last sentence
            if (index < array.length - 1) {
              return sentence + '.'
            }
            return sentence
          })
          .join(' ')
      })
      .filter(line => line.length > 0)
      .join('\n')
  }

  useEffect(() => {
    const caseId = searchParams?.get('caseId')
    const generated = searchParams?.get('generated')
    
    if (!caseId) {
      setError("No case ID provided")
      setIsLoading(false)
      return
    }

    loadCase(caseId, generated === 'true')
  }, [searchParams])

  const loadCase = async (caseId: string, isGenerated: boolean) => {
    setIsLoading(true)
    setError(null)
    
    try {
      // First check if it's an existing case
      const existingCase = sampleCases.find((c) => c.id === caseId)
      if (existingCase) {
        setMedicalCase(existingCase)
        // Generate nurse report for existing case using API
        try {
          const response = await fetch('/api/nurse-report/generate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              medicalCase: existingCase,
              mode: "learning"
            })
          })
          
          if (response.ok) {
            const result = await response.json()
            setNurseReportData(result.nurseReport)
          } else {
            console.error("Error generating nurse report:", await response.text())
          }
        } catch (error) {
          console.error("Error generating nurse report:", error)
        }
        setIsLoading(false)
        return
      }

      // Check localStorage for generated cases
      if (isGenerated) {
        const generatedCaseData = localStorage.getItem('generatedCase')
        if (generatedCaseData) {
          try {
            const generatedCase = JSON.parse(generatedCaseData)
            if (generatedCase.id === caseId) {
              setMedicalCase(generatedCase)
              // Generate nurse report for generated case using API
              try {
                const response = await fetch('/api/nurse-report/generate', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    medicalCase: generatedCase,
                    mode: "learning"
                  })
                })
                
                if (response.ok) {
                  const result = await response.json()
                  setNurseReportData(result.nurseReport)
                } else {
                  console.error("Error generating nurse report:", await response.text())
                }
              } catch (error) {
                console.error("Error generating nurse report:", error)
              }
              setIsLoading(false)
              return
            }
          } catch (parseError) {
            console.error("Error parsing generated case:", parseError)
          }
        }
      }

      // If not found, try to fetch from API
      const response = await fetch(`/api/cases/${caseId}`)
      if (response.ok) {
        const caseData = await response.json()
        setMedicalCase(caseData)
      } else {
        setError("Case not found")
      }
    } catch (err) {
      console.error("Error loading case:", err)
      setError("Failed to load case")
    } finally {
      setIsLoading(false)
    }
  }

  const handleStartCase = () => {
    if (medicalCase && !isStartingSession) {
      setIsStartingSession(true)
      router.push(`/learn/${medicalCase.id}`)
    }
  }

  const handleBackToLearning = () => {
    router.push('/learning-mode')
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading nurse report...</p>
        </div>
      </div>
    )
  }

  if (error || !medicalCase) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Case Not Found</h1>
          <p className="text-gray-600 mb-6">{error || "The requested case could not be found."}</p>
          <div className="space-x-4">
            <Button onClick={handleBackToLearning} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Shadow Mode
            </Button>
            <Link href="/dashboard">
              <Button>
                <Home className="h-4 w-4 mr-2" />
                Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={handleBackToLearning}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Shadow Mode
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Nurse Report</h1>
              <p className="text-sm text-gray-600">Initial Patient Assessment</p>
            </div>
          </div>
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
            Shadow Mode
          </Badge>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Card className="shadow-lg">
          <CardHeader className="bg-gradient-to-r from-green-50 to-teal-50 border-b">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <FileText className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <CardTitle className="text-2xl text-gray-900">{medicalCase.title}</CardTitle>
                  <CardDescription className="text-gray-600">Shadow Mode - Nurse Report</CardDescription>
                </div>
              </div>
              <Badge variant="outline" className="bg-white text-green-700 border-green-200">
                {medicalCase.difficulty}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {/* Case Overview */}
            <div className="bg-gray-50 rounded-lg p-6">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Stethoscope className="h-5 w-5 text-green-600" />
                Case Overview
              </h3>
              <div className="grid grid-cols-2 gap-6 text-sm">
                <div>
                  <span className="text-gray-600">Chief Complaint:</span>
                  <div 
                    className="font-medium text-gray-900 prose prose-sm max-w-none mt-1 break-words"
                    style={{ 
                      wordWrap: 'break-word', 
                      overflowWrap: 'break-word', 
                      hyphens: 'auto', 
                      maxWidth: '100%', 
                      overflow: 'hidden',
                      whiteSpace: 'normal'
                    }}
                  >
                    <ReactMarkdown
                      components={{
                        p: ({ children }) => <p className="mb-0 break-words hyphens-auto">{children}</p>,
                        strong: ({ children }) => <strong className="font-semibold break-words hyphens-auto">{children}</strong>,
                        em: ({ children }) => <em className="italic break-words hyphens-auto">{children}</em>,
                        code: ({ children }) => <code className="bg-gray-100 px-1 py-0.5 rounded text-xs font-mono break-words hyphens-auto">{children}</code>
                      }}
                    >
                      {medicalCase.symptoms[0]}
                    </ReactMarkdown>
                  </div>
                </div>
                <div>
                  <span className="text-gray-600">Specialty:</span>
                  <p className="font-medium text-gray-900">{medicalCase.specialty}</p>
                </div>
                <div>
                  <span className="text-gray-600">Case Complexity:</span>
                  <p className="font-medium text-gray-900 capitalize">{medicalCase.difficulty}</p>
                </div>
                <div>
                  <span className="text-gray-600">Estimated Duration:</span>
                  <p className="font-medium text-gray-900">
                    ~{medicalCase.difficulty === 'beginner' ? '20' : medicalCase.difficulty === 'intermediate' ? '30' : '45'} min
                  </p>
                </div>
              </div>
            </div>

            {/* Patient Profile */}
            <div className="bg-green-50 rounded-lg p-6">
              <h3 className="font-semibold text-green-900 mb-4 flex items-center gap-2">
                <User className="h-5 w-5" />
                Patient Profile
              </h3>
              <div className="grid grid-cols-2 gap-6 text-sm">
                <div>
                  <span className="text-green-700">Name:</span>
                  <p className="font-medium text-green-900">{medicalCase.patientProfile.name}</p>
                </div>
                <div>
                  <span className="text-green-700">Age:</span>
                  <p className="font-medium text-green-900">{medicalCase.patientProfile.age} years old</p>
                </div>
                <div>
                  <span className="text-green-700">Gender:</span>
                  <p className="font-medium text-green-900">{medicalCase.patientProfile.gender}</p>
                </div>
                <div>
                  <span className="text-green-700">Occupation:</span>
                  <p className="font-medium text-green-900">{medicalCase.patientProfile.occupation}</p>
                </div>
              </div>
            </div>

            {/* Presenting Symptoms */}
            <div className="bg-orange-50 rounded-lg p-6">
              <h3 className="font-semibold text-orange-900 mb-4 flex items-center gap-2">
                <Target className="h-5 w-5" />
                Presenting Symptoms
              </h3>
              <div className="space-y-3">
                <div className="text-sm">
                  <span className="text-orange-700">Primary Complaint:</span>
                  <div 
                    className="font-medium text-orange-900 prose prose-sm max-w-none mt-1 break-words"
                    style={{ 
                      wordWrap: 'break-word', 
                      overflowWrap: 'break-word', 
                      hyphens: 'auto', 
                      maxWidth: '100%', 
                      overflow: 'hidden',
                      whiteSpace: 'normal'
                    }}
                  >
                    <ReactMarkdown
                      components={{
                        p: ({ children }) => <p className="mb-0 break-words hyphens-auto">{children}</p>,
                        strong: ({ children }) => <strong className="font-semibold break-words hyphens-auto">{children}</strong>,
                        em: ({ children }) => <em className="italic break-words hyphens-auto">{children}</em>,
                        code: ({ children }) => <code className="bg-orange-100 px-1 py-0.5 rounded text-xs font-mono break-words hyphens-auto">{children}</code>
                      }}
                    >
                      {medicalCase.symptoms[0]}
                    </ReactMarkdown>
                  </div>
                </div>
                <div className="text-sm">
                  <span className="text-orange-700">Additional Symptoms:</span>
                  <div 
                    className="flex flex-col gap-2 mt-2"
                    style={{ 
                      wordWrap: 'break-word', 
                      overflowWrap: 'break-word', 
                      hyphens: 'auto', 
                      maxWidth: '100%', 
                      overflow: 'hidden',
                      whiteSpace: 'normal'
                    }}
                  >
                    {Array.isArray(medicalCase.symptoms) ? medicalCase.symptoms.slice(1).map((symptom: string, index: number) => (
                      <Badge 
                        key={index} 
                        variant="outline" 
                        className="text-xs bg-orange-100 text-orange-800 border-orange-200 w-full break-words hyphens-auto overflow-hidden"
                        style={{ 
                          wordWrap: 'break-word', 
                          overflowWrap: 'break-word', 
                          hyphens: 'auto', 
                          maxWidth: '100%', 
                          overflow: 'hidden',
                          whiteSpace: 'normal'
                        }}
                      >
                        <div className="prose prose-xs max-w-none w-full">
                          <ReactMarkdown
                            components={{
                              p: ({ children }) => <span className="mb-0 break-words hyphens-auto">{children}</span>,
                              strong: ({ children }) => <strong className="font-semibold break-words hyphens-auto">{children}</strong>,
                              em: ({ children }) => <em className="italic break-words hyphens-auto">{children}</em>
                            }}
                          >
                        {symptom}
                          </ReactMarkdown>
                        </div>
                      </Badge>
                    )) : (
                      <Badge 
                        variant="outline" 
                        className="text-xs bg-orange-100 text-orange-800 border-orange-200 w-full break-words hyphens-auto overflow-hidden"
                        style={{ 
                          wordWrap: 'break-word', 
                          overflowWrap: 'break-word', 
                          hyphens: 'auto', 
                          maxWidth: '100%', 
                          overflow: 'hidden',
                          whiteSpace: 'normal',
                          wordBreak: 'break-word',
                          lineHeight: '1.5'
                        }}
                      >
                        Additional symptoms
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Clinical Notes */}
            <div className="bg-blue-50 rounded-lg p-6">
              <h3 className="font-semibold text-blue-900 mb-4 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Clinical Notes
              </h3>
              <div 
                className="text-sm text-blue-800 space-y-2 prose prose-sm max-w-none w-full"
                style={{ 
                  wordWrap: 'break-word', 
                  overflowWrap: 'break-word', 
                  hyphens: 'auto', 
                  maxWidth: '100%', 
                  overflow: 'hidden',
                  whiteSpace: 'normal',
                  wordBreak: 'break-word',
                  lineHeight: '1.5'
                }}
              >
                <div className="space-y-1">
                  {formatTextWithLineBreaks(nurseReportData?.clinicalNotes || `• Patient arrived via ${medicalCase.caseType === 'emergency' ? 'emergency department' : 'outpatient clinic'}
• Initial assessment completed by nursing staff
• Patient is alert and oriented x3 (person, place, time)
• Vital signs: BP 120/80, HR 72, RR 16, Temp 98.6°F
• No immediate life-threatening conditions observed
• Patient appears comfortable at rest
• Ready for physician evaluation`).split('\n').map((line, index) => (
                    <div key={index} className="break-words hyphens-auto w-full" style={{ wordWrap: 'break-word', overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Initial Assessment */}
            <div className="bg-teal-50 rounded-lg p-6">
              <h3 className="font-semibold text-teal-900 mb-4 flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Initial Assessment
              </h3>
              <div 
                className="text-sm text-teal-800 space-y-2 prose prose-sm max-w-none w-full"
                style={{ 
                  wordWrap: 'break-word', 
                  overflowWrap: 'break-word', 
                  hyphens: 'auto', 
                  maxWidth: '100%', 
                  overflow: 'hidden',
                  whiteSpace: 'normal',
                  wordBreak: 'break-word',
                  lineHeight: '1.5'
                }}
              >
                <div className="space-y-1">
                  {formatTextWithLineBreaks(nurseReportData?.initialAssessment || `• Patient reports ${Array.isArray(medicalCase.symptoms) && medicalCase.symptoms.length > 0 ? medicalCase.symptoms[0].toLowerCase() : 'symptoms'}
• Onset: ${medicalCase.difficulty === 'beginner' ? 'Gradual' : medicalCase.difficulty === 'intermediate' ? 'Subacute' : 'Variable'} presentation
• Severity: ${medicalCase.difficulty === 'beginner' ? 'Mild to moderate' : medicalCase.difficulty === 'intermediate' ? 'Moderate' : 'Moderate to severe'}
• Associated symptoms: ${Array.isArray(medicalCase.symptoms) ? medicalCase.symptoms.slice(1, 3).join(', ') : 'Various symptoms'}
• No known drug allergies
• Previous medical history: ${medicalCase.difficulty === 'beginner' ? 'Unremarkable' : 'Requires further evaluation'}`).split('\n').map((line, index) => (
                    <div key={index} className="break-words hyphens-auto w-full" style={{ wordWrap: 'break-word', overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Learning Mode Specific Notes */}
            <div className="bg-purple-50 rounded-lg p-6">
              <h3 className="font-semibold text-purple-900 mb-4 flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Shadow Mode Guidelines
              </h3>
              <div className="text-sm text-purple-800 space-y-2 prose prose-sm max-w-none">
                <div className="space-y-1">
                  {formatTextWithLineBreaks(nurseReportData?.practiceGuidelines || `• This is a guided learning session with educational support
• Take time to think through your clinical reasoning process
• Ask questions systematically and build your knowledge
• Receive real-time feedback and educational insights
• Learn from each interaction and improve your skills
• Focus on understanding the underlying medical concepts
• Use this opportunity to develop your diagnostic approach`).split('\n').map((line, index) => (
                    <div key={index} className="break-words hyphens-auto w-full" style={{ wordWrap: 'break-word', overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Learning Objectives */}
            <div className="bg-indigo-50 rounded-lg p-6">
              <h3 className="font-semibold text-indigo-900 mb-4 flex items-center gap-2">
                <Target className="h-5 w-5" />
                Learning Objectives
              </h3>
              <div className="text-sm text-indigo-800 space-y-2 prose prose-sm max-w-none">
                <ReactMarkdown
                  components={{
                    p: ({ children }) => <p className="mb-1">{children}</p>,
                    strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                    em: ({ children }) => <em className="italic">{children}</em>,
                    code: ({ children }) => <code className="bg-indigo-100 px-1 py-0.5 rounded text-xs font-mono">{children}</code>,
                    ul: ({ children }) => <ul className="list-disc list-inside ml-2">{children}</ul>,
                    ol: ({ children }) => <ol className="list-decimal list-inside ml-2">{children}</ol>,
                    li: ({ children }) => <li className="mb-1">{children}</li>
                  }}
                >
                  {`• Develop systematic approach to patient history taking
• Practice clinical reasoning and differential diagnosis
• Improve patient communication and interview skills
• Learn to identify key symptoms and their clinical significance
• Understand the importance of thorough medical history
• Build confidence in clinical decision-making`}
                </ReactMarkdown>
              </div>
            </div>

            {/* Action Button */}
            <div className="pt-6 border-t">
              <Button 
                onClick={handleStartCase}
                disabled={isStartingSession}
                className="w-full bg-gradient-to-r from-green-500 to-teal-600 hover:from-green-600 hover:to-teal-700 text-white py-4 text-lg disabled:opacity-70"
              >
                {isStartingSession ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Starting Shadow Session...
                  </>
                ) : (
                  <>
                    <Stethoscope className="h-5 w-5 mr-2" />
                    Begin Shadow Session
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
