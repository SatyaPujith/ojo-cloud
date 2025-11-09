import { NextRequest, NextResponse } from 'next/server';
import { searchAllSources } from '../../../../lib/multi-source';
import { GeminiAIService } from '../../../../lib/gemini-ai-service';
import { ProfessionalScraper } from '../../../../lib/professional-scraper';

/**
 * Comprehensive Person Data Fetching API
 * 
 * This endpoint:
 * 1. Searches all available sources for the person
 * 2. Scrapes content from all found URLs
 * 3. Sends all collected data to Gemini AI for analysis
 * 4. Returns a comprehensive timeline with source links
 */
export async function POST(request: NextRequest) {
  try {
    const { personId, personName } = await request.json();

    if (!personName) {
      return NextResponse.json({
        success: false,
        error: 'Person name is required'
      }, { status: 400 });
    }

    console.log(`Starting comprehensive data collection for: ${personName}`);

    // Step 1: Search all sources
    console.log('Step 1: Searching all available sources...');
    const searchResults = await searchAllSources(personName);
    console.log(`Found ${searchResults.length} search results from multiple sources`);

    if (searchResults.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'No search results found for this person'
      });
    }

    // Step 2: Collect and scrape data from all sources
    console.log('Step 2: Collecting detailed data from all sources...');
    const scraper = new ProfessionalScraper();
    const detailedSources = [];

    for (const result of searchResults.slice(0, 10)) { // Limit to top 10 sources
      try {
        const sourceData = {
          title: result.name || result.descriptor || 'Unknown',
          snippet: result.snippet || result.descriptor || '',
          url: result.source_url || '#',
          source: result.source_type || 'unknown',
          confidence: result.confidence || 0.5,
          fullContent: '',
          extractedDates: [] as string[],
          extractedEvents: [] as string[]
        };

        // Try to scrape full content if URL is available and scrapable
        if (result.source_url && scraper.isScrapableUrl(result.source_url)) {
          console.log(`Scraping content from: ${result.source_url}`);
          const scrapingResult = await scraper.scrapeUrl(result.source_url);
          
          if (scrapingResult.success && scrapingResult.content) {
            sourceData.fullContent = scrapingResult.content.text;
            
            // Extract basic info from scraped content
            const extractedInfo = scraper.extractBasicInfo(scrapingResult.content.text, result.source_url);
            if (extractedInfo.title) sourceData.title = extractedInfo.title;
            if (extractedInfo.description) sourceData.snippet = extractedInfo.description;
            
            // Extract dates and events from content
            sourceData.extractedDates = extractDatesFromText(scrapingResult.content.text);
            sourceData.extractedEvents = extractEventsFromText(scrapingResult.content.text);
          } else {
            console.warn(`Failed to scrape ${result.source_url}: ${scrapingResult.error?.message}`);
          }
        }

        detailedSources.push(sourceData);
      } catch (error) {
        console.warn(`Error processing source ${result.source_url}:`, error);
        // Continue with other sources
      }
    }

    console.log(`Successfully collected data from ${detailedSources.length} sources`);

    // Step 3: Send all data to Gemini AI for comprehensive analysis
    console.log('Step 3: Sending all collected data to Gemini AI for analysis...');
    const geminiAI = new GeminiAIService();
    
    const analysisRequest = {
      searchQuery: personName,
      searchResults: detailedSources.map(source => ({
        title: source.title,
        snippet: source.snippet,
        url: source.url,
        source: source.source
      })),
      detailedSources: detailedSources,
      wikipediaData: detailedSources.find(s => s.source === 'wikipedia') ? {
        extract: detailedSources.find(s => s.source === 'wikipedia')?.snippet || '',
        fullText: detailedSources.find(s => s.source === 'wikipedia')?.fullContent || '',
        timeline: []
      } : undefined
    };

    const aiAnalysis = await geminiAI.analyzePersonData(analysisRequest);
    console.log('AI analysis completed successfully');
    console.log('AI Analysis result:', {
      hasUnifiedProfile: !!aiAnalysis.unifiedProfile,
      timelineLength: aiAnalysis.unifiedProfile?.timeline?.length || 0,
      sampleTimelineEvent: aiAnalysis.unifiedProfile?.timeline?.[0],
      confidence: aiAnalysis.confidence
    });

    // Step 4: Format the response with comprehensive timeline and source links
    const comprehensiveData = {
      personalInfo: {
        name: personName,
        dateOfBirth: aiAnalysis.unifiedProfile?.dateOfBirth,
        location: aiAnalysis.unifiedProfile?.placeOfBirth,
        education: aiAnalysis.unifiedProfile?.education || []
      },
      professionalInfo: {
        currentRole: aiAnalysis.unifiedProfile?.currentPosition,
        company: aiAnalysis.unifiedProfile?.companies?.[0],
        experience: [],
        skills: []
      },
      socialPresence: {
        platforms: detailedSources
          .filter(source => source.url !== '#')
          .map(source => ({
            platform: source.source,
            url: source.url,
            verified: source.confidence > 0.8
          }))
      },
      achievements: aiAnalysis.unifiedProfile?.achievements || [],
      timeline: generateTimelineData(aiAnalysis, detailedSources, personName),
      sources: detailedSources.map(source => ({
        platform: source.source,
        url: source.url,
        credibility: {
          score: source.confidence,
          factors: ['search_ranking', 'content_analysis'],
          verificationStatus: source.confidence > 0.8 ? 'verified' : 'unverified'
        },
        lastUpdated: new Date().toISOString(),
        dataPoints: [
          source.title ? 'title' : null,
          source.snippet ? 'description' : null,
          source.fullContent ? 'full_content' : null,
          source.extractedDates.length > 0 ? 'dates' : null,
          source.extractedEvents.length > 0 ? 'events' : null
        ].filter(Boolean)
      })),
      metadata: {
        sourcesProcessed: detailedSources.length,
        aiAnalysisConfidence: aiAnalysis.confidence,
        processingTime: Date.now(),
        totalTimelineEvents: aiAnalysis.unifiedProfile?.timeline?.length || 0
      }
    };

    console.log(`Comprehensive data collection completed. Generated ${comprehensiveData.timeline.length} timeline events from ${detailedSources.length} sources`);

    return NextResponse.json({
      success: true,
      data: comprehensiveData,
      progress: {
        completed: detailedSources.length,
        total: detailedSources.length,
        currentSource: 'Analysis complete'
      }
    });

  } catch (error) {
    console.error('Comprehensive data collection failed:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        code: 'COMPREHENSIVE_DATA_ERROR'
      }
    }, { status: 500 });
  }
}

