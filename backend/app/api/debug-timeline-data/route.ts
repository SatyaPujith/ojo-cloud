import { NextRequest, NextResponse } from 'next/server';
import { DataAggregationOrchestrator } from '../../../lib/data-aggregation-orchestrator';
import { GoogleSearchAPIService } from '../../../lib/google-search-api';
import { WebCrawler } from '../../../lib/web-crawler';
import { ContentExtractor } from '../../../lib/content-extractor';
import { SourceAttributionManager } from '../../../lib/source-attribution-manager';

/**
 * Debug endpoint to check timeline data structure
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('query') || 'Satya Pujith';
  
  console.log(`🔍 Debug: Checking timeline data for: ${query}`);
  
  try {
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
      [], // No platform adapters for debug testing
      googleSearch,
      webCrawler,
      contentExtractor,
      sourceAttributionManager
    );
    
    const aggregatedData = await orchestrator.aggregatePersonData(
      `debug_${query.replace(/\s+/g, '_').toLowerCase()}`, // personId
      query, // personName
      [], // knownSources (optional)
      (message) => console.log(`Progress: ${message}`) // progressCallback (optional)
    );
    
    console.log('🔍 Debug: Raw aggregated data structure:');
    console.log('Timeline field exists:', !!aggregatedData.timeline);
    console.log('Timeline length:', aggregatedData.timeline?.length || 0);
    console.log('Timeline sample:', aggregatedData.timeline?.slice(0, 2));
    
    return NextResponse.json({
      success: true,
      debug: {
        query,
        hasTimeline: !!aggregatedData.timeline,
        timelineLength: aggregatedData.timeline?.length || 0,
        timelineStructure: aggregatedData.timeline?.map(event => ({
          hasDate: !!event.date,
          hasTitle: !!event.title,
          hasDescription: !!event.description,
          hasCategory: !!event.category,
          dateValue: event.date,
          titleValue: event.title,
          categoryValue: event.category
        })) || [],
        sampleEvents: aggregatedData.timeline?.slice(0, 3) || [],
        fullTimeline: aggregatedData.timeline || [],
        sourcesCount: aggregatedData.sources?.length || 0,
        dataStructure: {
          hasPersonalInfo: !!aggregatedData.personalInfo,
          hasProfessionalInfo: !!aggregatedData.professionalInfo,
          hasSocialPresence: !!aggregatedData.socialPresence,
          hasAchievements: !!aggregatedData.achievements,
          hasTimeline: !!aggregatedData.timeline,
          hasSources: !!aggregatedData.sources
        }
      }
    });
    
  } catch (error) {
    console.error('❌ Debug timeline data failed:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : 'Unknown error',
        query
      }
    }, { status: 500 });
  }
}