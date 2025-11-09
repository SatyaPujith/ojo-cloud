import { NextRequest, NextResponse } from 'next/server';
import { searchWikipediaCandidates } from '@/lib/wiki';

// Test endpoint to directly test Wikipedia search
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query) {
      return NextResponse.json({ error: 'Query parameter is required' }, { status: 400 });
    }

    console.log('=== WIKIPEDIA SEARCH TEST ===');
    console.log('Query:', query);

    const results = await searchWikipediaCandidates(query);

    const response = {
      query,
      totalResults: results.length,
      results: results.map(r => ({
        name: r.name,
        descriptor: r.descriptor,
        url: r.source_url,
        snippet: r.snippet.substring(0, 150) + '...',
        similarity: r.similarity_score
      }))
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Wikipedia test search error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}