/**
 * Extract dates from text content
 */
function extractDatesFromText(text: string): string[] {
  if (!text) return [];

  const datePatterns = [
    /\b(\d{4})\b/g, // Years like 2020
    /\b(\d{1,2}\/\d{1,2}\/\d{4})\b/g, // MM/DD/YYYY
    /\b(\d{1,2}-\d{1,2}-\d{4})\b/g, // MM-DD-YYYY
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/gi, // Month DD, YYYY
  ];

  const dates: string[] = [];
  datePatterns.forEach(pattern => {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      dates.push(match[0]);
    }
  });

  return [...new Set(dates)].slice(0, 20); // Remove duplicates and limit
}

/**
 * Extract events from text content
 */
function extractEventsFromText(text: string): string[] {
  if (!text) return [];

  const eventPatterns = [
    /\b(founded|established|created|launched|started|began|joined|became|appointed|elected|graduated|received|awarded|won|published|released)\s+[^.!?]*[.!?]/gi,
    /\b(born|died|married|divorced|retired)\s+[^.!?]*[.!?]/gi,
    /\bIn\s+\d{4}[^.!?]*[.!?]/gi,
  ];

  const events: string[] = [];
  eventPatterns.forEach(pattern => {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      events.push(match[0].trim());
    }
  });

  return events.slice(0, 15); // Limit to top 15 events per source
}

/**
 * Generate timeline data from AI analysis or fallback to extracted data
 */
function generateTimelineData(aiAnalysis: any, detailedSources: any[], personName: string): any[] {
  let timeline: any[] = [];

  // First, try to use AI-generated timeline
  if (aiAnalysis.unifiedProfile?.timeline && aiAnalysis.unifiedProfile.timeline.length > 0) {
    console.log(`Using AI-generated timeline with ${aiAnalysis.unifiedProfile.timeline.length} events`);
    timeline = aiAnalysis.unifiedProfile.timeline.map((event: any) => ({
      date: event.date,
      title: event.title,
      description: event.description,
      detailedDescription: event.detailedDescription,
      category: event.category,
      source: event.source,
      confidence: event.confidence,
      sourceUrl: findSourceUrlForEvent(event, detailedSources),
      relatedInfo: event.relatedInfo
    }));
  } else {
    // Fallback: Generate timeline from extracted data
    console.log('AI did not generate timeline, creating from extracted data');
    timeline = generateFallbackTimeline(detailedSources, personName);
  }

  console.log(`Final timeline has ${timeline.length} events`);
  return timeline;
}

