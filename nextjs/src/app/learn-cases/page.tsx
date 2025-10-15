"use client"

import { useState, useEffect } from "react"
import { sampleCases } from "@/lib/data-models"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { 
  Brain, 
  User, 
  Clock, 
  Target, 
  Activity, 
  Stethoscope, 
  FileText, 
  Sparkles,
  ArrowLeft,
  ChevronRight,
  Home,
  Users,
  Calendar,
  Briefcase,
  BookOpen,
  GraduationCap,
  Lightbulb,
  TrendingUp,
  Star,
  CheckCircle,
  Zap,
  Heart,
  Shield
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

export default function LearnCasesPage() {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<'landing' | 'generate' | 'select'>('landing')
  const [isGeneratingCase, setIsGeneratingCase] = useState(false)
  
  // Case generation form state
  const [caseFormData, setCaseFormData] = useState({
    specialty: "random",
    difficultyLevel: "intermediate",
    rareCase: false,
    caseType: "any"
  })

  // Check for generated case data from chatbot
  useEffect(() => {
    const generatedCaseData = sessionStorage.getItem('currentCase')
    if (generatedCaseData) {
      try {
        const caseData = JSON.parse(generatedCaseData)
        console.log('Found generated case data:', caseData)
        
        // Store in localStorage for the learning session
        localStorage.setItem('generatedCase', generatedCaseData)
        
        // Clear sessionStorage
        sessionStorage.removeItem('currentCase')
        
        // Redirect directly to the learning conversation interface with the generated case
        router.push(`/learn/${caseData.id}?generated=true`)
      } catch (error) {
        console.error('Error parsing generated case data:', error)
        sessionStorage.removeItem('currentCase')
      }
    }
  }, [router])

  // Function to handle case generation
  const handleGenerateCase = async () => {
    setIsGeneratingCase(true)
    try {
      const response = await fetch("/api/cases/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          count: 1,
          specialty: caseFormData.specialty === "random" ? "" : caseFormData.specialty,
          difficulty: caseFormData.difficultyLevel,
          forceRare: caseFormData.rareCase,
          rareProbability: caseFormData.rareCase ? 1.0 : 0.08,
          caseType: caseFormData.caseType === "any" ? "outpatient" : caseFormData.caseType,
          useLLM: true
        }),
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.error("API Error:", errorData)
        throw new Error(`Failed to generate case: ${errorData.details || errorData.error || 'Unknown error'}`)
      }
      
      const data = await response.json()
      console.log("Generated case data:", data)
      
      if (data.cases && data.cases.length > 0) {
        const generatedCase = data.cases[0]
        console.log("Generated case:", generatedCase)
        
        if (generatedCase.id) {
          localStorage.setItem('generatedCase', JSON.stringify(generatedCase))
          // Don't set isGeneratingCase to false here - let it persist until navigation completes
          router.push(`/learning-nurse-report?caseId=${generatedCase.id}&generated=true`)
          return // Exit early to keep loading state
        } else {
          console.error("Generated case missing ID:", generatedCase)
          throw new Error("Generated case missing ID")
        }
      } else {
        console.error("No cases generated:", data)
        throw new Error("No cases generated")
      }
    } catch (error) {
      console.error("Error generating case:", error)
      
      // Try to create a simple case in the frontend as fallback
      try {
        const fallbackCase = {
          id: `generated-${Date.now()}`,
          title: `${caseFormData.specialty === "random" ? "Medical" : caseFormData.specialty} Case`,
          description: `A ${caseFormData.difficultyLevel} case for learning`,
          disease: "Unknown Condition",
          symptoms: ["Primary symptom", "Secondary symptom", "Associated symptom"],
          patientProfile: {
            name: "Generated Patient",
            age: Math.floor(Math.random() * 50) + 20,
            gender: Math.random() > 0.5 ? "Male" : "Female",
            occupation: "Professional"
          },
          specialty: caseFormData.specialty === "random" ? "General Medicine" : caseFormData.specialty,
          difficulty: caseFormData.difficultyLevel,
          isRare: caseFormData.rareCase,
          caseType: caseFormData.caseType === "any" ? "outpatient" : caseFormData.caseType,
          expectedQuestions: [
            "What brings you in today?",
            "When did your symptoms start?",
            "Can you describe your symptoms?",
            "Do you have any medical history?",
            "Are you taking any medications?"
          ]
        }
        
        console.log("Using fallback case:", fallbackCase)
        localStorage.setItem('generatedCase', JSON.stringify(fallbackCase))
        // Don't set isGeneratingCase to false here - let it persist until navigation completes
        router.push(`/learning-nurse-report?caseId=${fallbackCase.id}&generated=true`)
        return // Exit early to keep loading state
      } catch (fallbackError) {
        console.error("Fallback case creation failed:", fallbackError)
        const randomCase = sampleCases[Math.floor(Math.random() * sampleCases.length)]
        // Don't set isGeneratingCase to false here - let it persist until navigation completes
        router.push(`/learning-nurse-report?caseId=${randomCase.id}`)
        return // Exit early to keep loading state
      }
    }
    // Only set loading to false if we reach here (which shouldn't happen with the returns above)
    setIsGeneratingCase(false)
  }

  // Function to handle case selection
  const handleCaseSelection = (caseId: string) => {
    setIsGeneratingCase(true) // Show loading state for case selection too
    router.push(`/learning-nurse-report?caseId=${caseId}`)
  }

  // Landing Page Component (Case Selection)
  const LandingPage = () => (
    <div className="h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-green-100 overflow-hidden">
      {/* Hero Section */}
      <div className="relative h-full">
        <div className="absolute inset-0 bg-gradient-to-r from-green-400/20 to-teal-400/20"></div>
        <div className="relative container mx-auto px-4 h-full flex flex-col justify-center">
          <div className="text-center mb-8">
            {/* Header */}
            <div className="flex items-center justify-center gap-4 mb-6">
              <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-teal-600 rounded-full flex items-center justify-center shadow-xl">
                <BookOpen className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-4xl font-bold text-gray-900 mb-2">Shadow Mode</h1>
                <div className="flex items-center justify-center gap-2 text-base text-gray-600">
                  <GraduationCap className="h-4 w-4 text-green-600" />
                  <span>Choose Your Learning Case</span>
                </div>
              </div>
            </div>
          </div>

          {/* Main Action Cards */}
          <div className="container mx-auto px-4">
            <div className="grid lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
              {/* Generate New Case */}
              <Card className="group hover:shadow-2xl transition-all duration-500 cursor-pointer border-0 bg-white/90 backdrop-blur-sm overflow-hidden" onClick={() => setCurrentStep('generate')}>
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-teal-500/10 to-green-500/10"></div>
                  <CardHeader className="relative text-center pb-4">
                    <div className="w-16 h-16 bg-gradient-to-r from-teal-500 to-green-600 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300 shadow-xl">
                      <Sparkles className="h-8 w-8 text-white" />
                    </div>
                    <CardTitle className="text-2xl text-gray-900 mb-2">Generate New Case</CardTitle>
                    <CardDescription className="text-base text-gray-600 leading-relaxed">
                      Generate a custom case with AI guidance and educational support. Ask questions to AI doctors and receive detailed explanations.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="relative space-y-4">
                    <div className="space-y-3">
                      <h4 className="font-semibold text-gray-900 text-base flex items-center gap-2">
                        <Lightbulb className="h-4 w-4 text-yellow-500" />
                        Customization Features
                      </h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-teal-100 rounded-full flex items-center justify-center">
                            <Stethoscope className="h-3 w-3 text-teal-600" />
                          </div>
                          <span className="text-xs text-gray-700">Specialty Selection</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
                            <TrendingUp className="h-3 w-3 text-green-600" />
                          </div>
                          <span className="text-xs text-gray-700">Difficulty Levels</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center">
                            <Heart className="h-3 w-3 text-blue-600" />
                          </div>
                          <span className="text-xs text-gray-700">Rare Diseases</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center">
                            <Shield className="h-3 w-3 text-purple-600" />
                          </div>
                          <span className="text-xs text-gray-700">Case Types</span>
                        </div>
                      </div>
                    </div>
                    <Button className="w-full bg-gradient-to-r from-teal-500 to-green-600 hover:from-teal-600 hover:to-green-700 text-white py-3 text-base font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300">
                      <Sparkles className="h-4 w-4 mr-2" />
                      Create Custom Case
                    </Button>
                  </CardContent>
                </div>
              </Card>

              {/* Select Existing Case */}
              <Card className="group hover:shadow-2xl transition-all duration-500 cursor-pointer border-0 bg-white/90 backdrop-blur-sm overflow-hidden" onClick={() => setCurrentStep('select')}>
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-green-500/10 to-blue-500/10"></div>
                  <CardHeader className="relative text-center pb-4">
                    <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300 shadow-xl">
                      <FileText className="h-8 w-8 text-white" />
                    </div>
                    <CardTitle className="text-2xl text-gray-900 mb-2">Browse Cases</CardTitle>
                    <CardDescription className="text-base text-gray-600 leading-relaxed">
                      Browse existing cases with AI guidance. Learn from educational SOAP notes, ask questions to AI doctors, and receive real-time feedback.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="relative space-y-4">
                    <div className="space-y-3">
                      <h4 className="font-semibold text-gray-900 text-base flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        Case Library
                      </h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
                            <span className="text-xs font-bold text-green-600">{sampleCases.length}</span>
                          </div>
                          <span className="text-xs text-gray-700">Pre-built Cases</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center">
                            <Activity className="h-3 w-3 text-blue-600" />
                          </div>
                          <span className="text-xs text-gray-700">Multiple Specialties</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center">
                            <Zap className="h-3 w-3 text-purple-600" />
                          </div>
                          <span className="text-xs text-gray-700">All Difficulty Levels</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-orange-100 rounded-full flex items-center justify-center">
                            <Star className="h-3 w-3 text-orange-600" />
                          </div>
                          <span className="text-xs text-gray-700">Rare & Common</span>
                        </div>
                      </div>
                    </div>
                    <Button className="w-full bg-gradient-to-r from-green-500 to-blue-600 hover:from-green-600 hover:to-blue-700 text-white py-3 text-base font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300">
                      <FileText className="h-4 w-4 mr-2" />
                      Explore Case Library
                    </Button>
                  </CardContent>
                </div>
              </Card>
            </div>

            {/* Back to Dashboard */}
            <div className="text-center mt-8">
              <Link href="/learning-mode">
                <Button variant="outline" className="flex items-center gap-2 mx-auto bg-white/80 backdrop-blur-sm hover:bg-white border-gray-300 shadow-lg hover:shadow-xl transition-all duration-300">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Shadow Mode
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  // Case Generation Form Component
  const CaseGenerationForm = () => {
    const [isDarkMode, setIsDarkMode] = useState(false)
    const [selectedSpecialty, setSelectedSpecialty] = useState('')

    const difficulties = ['Beginner', 'Intermediate', 'Advanced', 'Expert']

    const specialties = [
      { name: 'Cardiology', icon: '❤️', color1: 'bg-red-50 hover:bg-red-100 border-red-200', iconColor: 'text-red-600' },
      { name: 'Neurology', icon: '🧠', color1: 'bg-purple-50 hover:bg-purple-100 border-purple-200', iconColor: 'text-purple-600' },
      { name: 'Orthopedics', icon: '🦴', color1: 'bg-gray-50 hover:bg-gray-100 border-gray-300', iconColor: 'text-gray-600' },
      { name: 'Ophthalmology', icon: '👁️', color1: 'bg-blue-50 hover:bg-blue-100 border-blue-200', iconColor: 'text-blue-600' },
      { name: 'Pediatrics', icon: '👶', color1: 'bg-pink-50 hover:bg-pink-100 border-pink-200', iconColor: 'text-pink-600' },
      { name: 'Internal Medicine', icon: '🩺', color1: 'bg-teal-50 hover:bg-teal-100 border-teal-200', iconColor: 'text-teal-600' },
      { name: 'Emergency Medicine', icon: '🚨', color1: 'bg-orange-50 hover:bg-orange-100 border-orange-200', iconColor: 'text-orange-600' },
      { name: 'Endocrinology', icon: '💉', color1: 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200', iconColor: 'text-indigo-600' },
      { name: 'Pulmonology', icon: '🫁', color1: 'bg-cyan-50 hover:bg-cyan-100 border-cyan-200', iconColor: 'text-cyan-600' },
      { name: 'Pathology', icon: '🔬', color1: 'bg-green-50 hover:bg-green-100 border-green-200', iconColor: 'text-green-600' },
      { name: 'Pharmacology', icon: '💊', color1: 'bg-yellow-50 hover:bg-yellow-100 border-yellow-200', iconColor: 'text-yellow-600' },
      { name: 'Hematology', icon: '🩸', color1: 'bg-rose-50 hover:bg-rose-100 border-rose-200', iconColor: 'text-rose-600' }
    ]

    // Learning Mode - Green Theme Design
    const ColorfulDesign = () => (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 p-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-green-600 to-emerald-600 mb-2 text-center">
            Shadow Session
          </h1>
          <p className="text-gray-700 text-center mb-8 text-lg">Guided learning with real-time feedback</p>

          <div className="mb-8 flex justify-center">
            <div className="inline-flex bg-white rounded-full p-2 shadow-xl">
              {difficulties.map((diff) => (
                <button key={diff} onClick={() => setCaseFormData(prev => ({ ...prev, difficultyLevel: diff.toLowerCase() }))}
                  className={`px-6 py-2 rounded-full font-bold transition-all duration-300 relative ${
                    caseFormData.difficultyLevel === diff.toLowerCase() 
                      ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg scale-110' 
                      : 'text-gray-600 hover:text-gray-900'}`}>
                  {diff}
                  {caseFormData.difficultyLevel === diff.toLowerCase() && (
                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">Choose Medical Specialty</h2>
          <div className="grid grid-cols-4 gap-6">
            {specialties.map((specialty, idx) => {
              const gradients = [
                'from-red-400 to-pink-500', 'from-purple-400 to-indigo-500', 'from-gray-400 to-slate-500',
                'from-blue-400 to-cyan-500', 'from-pink-400 to-rose-500', 'from-teal-400 to-emerald-500',
                'from-orange-400 to-red-500', 'from-indigo-400 to-purple-500', 'from-cyan-400 to-blue-500',
                'from-green-400 to-teal-500', 'from-yellow-400 to-orange-500', 'from-rose-400 to-pink-500'
              ]
              return (
                <button key={specialty.name} onClick={() => {
                  setSelectedSpecialty(specialty.name)
                  setCaseFormData(prev => ({ ...prev, specialty: specialty.name }))
                }}
                  className={`p-6 rounded-xl bg-white hover:shadow-xl transition-all duration-300 hover:scale-105 relative
                             ${caseFormData.specialty === specialty.name 
                               ? 'border-4 border-green-500 shadow-xl scale-105' 
                               : 'border-2 border-transparent hover:border-green-200'}`}>
                  <div className="flex flex-col items-center gap-3">
                    <div className={`p-4 rounded-xl bg-gradient-to-br ${gradients[idx]} shadow-lg`}>
                      <span className="text-3xl">{specialty.icon}</span>
                    </div>
                    <h3 className="text-sm font-bold text-gray-800 text-center">{specialty.name}</h3>
                  </div>
                  {caseFormData.specialty === specialty.name && (
                    <div className="absolute top-1 right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center shadow-lg">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    )

    // Learning Mode - Dark Green Theme Design
    const DarkDesign = () => (
      <div className="min-h-screen bg-slate-900 p-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-400 mb-2 text-center">
            Shadow Session
          </h1>
          <p className="text-slate-400 text-center mb-8 text-lg">Guided learning with real-time feedback</p>

          <div className="mb-8 flex justify-center">
            <div className="inline-flex bg-slate-800 rounded-full p-2 shadow-xl border border-slate-700">
              {difficulties.map((diff) => (
                <button key={diff} onClick={() => setCaseFormData(prev => ({ ...prev, difficultyLevel: diff.toLowerCase() }))}
                  className={`px-6 py-2 rounded-full font-bold transition-all duration-300 relative ${
                    caseFormData.difficultyLevel === diff.toLowerCase() 
                      ? 'bg-gradient-to-r from-emerald-500 to-green-500 text-white shadow-lg scale-110' 
                      : 'text-slate-300 hover:text-white'}`}>
                  {diff}
                  {caseFormData.difficultyLevel === diff.toLowerCase() && (
                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          <h2 className="text-2xl font-bold text-slate-200 mb-6 text-center">Choose Medical Specialty</h2>
          <div className="grid grid-cols-4 gap-6">
            {specialties.map((specialty, idx) => {
              const gradients = [
                'from-red-400 to-pink-500', 'from-purple-400 to-indigo-500', 'from-gray-400 to-slate-500',
                'from-blue-400 to-cyan-500', 'from-pink-400 to-rose-500', 'from-teal-400 to-emerald-500',
                'from-orange-400 to-red-500', 'from-indigo-400 to-purple-500', 'from-cyan-400 to-blue-500',
                'from-green-400 to-teal-500', 'from-yellow-400 to-orange-500', 'from-rose-400 to-pink-500'
              ]
              return (
                <button key={specialty.name} onClick={() => {
                  setSelectedSpecialty(specialty.name)
                  setCaseFormData(prev => ({ ...prev, specialty: specialty.name }))
                }}
                  className={`p-6 rounded-xl bg-slate-800 hover:shadow-xl transition-all duration-300 hover:scale-105 relative border-2
                             ${caseFormData.specialty === specialty.name 
                               ? 'border-emerald-500 shadow-xl scale-105' 
                               : 'border-transparent hover:border-emerald-200'}`}>
                  <div className="flex flex-col items-center gap-3">
                    <div className={`p-4 rounded-xl bg-gradient-to-br ${gradients[idx]} shadow-lg`}>
                      <span className="text-3xl">{specialty.icon}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-200 text-center">{specialty.name}</h3>
                  </div>
                  {caseFormData.specialty === specialty.name && (
                    <div className="absolute top-1 right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center shadow-lg">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
        </div>
      )}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    )

    return (
      <div className="relative">
        {/* Theme Toggle */}
        <div className="fixed top-4 right-4 z-50">
          <Button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="bg-white hover:bg-gray-50 text-gray-700 shadow-lg border-2 border-gray-200 transition-all duration-300"
          >
            {isDarkMode ? '🌞 Light' : '🌙 Dark'}
          </Button>
        </div>

        {/* Back Button */}
        <div className="fixed top-4 left-4 z-50">
          <Button
            variant="outline"
            onClick={() => setCurrentStep('landing')}
            className="flex items-center gap-2 hover:bg-gray-50 transition-colors bg-white shadow-lg"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>

        {/* Current Design Display */}
        {isDarkMode ? <DarkDesign /> : <ColorfulDesign />}

        {/* Generate Button - Fixed at bottom */}
        <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50">
                <Button
                  onClick={handleGenerateCase}
                  disabled={isGeneratingCase}
            size="lg"
            className="px-12 py-4 text-lg font-semibold bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
                >
                  {isGeneratingCase ? (
                    <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                Generating Your Case...
                    </>
                  ) : (
                    <>
                <Sparkles className="h-5 w-5 mr-3" />
                Generate Learning Case
                    </>
                  )}
                </Button>
      </div>
    </div>
  )
  }

  // Case Selection Page Component
  const CaseSelectionPage = () => (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-green-100 relative">
      {/* Loading Overlay */}
      {isGeneratingCase && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full mx-4 border border-gray-200">
            <div className="text-center">
              <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-teal-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-xl">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Loading Case</h3>
              <p className="text-sm text-gray-600">Please wait while we prepare your case...</p>
            </div>
          </div>
        </div>
      )}
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={() => setCurrentStep('landing')}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Select Case</h1>
              <p className="text-gray-600">Choose a case for learning</p>
            </div>
          </div>
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
            Shadow Mode
          </Badge>
        </div>

        {/* Case Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sampleCases.map((caseItem) => (
            <Card 
              key={caseItem.id} 
              className={`hover:shadow-lg transition-all duration-300 cursor-pointer group relative ${
                isGeneratingCase ? 'opacity-50 pointer-events-none' : ''
              }`}
              onClick={() => handleCaseSelection(caseItem.id)}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg group-hover:text-green-600 transition-colors">
                    {caseItem.title}
                  </CardTitle>
                  <Badge 
                    variant="outline" 
                    className={
                      caseItem.difficulty === 'beginner' 
                        ? 'bg-green-100 text-green-800 border-green-200' 
                        : caseItem.difficulty === 'intermediate' 
                        ? 'bg-yellow-100 text-yellow-800 border-yellow-200' 
                        : 'bg-red-100 text-red-800 border-red-200'
                    }
                  >
                    {caseItem.difficulty}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-2">
                  {caseItem.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* Case Info Template */}
                  <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Age</span>
                      <span className="font-medium">{caseItem.patientProfile.age}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Symptoms</span>
                      <span className="font-medium">{caseItem.symptoms.length}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Duration</span>
                      <span className="font-medium">
                        ~{caseItem.difficulty === 'beginner' ? '20' : caseItem.difficulty === 'intermediate' ? '30' : '45'} min
                      </span>
                    </div>
                  </div>

                  {/* Patient Profile */}
                  <div className="space-y-2">
                    <h4 className="font-semibold text-sm text-gray-900">Patient Profile</h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center gap-1">
                        <User className="h-3 w-3 text-gray-500" />
                        <span className="text-gray-600">Name:</span>
                        <span className="font-medium">{caseItem.patientProfile.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-gray-500" />
                        <span className="text-gray-600">Age:</span>
                        <span className="font-medium">{caseItem.patientProfile.age}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3 text-gray-500" />
                        <span className="text-gray-600">Gender:</span>
                        <span className="font-medium">{caseItem.patientProfile.gender}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Briefcase className="h-3 w-3 text-gray-500" />
                        <span className="text-gray-600">Occupation:</span>
                        <span className="font-medium">{caseItem.patientProfile.occupation}</span>
                      </div>
                    </div>
                  </div>

                  {/* Presenting Symptoms */}
                  <div className="space-y-2">
                    <h4 className="font-semibold text-sm text-gray-900">Presenting Symptoms</h4>
                    <div className="flex flex-wrap gap-1">
                      {caseItem.symptoms.slice(0, 3).map((symptom, index) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          {symptom}
                        </Badge>
                      ))}
                      {caseItem.symptoms.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{caseItem.symptoms.length - 3} more
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Case Tags */}
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="outline" className="text-xs">{caseItem.specialty}</Badge>
                    {caseItem.isRare && <Badge variant="destructive" className="text-xs">Rare</Badge>}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )

  // Render based on current step
  switch (currentStep) {
    case 'generate':
      return <CaseGenerationForm />
    case 'select':
      return <CaseSelectionPage />
    default:
      return <LandingPage />
  }
}


