import { NextRequest, NextResponse } from 'next/server';
import { searchWikipedia } from '@/lib/wiki';
import { AIPersonAnalyzer } from '@/lib/ai-person-analyzer';

// Handle CORS preflight requests
export async function OPTIONS(request: NextRequest) {
  const response = NextResponse.json({}, { status: 200 });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.headers.set('Access-Control-Max-Age', '86400');
  return response;
}

export async function POST(request: NextRequest) {
  try {
    const { personName } = await request.json();
    
    if (!personName) {
      const response = NextResponse.json({ error: 'Person name is required' }, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return response;
    }

    console.log(`🧪 Testing Wikipedia-first strategy for: ${personName}`);

    // STEP 1: Always try Wikipedia first to get rich biographical data
    console.log('📚 Step 1: Searching Wikipedia for comprehensive biographical data...');
    
    try {
      const wikipediaResults = await searchWikipedia(personName);
      
      if (wikipediaResults.length > 0) {
        console.log(`✅ Found Wikipedia data! Using rich Wikipedia content for ${personName}`);
        
        // Use Wikipedia data as primary source for comprehensive timeline
        const wikipediaData = wikipediaResults[0];
        
        const wikipediaComprehensiveData = {
          query: personName,
          totalSources: 1,
          collectedSources: [{
            url: wikipediaData.url,
            title: personName,
            snippet: wikipediaData.extract,
            platform: 'wikipedia',
            extractedText: wikipediaData.fullText || wikipediaData.extract,
            fullContent: wikipediaData.fullText,
            dates: wikipediaData.timeline?.map((t: any) => t.date) || [],
            events: wikipediaData.timeline?.map((t: any) => t.event_text) || [],
            personalInfo: {
              name: personName,
              biography: wikipediaData.extract,
              timeline: wikipediaData.timeline || [],
              profileImage: wikipediaData.image?.url
            }
          }],
          rawSearchResults: []
        };
        
        console.log('🤖 Processing Wikipedia data with AI for comprehensive timeline...');
        
        // Use AI to process Wikipedia data and create comprehensive timeline
        const aiAnalyzer = new AIPersonAnalyzer();
        const aiAnalysis = await aiAnalyzer.analyzeAllData(wikipediaComprehensiveData);
        
        if (aiAnalysis.persons.length > 0) {
          const wikipediaPerson = aiAnalysis.persons[0];
          
          // Generate enhanced timeline from Wikipedia data
          const enhancedPerson = await aiAnalyzer.generateComprehensiveTimeline(wikipediaPerson);
          
          console.log(`✅ Wikipedia success: Generated rich timeline with ${enhancedPerson.comprehensiveTimeline.length} events from Wikipedia`);
          
          const response = NextResponse.json({
            success: true,
            strategy: 'wikipedia-first',
            person: {
              name: enhancedPerson.name,
              profession: enhancedPerson.refinedProfile.profession,
              company: enhancedPerson.refinedProfile.company,
              location: enhancedPerson.refinedProfile.location,
              bio: enhancedPerson.refinedProfile.bio,
              profileImage: enhancedPerson.refinedProfile.profileImage
            },
            timeline: enhancedPerson.comprehensiveTimeline.map(event => ({
              date: event.date,
              title: event.title,
              description: event.description,
              detailedDescription: event.detailedDescription,
              category: event.category,
              source: event.source,
              confidence: event.confidence
            })),
            analysis: {
              totalEvents: enhancedPerson.comprehensiveTimeline.length,
              sources: enhancedPerson.sources.length,
              dataSource: 'Wikipedia + AI Enhancement',
              message: `Successfully generated comprehensive timeline with ${enhancedPerson.comprehensiveTimeline.length} events from Wikipedia data`
            }
          });
          response.headers.set('Access-Control-Allow-Origin', '*');
          return response;
        }
      }
    } catch (wikipediaError) {
      console.log(`⚠️ Wikipedia search failed: ${wikipediaError instanceof Error ? wikipediaError.message : 'Unknown error'}`);
    }
    
    // STEP 2: Fallback to existing data if Wikipedia doesn't have good results
    console.log('🌐 Step 2: Wikipedia not available, using fallback approach...');
    
    const response = NextResponse.json({
      success: true,
      strategy: 'fallback',
      message: `Wikipedia data not available for ${personName}, would use existing disambiguation data in real scenario`,
      person: {
        name: personName,
        profession: 'Unknown',
        timeline: []
      },
      analysis: {
        totalEvents: 0,
        dataSource: 'Existing Data (Fallback)',
        message: 'Wikipedia not available, using existing data'
      }
    });
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;

  } catch (error) {
    console.error('❌ Person selection test failed:', error);
    
    const errorResponse = NextResponse.json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        stack: error instanceof Error ? error.stack : undefined
      }
    }, { status: 500 });
    errorResponse.headers.set('Access-Control-Allow-Origin', '*');
    return errorResponse;
  }
}