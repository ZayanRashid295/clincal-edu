"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { 
  Brain, 
  Users,
  Target,
  BookOpen,
  GraduationCap,
  Play,
  Home
} from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

export default function LearningModePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isNavigating, setIsNavigating] = useState(false)

  // Check for direct case access
  useEffect(() => {
    if (!searchParams) return
    
    const caseId = searchParams.get('caseId')
    const directStart = searchParams.get('directStart')
    
    if (caseId && directStart === 'true') {
      // Fetch the generated case data and redirect
      setIsNavigating(true)
      
      // Check if we have case data in sessionStorage from the chatbot
      const caseDataFromChatbot = sessionStorage.getItem('currentCase')
      if (caseDataFromChatbot) {
        console.log('Using case data from chatbot sessionStorage')
        try {
          const caseData = JSON.parse(caseDataFromChatbot)
          // Store in localStorage for the learning session
          localStorage.setItem('generatedCase', caseDataFromChatbot)
          console.log('Stored case data in localStorage from learning-mode page')
          // Clear sessionStorage
          sessionStorage.removeItem('currentCase')
        } catch (error) {
          console.error('Error parsing case data:', error)
        }
        router.push(`/learn/${caseId}?specialty=${searchParams.get('specialty') || 'general'}&generated=true`)
      } else {
        console.log('No case data in sessionStorage, trying API fetch')
        // Fetch case data from our storage
        fetch(`/api/cases/get?caseId=${caseId}`)
          .then(response => response.json())
          .then(data => {
            if (data.success && data.caseData) {
              // Store case data in sessionStorage for the learn-cases page
              sessionStorage.setItem('currentCase', JSON.stringify(data.caseData))
              router.push(`/learn/${caseId}?specialty=${searchParams.get('specialty') || 'general'}&generated=true`)
            } else {
              // Fallback to regular case selection
              router.push(`/learn/${caseId}?specialty=${searchParams.get('specialty') || 'general'}`)
            }
          })
          .catch(error => {
            console.error('Error fetching case data:', error)
            // Fallback to regular case selection
            router.push(`/learn/${caseId}?specialty=${searchParams.get('specialty') || 'general'}`)
          })
      }
    }
  }, [searchParams, router])

  // Landing Page Component
  const LandingPage = () => (
    <div className="h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-green-100 overflow-hidden">
      {/* Hero Section */}
      <div className="relative h-full">
        <div className="absolute inset-0 bg-gradient-to-r from-green-400/20 to-teal-400/20"></div>
        <div className="relative container mx-auto px-4 h-full flex flex-col justify-center">
          <div className="text-center">
            {/* Animated Icon */}
            <div className="flex items-center justify-center gap-4 mb-4">
              <div className="relative">
                <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-teal-600 rounded-full flex items-center justify-center shadow-2xl animate-pulse">
                  <BookOpen className="h-8 w-8 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-4xl font-bold text-gray-900 mb-2">Shadow Mode</h1>
                <div className="flex items-center justify-center gap-2 text-base text-gray-600">
                  <GraduationCap className="h-4 w-4 text-green-600" />
                  <span>Master Clinical Skills Through Guided Practice</span>
                </div>
              </div>
            </div>
            
            <p className="text-lg text-gray-700 max-w-2xl mx-auto leading-relaxed mb-6">
              Guided learning sessions with AI support and educational feedback. Work through cases with real-time guidance,
              ask questions to AI doctors, and receive detailed explanations to enhance your clinical reasoning skills.
            </p>

            {/* Learning Benefits */}
            <div className="grid md:grid-cols-3 gap-4 max-w-3xl mx-auto mb-8">
              <div className="flex items-center gap-3 bg-white/80 backdrop-blur-sm rounded-lg p-3 shadow-lg">
                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <Brain className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm">Guided Learning</h3>
                  <p className="text-xs text-gray-600">AI-supported education</p>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-white/80 backdrop-blur-sm rounded-lg p-3 shadow-lg">
                <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center">
                  <Users className="h-4 w-4 text-teal-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm">Interactive Cases</h3>
                  <p className="text-xs text-gray-600">Real-time feedback</p>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-white/80 backdrop-blur-sm rounded-lg p-3 shadow-lg">
                <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center">
                  <Target className="h-4 w-4 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm">Educational Support</h3>
                  <p className="text-xs text-gray-600">Detailed explanations</p>
                </div>
              </div>
            </div>

            {/* Start Button */}
            <div className="text-center mb-8">
              <Button 
                onClick={() => {
                  setIsNavigating(true)
                  router.push('/learn-cases')
                }}
                disabled={isNavigating}
                size="lg"
                className="bg-gradient-to-r from-green-500 to-teal-600 hover:from-green-600 hover:to-teal-700 text-white shadow-xl hover:shadow-2xl transition-all duration-300 text-lg font-semibold px-8 py-4 disabled:opacity-70"
              >
                {isNavigating ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Starting Learning...
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5 mr-2" />
                    Start Learning
                  </>
                )}
              </Button>
            </div>

            {/* Back to Dashboard Button */}
            <div className="text-center">
              <Link href="/dashboard">
                <Button variant="outline" className="flex items-center gap-2 mx-auto bg-white/80 backdrop-blur-sm hover:bg-white border-gray-300 shadow-lg hover:shadow-xl transition-all duration-300">
                  <Home className="h-4 w-4" />
                  Back to Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  return <LandingPage />
}


