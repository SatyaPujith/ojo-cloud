import { NextRequest, NextResponse } from 'next/server';
import { searchAllSources } from '@/lib/multi-source';

// Test endpoint to directly test multi-source search
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query) {
      return NextResponse.json({ error: 'Query parameter is required' }, { status: 400 });
    }

    console.log('=== DIRECT MULTI-SOURCE SEARCH TEST ===');
    console.log('Query:', query);

    const results = await searchAllSources(query);

    const response = {
      query,
      totalResults: results.length,
      results: results.map(r => ({
        name: r.name,
        source: r.source_type,
        confidence: r.confidence,
        url: r.source_url,
        snippet: r.snippet.substring(0, 100) + '...'
      }))
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Test search error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}