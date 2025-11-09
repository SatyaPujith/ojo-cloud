import { NextRequest, NextResponse } from 'next/server';
import { DataAggregationOrchestrator } from '@/lib/data-aggregation-orchestrator';
import { GoogleSearchAPIService } from '@/lib/google-search-api';
import { WebCrawler } from '@/lib/web-crawler';
import { ContentExtractor } from '@/lib/content-extractor';
import { SourceAttributionManager } from '@/lib/source-attribution-manager';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'Elon Musk';

    console.log('=== TESTING DETAILED DATA COLLECTION ===');
    console.log('Query:', query);

    // Initialize services
    const googleSearchConfig = {
      apiKey: process.env.GOOGLE_SEARCH_API_KEY || '',
      searchEngineId: process.env.GOOGLE_SEARCH_ENGINE_ID || '',
      maxResults: 10,
      safeSearch: 'medium' as const,
      language: 'en',
      country: 'us'
    };
    
    const googleSearch = new GoogleSearchAPIService(googleSearchConfig);
    const webCrawler = new WebCrawler();
    const contentExtractor = new ContentExtractor();
    const sourceAttributionManager = new SourceAttributionManager();
    
    const orchestrator = new DataAggregationOrchestrator(
      [], // No platform adapters for this test
      googleSearch,
      webCrawler,
      contentExtractor,
      sourceAttributionManager
    );

    // Test the collectAllSourceData method
    const sourceData = await (orchestrator as any).collectAllSourceData(query);

    const response = {
      query,
      totalDetailedSources: sourceData.detailedSources?.length || 0,
      totalSearchResults: sourceData.searchResults?.length || 0,
      hasWikipedia: !!sourceData.wikipedia,
      wikipediaTimeline: sourceData.wikipedia?.timeline?.length || 0,
      sampleDetailedSources: sourceData.detailedSources?.slice(0, 3).map((source: any) => ({
        title: source.title,
        source: source.source,
        extractedDates: source.extractedDates?.length || 0,
        extractedEvents: source.extractedEvents?.length || 0,
        datesPreview: source.extractedDates?.slice(0, 3),
        eventsPreview: source.extractedEvents?.slice(0, 2)
      })) || []
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Detailed collection test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}