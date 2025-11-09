import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    console.log('=== SIMPLE TEST START ===');
    
    // Test basic import
    console.log('Testing basic import...');
    const { searchAllSources } = await import('@/lib/multi-source');
    console.log('Import successful');
    
    // Test function call with simple query
    console.log('Testing function call...');
    const results = await searchAllSources('test');
    console.log('Function call successful, results:', results.length);
    
    return NextResponse.json({
      success: true,
      message: 'Simple test passed',
      resultsCount: results.length
    });
    
  } catch (error) {
    console.error('Simple test error:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    }, { status: 500 });
  }
}