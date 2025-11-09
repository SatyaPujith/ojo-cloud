import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, source_type } = body as { title?: string; source_type?: string };
    
    if (!title) {
      return NextResponse.json({ error: 'Missing title' }, { status: 400 });
    }

    // This endpoint is deprecated as the system now uses online-only data sources
    // Wikipedia data is now integrated as part of the comprehensive person search
    const response = NextResponse.json({ 
      error: 'This endpoint is deprecated. The system now uses online-only data sources.',
      message: 'Wikipedia data is now automatically included in the comprehensive person search. Use the new person search API instead.',
      deprecatedTitle: title,
      deprecatedSourceType: source_type,
      migrationInfo: {
        searchEndpoint: '/api/search/person',
        dataFetchEndpoint: '/api/fetch/person-data',
        architecture: 'online-only',
        note: 'Wikipedia data is automatically included in multi-source search results'
      },
      suggestedAction: `Use POST /api/search/person with query: "${title}" to search for this person across all sources including Wikipedia`
    }, { status: 410 });
    
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;

  } catch (error) {
    console.error('Deprecated create-from-Wikipedia error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


