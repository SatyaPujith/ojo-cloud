import { NextRequest, NextResponse } from 'next/server';
import { GeminiAIService } from '@/lib/gemini-ai-service';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'Elon Musk';

    console.log('=== TESTING ENHANCED AI WITH DETAILED DATA ===');
    console.log('Query:', query);

    const geminiAI = new GeminiAIService();

    // Create rich sample data for testing
    const enhancedRequest = {
      searchQuery: query,
      searchResults: [
        {
          title: `${query} - Wikipedia`,
          snippet: `${query} is an entrepreneur and business magnate. Born June 28, 1971, in Pretoria, South Africa. Founded SpaceX in 2002, joined Tesla in 2004 as chairman and later became CEO.`,
          url: `https://en.wikipedia.org/wiki/${query.replace(' ', '_')}`,
          source: 'wikipedia'
        },
        {
          title: `${query} - LinkedIn Profile`,
          snippet: `CEO of Tesla, Founder of SpaceX. Graduated from University of Pennsylvania in 1997. Founded Zip2 in 1995, sold to Compaq in 1999.`,
          url: 'https://linkedin.com/in/elonmusk',
          source: 'linkedin'
        }
      ],
      detailedSources: [
        {
          title: `${query} - Wikipedia`,
          snippet: `${query} is an entrepreneur and business magnate known for his leadership of Tesla, SpaceX, X, and other companies.`,
          url: `https://en.wikipedia.org/wiki/${query.replace(' ', '_')}`,
          source: 'wikipedia',
          fullContent: `${query} was born on June 28, 1971, in Pretoria, South Africa. He emigrated to Canada in 1989 and later moved to the United States. In 1995, he co-founded Zip2, which was sold to Compaq in 1999 for $307 million. In 2002, he founded SpaceX with the goal of reducing space transportation costs. In 2004, he joined Tesla Motors as chairman and later became CEO. In 2022, he acquired Twitter for $44 billion and rebranded it to X.`,
          extractedDates: ['1971', '1989', '1995', '1999', '2002', '2004', '2022'],
          extractedEvents: [
            'Born on June 28, 1971, in Pretoria, South Africa.',
            'Founded Zip2 in 1995.',
            'Founded SpaceX in 2002.',
            'Joined Tesla Motors in 2004.',
            'Acquired Twitter in 2022.'
          ]
        },
        {
          title: `${query} - Tesla CEO`,
          snippet: `As CEO of Tesla, ${query} has led the company to become the world's most valuable automaker.`,
          url: 'https://www.tesla.com/elon-musk',
          source: 'tesla',
          extractedDates: ['2008', '2020', '2021'],
          extractedEvents: [
            'Became CEO of Tesla in 2008.',
            'Tesla became the most valuable automaker in 2020.',
            'Became the richest person in the world in 2021.'
          ]
        }
      ],
      wikipediaData: {
        extract: `${query} is an entrepreneur and business magnate known for his leadership of Tesla, SpaceX, X, and the Department of Government Efficiency (DOGE).`,
        fullText: `${query} was born on June 28, 1971, in Pretoria, South Africa. He is known for founding and leading several major companies including Tesla, SpaceX, and X (formerly Twitter).`,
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

    const analysis = await geminiAI.analyzePersonData(enhancedRequest);

    const response = {
      query,
      analysis: {
        isSamePerson: analysis.isSamePerson,
        confidence: analysis.confidence,
        name: analysis.unifiedProfile.name,
        occupation: analysis.unifiedProfile.occupation,
        timelineEvents: analysis.unifiedProfile.timeline.length,
        reasoning: analysis.reasoning.substring(0, 200) + '...',
        sampleDetailedTimeline: analysis.unifiedProfile.timeline.slice(0, 5).map(event => ({
          date: event.date,
          title: event.title,
          description: event.description,
          detailedDescription: event.detailedDescription,
          category: event.category,
          impact: event.impact
        }))
      }
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Enhanced AI test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}