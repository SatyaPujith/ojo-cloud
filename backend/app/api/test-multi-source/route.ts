import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'Satya Nadella';

    console.log('=== MULTI-SOURCE TEST START ===');
    console.log('Query:', query);

    // Test import
    console.log('Testing import...');
    const { searchAllSources } = await import('@/lib/multi-source');
    console.log('Import successful');

    // Test function call
    console.log('Testing function call...');
    const results = await searchAllSources(query);
    console.log('Function call successful');
    console.log('Results count:', results.length);

    // Log first few results
    if (results.length > 0) {
      console.log('First result:', results[0]);
    }

    const response = {
      success: true,
      query,
      totalResults: results.length,
      results: results.map((r, index) => ({
        index,
        name: r.name,
        source: r.source_type,
        confidence: r.confidence,
        url: r.source_url,
        snippet: r.snippet.substring(0, 100) + '...'
      }))
    };

    console.log('=== MULTI-SOURCE TEST END ===');
    return NextResponse.json(response);

  } catch (error) {
    console.error('=== MULTI-SOURCE TEST ERROR ===');
    console.error('Error:', error);
    console.error('Stack:', error instanceof Error ? error.stack : 'No stack trace');
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    }, { status: 500 });
  }
}