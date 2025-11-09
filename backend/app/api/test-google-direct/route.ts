import { NextRequest, NextResponse } from 'next/server';

// Test endpoint to directly test Google Search API
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'Satya Nadella';

    const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    console.log('=== DIRECT GOOGLE SEARCH API TEST ===');
    console.log('Query:', query);
    console.log('API Key exists:', !!apiKey);
    console.log('Search Engine ID exists:', !!searchEngineId);

    if (!apiKey || !searchEngineId) {
      return NextResponse.json({ 
        error: 'Google Search API not configured',
        hasApiKey: !!apiKey,
        hasSearchEngineId: !!searchEngineId
      }, { status: 400 });
    }

    const api = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(query)}&num=5`;
    console.log('API URL:', api.replace(apiKey, 'HIDDEN_API_KEY'));

    const response = await fetch(api, { cache: 'no-store' });
    
    console.log('Google API Response Status:', response.status);
    console.log('Google API Response Headers:', Object.fromEntries(response.headers.entries()));

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Google API Error:', errorText);
      return NextResponse.json({ 
        error: 'Google Search API error',
        status: response.status,
        statusText: response.statusText,
        details: errorText
      }, { status: response.status });
    }

    const data = await response.json();
    console.log('Google API Response Keys:', Object.keys(data));
    console.log('Items count:', data.items?.length || 0);

    const simplifiedResults = {
      query,
      totalResults: data.searchInformation?.totalResults || '0',
      itemsCount: data.items?.length || 0,
      items: (data.items || []).map((item: any, index: number) => ({
        index,
        title: item.title,
        link: item.link,
        snippet: item.snippet?.substring(0, 100) + '...',
        displayLink: item.displayLink
      }))
    };

    return NextResponse.json(simplifiedResults);

  } catch (error) {
    console.error('Direct Google search test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}