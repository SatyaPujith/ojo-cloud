import { NextRequest, NextResponse } from 'next/server';
import { DataAggregationOrchestrator } from '../../../lib/data-aggregation-orchestrator';
import { GoogleSearchAPIService } from '../../../lib/google-search-api';
import { WebCrawler } from '../../../lib/web-crawler';
import { ContentExtractor } from '../../../lib/content-extractor';
import { SourceAttributionManager } from '../../../lib/source-attribution-manager';

/**
 * Test endpoint for enhanced timeline generation
 * Tests the improved AI timeline generation with multiple detailed events
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('query') || 'Elon Musk';
  const skipAI = searchParams.get('skipAI') === 'true';
  
  console.log(`🧪 Testing enhanced timeline generation for: ${query}`);
  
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
      [], // No platform adapters for testing
      googleSearch,
      webCrawler,
      contentExtractor,
      sourceAttributionManager
    );
    
    console.log('📊 Starting comprehensive data aggregation with enhanced timeline generation...');
    
    const aggregatedData = await orchestrator.aggregatePersonData(
      `enhanced_${query.replace(/\s+/g, '_').toLowerCase()}`, // personId
      query, // personName
      [], // knownSources (optional)
      skipAI ? undefined : (message) => console.log(`Progress: ${message}`) // progressCallback (optional)
    );
    
    console.log(`✅ Enhanced timeline generation complete!`);
    console.log(`📈 Timeline events generated: ${aggregatedData.timeline?.length || 0}`);
    
    // Analyze timeline quality
    const timelineAnalysis = {
      totalEvents: aggregatedData.timeline?.length || 0,
      eventsWithDates: aggregatedData.timeline?.filter(event => event.date).length || 0,
      eventCategories: {} as Record<string, number>,
      sourcesUsed: aggregatedData.sources.length,
      averageEventLength: 0
    };
    
    if (aggregatedData.timeline && aggregatedData.timeline.length > 0) {
      // Count events by category
      aggregatedData.timeline.forEach(event => {
        const category = event.category || 'unknown';
        timelineAnalysis.eventCategories[category] = (timelineAnalysis.eventCategories[category] || 0) + 1;
      });
      
      // Calculate average event description length
      const totalLength = aggregatedData.timeline.reduce((sum, event) => 
        sum + (event.description?.length || 0), 0);
      timelineAnalysis.averageEventLength = Math.round(totalLength / aggregatedData.timeline.length);
    }
    
    return NextResponse.json({
      success: true,
      query,
      timelineAnalysis,
      sampleEvents: aggregatedData.timeline?.slice(0, 5).map(event => ({
        date: event.date,
        title: event.title,
        category: event.category,
        description: event.description,
        source: event.source,
        confidence: event.confidence
      })) || [],
      fullTimeline: aggregatedData.timeline || [],
      sources: aggregatedData.sources.map(source => ({
        platform: source.platform,
        url: source.url,
        credibility: source.credibility.score,
        dataPoints: source.dataPoints
      })),
      personalInfo: aggregatedData.personalInfo,
      professionalInfo: aggregatedData.professionalInfo
    });
    
  } catch (error) {
    console.error('❌ Enhanced timeline test failed:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : 'Unknown error',
        query
      }
    }, { status: 500 });
  }
}

/**
 * POST endpoint for testing with specific timeline requirements
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query, minEvents = 10, categories = [] } = body;
    
    if (!query) {
      return NextResponse.json({
        success: false,
        error: 'Query parameter is required'
      }, { status: 400 });
    }
    
    console.log(`🧪 Testing enhanced timeline with requirements:`, {
      query,
      minEvents,
      categories
    });
    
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
      [], // No platform adapters for testing
      googleSearch,
      webCrawler,
      contentExtractor,
      sourceAttributionManager
    );
    
    const aggregatedData = await orchestrator.aggregatePersonData(
      `enhanced_post_${query.replace(/\s+/g, '_').toLowerCase()}`, // personId
      query, // personName
      [], // knownSources (optional)
      (message) => console.log(`Progress: ${message}`) // progressCallback (optional)
    );
    
    // Validate timeline meets requirements
    const timeline = aggregatedData.timeline || [];
    const meetsRequirements = {
      hasMinEvents: timeline.length >= minEvents,
      hasRequiredCategories: categories.length === 0 || 
        categories.every((cat: string) => timeline.some(event => event.category === cat)),
      hasDateCoverage: timeline.filter(event => event.date).length >= Math.min(5, timeline.length),
      hasDetailedDescriptions: timeline.filter(event => 
        event.description && event.description.length > 50).length >= Math.min(3, timeline.length)
    };
    
    const qualityScore = Object.values(meetsRequirements).filter(Boolean).length / 
                        Object.values(meetsRequirements).length;
    
    return NextResponse.json({
      success: true,
      query,
      requirements: { minEvents, categories },
      results: {
        timelineLength: timeline.length,
        meetsRequirements,
        qualityScore: Math.round(qualityScore * 100),
        timeline: timeline.map(event => ({
          date: event.date,
          title: event.title,
          category: event.category,
          description: event.description,
          source: event.source,
          confidence: event.confidence
        }))
      },
      sources: aggregatedData.sources.length,
      dataQuality: {
        sourcesCollected: aggregatedData.sources.length,
        hasPersonalInfo: !!aggregatedData.personalInfo,
        hasProfessionalInfo: !!aggregatedData.professionalInfo,
        timelineEventsPerSource: aggregatedData.sources.length > 0 ? 
          Math.round(timeline.length / aggregatedData.sources.length) : 0
      }
    });
    
  } catch (error) {
    console.error('❌ POST enhanced timeline test failed:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : 'Unknown error'
      }
    }, { status: 500 });
  }
}