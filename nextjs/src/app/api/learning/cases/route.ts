import { NextRequest, NextResponse } from 'next/server'
import { environment } from '@/environments/environment'

export async function GET(request: NextRequest) {
  try {
    console.log('🔍 [CASES API] Fetching cases from backend...')
    
    // Get the authorization token from the request headers
    const authHeader = request.headers.get('authorization')
    
    // Build the backend URL
    const backendUrl = environment.backendUrl || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'
    const url = `${backendUrl}/learning/cases`
    
    console.log('🌐 [CASES API] Proxying to:', url)
    console.log('🔐 [CASES API] Has auth header:', !!authHeader)
    
    // Forward the request to the backend
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader && { Authorization: authHeader }),
      },
      // Don't cache the response
      cache: 'no-store',
    })
    
    if (!response.ok) {
      const errorText = await response.text()
      console.error('❌ [CASES API] Backend error:', response.status, errorText)
      
      // Return error status so frontend can fallback to sample cases
      return NextResponse.json(
        { error: `Backend error: ${response.status}`, message: errorText },
        { status: response.status }
      )
    }
    
    const data = await response.json()
    console.log('✅ [CASES API] Successfully fetched', Array.isArray(data) ? `${data.length} cases` : 'cases')
    
    return NextResponse.json(data)
  } catch (error) {
    console.error('❌ [CASES API] Error proxying request:', error)
    
    // Return 503 (Service Unavailable) so frontend catch block can handle fallback
    return NextResponse.json(
      { error: 'Backend unavailable', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 503 }
    )
  }
}

