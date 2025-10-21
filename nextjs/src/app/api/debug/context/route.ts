import { NextRequest, NextResponse } from 'next/server'
import { debugContextFlow } from '@/lib/context-debug'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const patientId = searchParams.get('patientId')
    
    if (!patientId) {
      return NextResponse.json({ error: 'patientId is required' }, { status: 400 })
    }
    
    console.log('🔍 [CONTEXT DEBUG API] Starting context debug for patient:', patientId)
    
    const debugResult = await debugContextFlow(patientId)
    
    return NextResponse.json({
      success: true,
      debugResult
    })
    
  } catch (error) {
    console.error('❌ [CONTEXT DEBUG API] Error:', error)
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}





