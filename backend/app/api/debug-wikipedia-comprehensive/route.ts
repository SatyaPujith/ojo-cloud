import { NextRequest, NextResponse } from 'next/server';
import { searchWikipedia } from '@/lib/wiki';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'Elon Musk';

    console.log('=== DEBUG WIKIPEDIA COMPREHENSIVE SEARCH ===');
    console.log('Query:', query);

    const results = await searchWikipedia(query);
    
    console.log(`Found ${results.length} comprehensive results`);

    const response = {
      query,
      totalResults: results.length,
      results: results.map(r => ({
        url: r.url,
        extractLength: r.extract.length,
        extractPreview: r.extract.substring(0, 200) + '...',
        hasTimeline: !!r.timeline,
        timelineCount: r.timeline ? r.timeline.length : 0,
        timelinePreview: r.timeline ? r.timeline.slice(0, 3).map(e => ({
          date: e.date,
          event: e.event_text,
          categories: e.categories
        })) : []
      }))
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Wikipedia comprehensive test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}