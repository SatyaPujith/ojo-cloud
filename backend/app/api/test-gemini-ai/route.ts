import { NextRequest, NextResponse } from 'next/server';
import { GeminiAIService } from '@/lib/gemini-ai-service';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'Elon Musk';

    console.log('=== TESTING GEMINI AI SERVICE ===');
    console.log('Query:', query);

    const geminiAI = new GeminiAIService();

    // Test connection first
    console.log('Testing Gemini AI connection...');
    const connectionTest = await geminiAI.testConnection();
    
    if (!connectionTest) {
      return NextResponse.json({ 
        error: 'Failed to connect to Gemini AI',
        query
      }, { status: 500 });
    }

    console.log('Connection successful, testing person analysis...');

    // Create sample data for testing
    const sampleRequest = {
      searchQuery: query,
      searchResults: [
        {
          title: `${query} - Wikipedia`,
          snippet: `${query} is an entrepreneur and business magnate known for founding several companies including Tesla and SpaceX.`,
          url: `https://en.wikipedia.org/wiki/${query.replace(' ', '_')}`,
          source: 'wikipedia'
        },
        {
          title: `${query} (@elonmusk) / X`,
          snippet: `The official X (formerly Twitter) account of ${query}, CEO of Tesla and SpaceX.`,
          url: 'https://x.com/elonmusk',
          source: 'twitter'
        },
        {
          title: `${query} - Tesla CEO Profile`,
          snippet: `${query} serves as CEO of Tesla, the electric vehicle and clean energy company.`,
          url: 'https://www.tesla.com/elon-musk',
          source: 'tesla'
        }
      ],
      wikipediaData: {
        extract: `${query} is an entrepreneur and business magnate. He is the founder, CEO, and chief engineer of SpaceX; angel investor, CEO, and product architect of Tesla, Inc.`,
        timeline: [
          {
            date: '1971-06-28',
            event_text: `${query} was born in Pretoria, South Africa`,
            categories: ['birth']
          },
          {
            date: '2002-01-01',
            event_text: `Founded SpaceX with the goal of reducing space transportation costs`,
            categories: ['career']
          },
          {
            date: '2004-01-01',
            event_text: `Joined Tesla Motors as chairman and later became CEO`,
            categories: ['career']
          }
        ]
      }
    };

    const analysis = await geminiAI.analyzePersonData(sampleRequest);

    const response = {
      query,
      connectionTest: true,
      analysis: {
        isSamePerson: analysis.isSamePerson,
        confidence: analysis.confidence,
        name: analysis.unifiedProfile.name,
        occupation: analysis.unifiedProfile.occupation,
        timelineEvents: analysis.unifiedProfile.timeline.length,
        reasoning: analysis.reasoning,
        sampleTimeline: analysis.unifiedProfile.timeline.slice(0, 3)
      }
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Gemini AI test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}