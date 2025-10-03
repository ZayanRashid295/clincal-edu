"use client"

import { useState } from "react"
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
  Home,
  Users,
  Calendar,
  Briefcase
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

export default function LearningPage() {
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
          useLLM: true // Use LLM for better case generation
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
          // Store the generated case in localStorage
          localStorage.setItem('generatedCase', JSON.stringify(generatedCase))
          // Navigate to learning case using evaluation page with learning mode
          router.push(`/evaluation?mode=learning&caseId=${generatedCase.id}&generated=true`)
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
          disease: "Unknown Condition", // Hidden from student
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
        // Store the fallback case in localStorage
        localStorage.setItem('generatedCase', JSON.stringify(fallbackCase))
        router.push(`/evaluation?mode=learning&caseId=${fallbackCase.id}&generated=true`)
      } catch (fallbackError) {
        console.error("Fallback case creation failed:", fallbackError)
        // Final fallback to a random existing case
        const randomCase = sampleCases[Math.floor(Math.random() * sampleCases.length)]
        router.push(`/evaluation?mode=learning&caseId=${randomCase.id}&generated=true`)
      }
    } finally {
      setIsGeneratingCase(false)
    }
  }

  // Function to handle case selection
  const handleCaseSelection = (caseId: string) => {
    router.push(`/evaluation?mode=learning&caseId=${caseId}`)
  }

  // Landing Page Component
  const LandingPage = () => (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-teal-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-12 h-12 bg-gradient-to-r from-green-500 to-teal-600 rounded-full flex items-center justify-center">
              <Brain className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-4xl font-bold text-gray-900">Learning Mode</h1>
          </div>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Learn medical concepts with guided assistance. 
            Choose from existing cases or generate a new one tailored to your preferences.
          </p>
        </div>

        {/* Action Cards */}
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-12">
          {/* Generate New Case */}
          <Card className="hover:shadow-xl transition-all duration-300 cursor-pointer group" onClick={() => setCurrentStep('generate')}>
            <CardHeader className="text-center pb-4">
              <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-teal-600 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <Sparkles className="h-8 w-8 text-white" />
              </div>
              <CardTitle className="text-2xl text-gray-900">Generate New Case</CardTitle>
              <CardDescription className="text-gray-600">
                Create a custom case based on your preferences for specialty, difficulty, and case type.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <h4 className="font-semibold text-gray-900">Customization Options:</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Choose specialty (Cardiology, Neurology, etc.)</li>
                  <li>• Set difficulty level (Beginner to Advanced)</li>
                  <li>• Toggle rare disease cases</li>
                  <li>• Select case type (Emergency, Outpatient, Chronic)</li>
                </ul>
              </div>
              <Button className="w-full bg-gradient-to-r from-green-500 to-teal-600 hover:from-green-600 hover:to-teal-700 text-white">
                <Sparkles className="h-4 w-4 mr-2" />
                Generate Case
              </Button>
            </CardContent>
          </Card>

          {/* Select Existing Case */}
          <Card className="hover:shadow-xl transition-all duration-300 cursor-pointer group" onClick={() => setCurrentStep('select')}>
            <CardHeader className="text-center pb-4">
              <div className="w-16 h-16 bg-gradient-to-r from-teal-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <FileText className="h-8 w-8 text-white" />
              </div>
              <CardTitle className="text-2xl text-gray-900">Select Existing Case</CardTitle>
              <CardDescription className="text-gray-600">
                Choose from our curated collection of medical cases across different specialties and difficulty levels.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <h4 className="font-semibold text-gray-900">Available Cases:</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• {sampleCases.length} pre-built cases</li>
                  <li>• Multiple specialties covered</li>
                  <li>• Various difficulty levels</li>
                  <li>• Both common and rare diseases</li>
                </ul>
              </div>
              <Button className="w-full bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-600 hover:to-blue-700 text-white">
                <FileText className="h-4 w-4 mr-2" />
                Browse Cases
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Back to Dashboard */}
        <div className="text-center">
          <Link href="/">
            <Button variant="outline" className="flex items-center gap-2 mx-auto">
              <Home className="h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )

  // Case Generation Form Component
  const CaseGenerationForm = () => {
    const specialties = [
      { id: 'cardiology', name: 'Cardiology', icon: '❤️', color: 'from-red-500 to-pink-500', bgColor: 'bg-red-50', borderColor: 'border-red-200' },
      { id: 'neurology', name: 'Neurology', icon: '🧠', color: 'from-purple-500 to-indigo-500', bgColor: 'bg-purple-50', borderColor: 'border-purple-200' },
      { id: 'orthopedics', name: 'Orthopedics', icon: '🦴', color: 'from-gray-500 to-slate-500', bgColor: 'bg-gray-50', borderColor: 'border-gray-200' },
      { id: 'ophthalmology', name: 'Ophthalmology', icon: '👁️', color: 'from-blue-500 to-cyan-500', bgColor: 'bg-blue-50', borderColor: 'border-blue-200' },
      { id: 'pediatrics', name: 'Pediatrics', icon: '👶', color: 'from-pink-500 to-rose-500', bgColor: 'bg-pink-50', borderColor: 'border-pink-200' },
      { id: 'internal-medicine', name: 'Internal Medicine', icon: '🩺', color: 'from-teal-500 to-emerald-500', bgColor: 'bg-teal-50', borderColor: 'border-teal-200' },
      { id: 'emergency-medicine', name: 'Emergency Medicine', icon: '🚨', color: 'from-orange-500 to-red-500', bgColor: 'bg-orange-50', borderColor: 'border-orange-200' },
      { id: 'endocrinology', name: 'Endocrinology', icon: '💉', color: 'from-cyan-500 to-blue-500', bgColor: 'bg-cyan-50', borderColor: 'border-cyan-200' },
      { id: 'pulmonology', name: 'Pulmonology', icon: '🫁', color: 'from-green-500 to-teal-500', bgColor: 'bg-green-50', borderColor: 'border-green-200' },
      { id: 'pathology', name: 'Pathology', icon: '🔬', color: 'from-emerald-500 to-green-500', bgColor: 'bg-emerald-50', borderColor: 'border-emerald-200' },
      { id: 'pharmacology', name: 'Pharmacology', icon: '💊', color: 'from-yellow-500 to-orange-500', bgColor: 'bg-yellow-50', borderColor: 'border-yellow-200' },
      { id: 'hematology', name: 'Hematology', icon: '🩸', color: 'from-red-500 to-pink-500', bgColor: 'bg-red-50', borderColor: 'border-red-200' }
    ]

    const difficulties = [
      { id: 'beginner', name: 'Beginner', description: 'Common diseases, clear symptoms', color: 'from-green-500 to-emerald-500', bgColor: 'bg-green-50', textColor: 'text-green-700' },
      { id: 'intermediate', name: 'Intermediate', description: 'Moderate complexity cases', color: 'from-blue-500 to-cyan-500', bgColor: 'bg-blue-50', textColor: 'text-blue-700' },
      { id: 'advanced', name: 'Advanced', description: 'Complex multi-system cases', color: 'from-purple-500 to-indigo-500', bgColor: 'bg-purple-50', textColor: 'text-purple-700' },
      { id: 'expert', name: 'Expert', description: 'Rare diseases, challenging cases', color: 'from-red-500 to-pink-500', bgColor: 'bg-red-50', textColor: 'text-red-700' }
    ]

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
          <div className="flex items-center gap-4 mb-12">
          <Button
            variant="outline"
            onClick={() => setCurrentStep('landing')}
              className="flex items-center gap-2 hover:bg-gray-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Medical Training Simulator</h1>
              <p className="text-lg text-gray-600">Select your difficulty level and choose a specialty to begin</p>
          </div>
        </div>

          <div className="max-w-6xl mx-auto">
            {/* Difficulty Level Selector */}
            <div className="mb-12">
              <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">Choose Difficulty Level</h2>
              <div className="flex flex-wrap justify-center gap-3">
                {difficulties.map((difficulty) => (
                  <button
                    key={difficulty.id}
                    onClick={() => setCaseFormData(prev => ({ ...prev, difficultyLevel: difficulty.id }))}
                    className={`px-6 py-3 rounded-full font-semibold transition-all duration-300 transform hover:scale-105 ${
                      caseFormData.difficultyLevel === difficulty.id
                        ? `bg-gradient-to-r ${difficulty.color} text-white shadow-lg`
                        : `${difficulty.bgColor} ${difficulty.textColor} border-2 ${difficulty.borderColor} hover:shadow-md`
                    }`}
                  >
                    <div className="text-center">
                      <div className="font-bold text-lg">{difficulty.name}</div>
                      <div className="text-sm opacity-90">{difficulty.description}</div>
                    </div>
                  </button>
                ))}
              </div>
              </div>

            {/* Specialty Selection */}
            <div className="mb-12">
              <h2 className="text-2xl font-bold text-gray-900 mb-8 text-center">Choose Medical Specialty</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {specialties.map((specialty) => (
                  <button
                    key={specialty.id}
                    onClick={() => setCaseFormData(prev => ({ ...prev, specialty: specialty.name }))}
                    className={`group relative p-6 rounded-2xl border-2 transition-all duration-300 transform hover:scale-105 hover:shadow-xl ${
                      caseFormData.specialty === specialty.name
                        ? `bg-gradient-to-br ${specialty.color} text-white border-transparent shadow-lg`
                        : `${specialty.bgColor} ${specialty.borderColor} hover:shadow-lg`
                    }`}
                  >
                    <div className="text-center">
                      <div className="text-4xl mb-3 group-hover:scale-110 transition-transform duration-300">
                        {specialty.icon}
                      </div>
                      <div className={`font-bold text-lg ${
                        caseFormData.specialty === specialty.name ? 'text-white' : 'text-gray-900'
                      }`}>
                        {specialty.name}
                      </div>
                    </div>
                    {caseFormData.specialty === specialty.name && (
                      <div className="absolute top-2 right-2 w-6 h-6 bg-white rounded-full flex items-center justify-center">
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                      </div>
                    )}
                  </button>
                ))}
              </div>
              </div>

            {/* Advanced Options */}
            <div className="mb-12">
              <h2 className="text-2xl font-bold text-gray-900 mb-8 text-center">Advanced Options</h2>
              <div className="grid md:grid-cols-2 gap-8">
              {/* Rare Case Toggle */}
                <Card className="p-6 hover:shadow-lg transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                      <h3 className="font-semibold text-lg text-gray-900 mb-2">Rare Disease Cases</h3>
                      <p className="text-sm text-gray-600">Include rare diseases like Marfan syndrome, Addison's disease</p>
                  </div>
                  <Switch
                    checked={caseFormData.rareCase}
                    onCheckedChange={(checked) => setCaseFormData(prev => ({ ...prev, rareCase: checked }))}
                      className="data-[state=checked]:bg-gradient-to-r data-[state=checked]:from-purple-500 data-[state=checked]:to-pink-500"
                  />
                </div>
                </Card>

              {/* Case Type */}
                <Card className="p-6 hover:shadow-lg transition-shadow">
                  <div>
                    <h3 className="font-semibold text-lg text-gray-900 mb-4">Case Type</h3>
                <Select value={caseFormData.caseType} onValueChange={(value) => setCaseFormData(prev => ({ ...prev, caseType: value }))}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select case type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any Type</SelectItem>
                    <SelectItem value="emergency">Emergency - Acute presentation</SelectItem>
                    <SelectItem value="outpatient">Outpatient - Clinic visit</SelectItem>
                    <SelectItem value="chronic">Chronic - Follow-up care</SelectItem>
                  </SelectContent>
                </Select>
                  </div>
                </Card>
              </div>
              </div>

            {/* Generate Button */}
            <div className="text-center">
                <Button
                  onClick={handleGenerateCase}
                  disabled={isGeneratingCase}
                size="lg"
                className="px-12 py-4 text-lg font-semibold bg-gradient-to-r from-green-500 to-teal-600 hover:from-green-600 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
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
      </div>
    </div>
  )
  }

  // Case Selection Page Component
  const CaseSelectionPage = () => (
    <div className="min-h-screen bg-gray-50">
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
            Learning Mode
          </Badge>
        </div>

        {/* Case Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sampleCases.map((caseItem) => (
            <Card 
              key={caseItem.id} 
              className="hover:shadow-lg transition-all duration-300 cursor-pointer group" 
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