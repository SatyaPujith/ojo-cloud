import { NextRequest, NextResponse } from 'next/server';
import { ComprehensiveDataCollector } from '@/lib/comprehensive-data-collector';
import { AIPersonAnalyzer } from '@/lib/ai-person-analyzer';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'Satya Pujith';

    console.log('=== TESTING COMPREHENSIVE SYSTEM ===');
    console.log('Query:', query);

    // Step 1: Test data collection
    console.log('Step 1: Collecting comprehensive data...');
    const dataCollector = new ComprehensiveDataCollector();
    const comprehensiveData = await dataCollector.collectAllData(query);

    console.log(`Collected data from ${comprehensiveData.collectedSources.length} sources`);

    // Step 2: Test AI analysis
    console.log('Step 2: Analyzing with AI...');
    const aiAnalyzer = new AIPersonAnalyzer();
    const aiAnalysis = await aiAnalyzer.analyzeAllData(comprehensiveData);

    console.log(`AI found ${aiAnalysis.distinctPersonsFound} distinct persons`);

    const response = {
      query,
      dataCollection: {
        totalSources: comprehensiveData.totalSources,
        collectedSources: comprehensiveData.collectedSources.length,
        sampleSources: comprehensiveData.collectedSources.slice(0, 3).map(s => ({
          platform: s.platform,
          title: s.title,
          hasContent: !!s.extractedText,
          contentLength: s.extractedText?.length || 0,
          datesFound: s.dates?.length || 0,
          eventsFound: s.events?.length || 0,
          error: s.error
        }))
      },
      aiAnalysis: {
        distinctPersonsFound: aiAnalysis.distinctPersonsFound,
        totalSourcesAnalyzed: aiAnalysis.totalSourcesAnalyzed,
        persons: aiAnalysis.persons.map(p => ({
          name: p.refinedProfile.name,
          profession: p.refinedProfile.profession,
          timelineEvents: p.comprehensiveTimeline.length,
          sourcesUsed: p.sources.length,
          sampleTimelineEvents: p.comprehensiveTimeline.slice(0, 3).map(t => ({
            date: t.date,
            title: t.title,
            category: t.category
          }))
        })),
        reasoning: aiAnalysis.aiReasoning
      }
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Comprehensive system test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}