/**
 * Generate fallback timeline from extracted source data
 */
function generateFallbackTimeline(detailedSources: any[], personName: string): any[] {
  const timeline: any[] = [];
  const currentYear = new Date().getFullYear();

  // Add basic profile event
  timeline.push({
    date: currentYear.toString(),
    title: `${personName} Profile`,
    description: `Comprehensive profile information for ${personName}`,
    detailedDescription: `This profile has been compiled from multiple sources including ${detailedSources.map(s => s.source).join(', ')}.`,
    category: 'personal',
    source: 'Multi-Source Analysis',
    confidence: 0.9,
    sourceUrl: detailedSources[0]?.url || '#'
  });

  // Extract timeline events from source data
  for (const source of detailedSources) {
    // Add events from extracted events
    if (source.extractedEvents && source.extractedEvents.length > 0) {
      for (const eventText of source.extractedEvents.slice(0, 3)) { // Limit to 3 per source
        const yearMatch = eventText.match(/\b(19\d{2}|20\d{2})\b/);
        const year = yearMatch ? yearMatch[0] : currentYear.toString();
        
        timeline.push({
          date: year,
          title: eventText.substring(0, 50) + (eventText.length > 50 ? '...' : ''),
          description: eventText,
          detailedDescription: `From ${source.source}: ${eventText}`,
          category: categorizeEvent(eventText),
          source: source.source,
          confidence: source.confidence || 0.7,
          sourceUrl: source.url
        });
      }
    }

    // Add events from extracted dates with context
    if (source.extractedDates && source.extractedDates.length > 0) {
      for (const date of source.extractedDates.slice(0, 2)) { // Limit to 2 per source
        if (date.match(/^\d{4}$/)) { // Only year dates
          timeline.push({
            date: date,
            title: `${personName} - ${date}`,
            description: `Significant year in ${personName}'s life`,
            detailedDescription: `Based on information from ${source.source}, ${date} was a significant year for ${personName}.`,
            category: 'milestone',
            source: source.source,
            confidence: 0.6,
            sourceUrl: source.url
          });
        }
      }
    }
  }

  // Remove duplicates and sort by date
  const uniqueTimeline = timeline.filter((event, index, array) => 
    array.findIndex(e => e.title === event.title && e.date === event.date) === index
  );

  return uniqueTimeline.sort((a, b) => parseInt(a.date) - parseInt(b.date));
}

/**
 * Categorize event text into timeline categories
 */
function categorizeEvent(eventText: string): string {
  const text = eventText.toLowerCase();
  
  if (text.includes('born') || text.includes('birth')) return 'birth';
  if (text.includes('graduated') || text.includes('education') || text.includes('university') || text.includes('school')) return 'education';
  if (text.includes('joined') || text.includes('started') || text.includes('career') || text.includes('work')) return 'career';
  if (text.includes('awarded') || text.includes('won') || text.includes('received') || text.includes('achievement')) return 'achievement';
  if (text.includes('married') || text.includes('family') || text.includes('personal')) return 'personal';
  
  return 'milestone';
}

/**
 * Find the most relevant source URL for a timeline event
 */
function findSourceUrlForEvent(event: any, sources: any[]): string {
  // Try to match event source with available sources
  if (event.source) {
    const matchingSource = sources.find(s => 
      s.source === event.source || 
      s.title.toLowerCase().includes(event.source.toLowerCase())
    );
    if (matchingSource && matchingSource.url !== '#') {
      return matchingSource.url;
    }
  }

  // Try to find source that mentions the event
  const relevantSource = sources.find(s => 
    s.snippet.toLowerCase().includes(event.title.toLowerCase()) ||
    s.fullContent.toLowerCase().includes(event.title.toLowerCase())
  );

  return relevantSource?.url || sources[0]?.url || '#';
}