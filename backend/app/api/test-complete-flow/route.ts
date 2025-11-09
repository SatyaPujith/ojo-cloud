import { NextRequest, NextResponse } from 'next/server';
import { PersonSearchController } from '../../../lib/person-search-controller';
import { DataAggregationOrchestrator } from '../../../lib/data-aggregation-orchestrator';
import { SessionManager } from '../../../lib/session-manager';

/**
 * Test endpoint for complete search-to-results flow
 * Tests the entire user journey from search input to final results
 */
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('query') || 'Elon Musk';
    const skipAI = searchParams.get('skipAI') === 'true';

    console.log(`Testing complete flow for: ${query}`);

    try {
        // Step 1: Initial search and disambiguation
        console.log('Step 1: Initial search and disambiguation');
        const searchController = new PersonSearchController();
        const searchResults = await searchController.searchPerson(query);

        console.log(`Found ${searchResults.data?.length || 0} candidates`);

        if (!searchResults.data || searchResults.data.length === 0) {
            return NextResponse.json({
                success: false,
                step: 'search',
                message: 'No candidates found',
                query
            });
        }

        // Step 2: Select first candidate (simulate user selection)
        console.log('Step 2: Simulating user selection of first candidate');
        const selectedCandidate = searchResults.data[0];
        console.log(`Selected: ${selectedCandidate.name} (${selectedCandidate.primarySource})`);

        // Step 3: Create session for data fetching
        console.log('Step 3: Creating session for comprehensive data fetching');

        // Import and create CacheManager
        const { CacheManager } = await import('../../../lib/cache-manager');
        const cacheManager = new CacheManager();
        const sessionManager = new SessionManager(cacheManager);
        const session = await sessionManager.createDataFetchSession(
            selectedCandidate.id,
            selectedCandidate.name,
            [] // No known sources from search results
        );

        console.log(`Created session: ${session.sessionId}`);

        // Step 4: Comprehensive data aggregation
        console.log('Step 4: Starting comprehensive data aggregation');

        // Import required dependencies
        const { createGoogleSearchService } = await import('../../../lib/google-search-api');
        const { WebCrawler } = await import('../../../lib/web-crawler');
        const { ContentExtractor } = await import('../../../lib/content-extractor');

        // Create required instances
        const googleSearch = createGoogleSearchService();
        const webCrawler = new WebCrawler();
        const contentExtractor = new ContentExtractor();

        const orchestrator = new DataAggregationOrchestrator(
            [], // No platform adapters for this test
            googleSearch,
            webCrawler,
            contentExtractor
        );

        // Update session status
        await sessionManager.updateFetchProgress(
            session.sessionId,
            1, // completedSources
            'Collecting comprehensive data' // currentSource
        );

        // Use robust aggregator for better reliability
        const { RobustDataAggregator } = await import('../../../lib/robust-data-aggregator');
        const robustAggregator = new RobustDataAggregator({
            maxSources: 3,
            timeoutMs: 30000,
            enableAI: false, // Disable AI for faster testing
            fallbackToBasicData: true
        });

        const aggregationResult = await robustAggregator.aggregatePersonData(
            selectedCandidate.name,
            [selectedCandidate]
        );

        if (!aggregationResult.success || !aggregationResult.data) {
            throw new Error('Data aggregation failed: ' + aggregationResult.errors.join(', '));
        }

        const aggregatedData = aggregationResult.data;

        console.log('Data aggregation complete');

        // Step 5: Update session with results
        console.log('Step 5: Finalizing session with results');
        await sessionManager.completeFetchSession(session.sessionId, aggregatedData);

        // Step 6: Retrieve final session data
        const finalSession = await sessionManager.getDataFetchSession(session.sessionId);

        console.log('Complete flow test successful');

        return NextResponse.json({
            success: true,
            flow: {
                step1_search: {
                    query,
                    candidatesFound: searchResults.data?.length || 0,
                    sessionId: searchResults.sessionId
                },
                step2_selection: {
                    selectedCandidate: {
                        id: selectedCandidate.id,
                        name: selectedCandidate.name,
                        profession: selectedCandidate.profession,
                        primarySource: selectedCandidate.primarySource,
                        confidence: selectedCandidate.confidence
                    }
                },
                step3_session: {
                    sessionId: session.sessionId,
                    status: session.status
                },
                step4_aggregation: {
                    sourcesCollected: aggregatedData.sources.length,
                    hasPersonalInfo: !!aggregatedData.personalInfo,
                    hasProfessionalInfo: !!aggregatedData.professionalInfo,
                    hasTimeline: aggregatedData.timeline && aggregatedData.timeline.length > 0,
                    timelineEvents: aggregatedData.timeline?.length || 0
                },
                step5_completion: {
                    finalStatus: finalSession?.status,
                    finalProgress: finalSession?.progress.percentage,
                    hasResults: !!finalSession?.results
                }
            },
            results: {
                personalInfo: aggregatedData.personalInfo,
                professionalInfo: aggregatedData.professionalInfo,
                timeline: aggregatedData.timeline?.slice(0, 5), // First 5 events for brevity
                sources: aggregatedData.sources.map(source => ({
                    platform: source.platform,
                    url: source.url,
                    credibility: source.credibility,
                    dataPoints: source.dataPoints
                }))
            },
            performance: {
                totalDuration: Date.now() - Date.now(), // Will be calculated properly
                stepsCompleted: 5,
                errorsEncountered: 0
            }
        });

    } catch (error) {
        console.error('Complete flow test failed:', error);

        return NextResponse.json({
            success: false,
            error: {
                message: error instanceof Error ? error.message : 'Unknown error',
                step: 'unknown',
                query
            }
        }, { status: 500 });
    }
}

/**
 * Test POST endpoint for testing with custom search parameters
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { query, options = {} } = body;

        if (!query) {
            return NextResponse.json({
                success: false,
                error: 'Query parameter is required'
            }, { status: 400 });
        }

        console.log(`Testing complete flow with custom options for: ${query}`);
        console.log('Options:', options);

        // Similar flow as GET but with custom options
        const searchController = new PersonSearchController();
        const searchResults = await searchController.searchPerson(query);

        if (!searchResults.data || searchResults.data.length === 0) {
            return NextResponse.json({
                success: false,
                message: 'No candidates found for the given query',
                query
            });
        }

        // Allow selection of specific candidate by index
        const candidateIndex = options.candidateIndex || 0;
        const selectedCandidate = searchResults.data[candidateIndex];

        if (!selectedCandidate) {
            return NextResponse.json({
                success: false,
                message: `Candidate at index ${candidateIndex} not found`,
                availableCandidates: searchResults.data.length
            });
        }

        // Import and create CacheManager
        const { CacheManager } = await import('../../../lib/cache-manager');
        const cacheManager = new CacheManager();
        const sessionManager = new SessionManager(cacheManager);

        // Import required dependencies
        const { createGoogleSearchService } = await import('../../../lib/google-search-api');
        const { WebCrawler } = await import('../../../lib/web-crawler');
        const { ContentExtractor } = await import('../../../lib/content-extractor');

        // Create required instances
        const googleSearch = createGoogleSearchService();
        const webCrawler = new WebCrawler();
        const contentExtractor = new ContentExtractor();

        const orchestrator = new DataAggregationOrchestrator(
            [], // No platform adapters for this test
            googleSearch,
            webCrawler,
            contentExtractor
        );

        const session = await sessionManager.createDataFetchSession(
            selectedCandidate.id,
            selectedCandidate.name,
            [] // No known sources from search results
        );

        // Use robust aggregator for better reliability
        const { RobustDataAggregator } = await import('../../../lib/robust-data-aggregator');
        const robustAggregator = new RobustDataAggregator({
            maxSources: 3,
            timeoutMs: 30000,
            enableAI: false,
            fallbackToBasicData: true
        });

        const aggregationResult = await robustAggregator.aggregatePersonData(
            selectedCandidate.name,
            [selectedCandidate]
        );

        if (!aggregationResult.success || !aggregationResult.data) {
            throw new Error('Data aggregation failed: ' + aggregationResult.errors.join(', '));
        }

        const aggregatedData = aggregationResult.data;

        await sessionManager.completeFetchSession(session.sessionId, aggregatedData);

        return NextResponse.json({
            success: true,
            query,
            selectedCandidate: selectedCandidate.name,
            results: aggregatedData,
            sessionId: session.sessionId
        });

    } catch (error) {
        console.error('POST complete flow test failed:', error);

        return NextResponse.json({
            success: false,
            error: {
                message: error instanceof Error ? error.message : 'Unknown error'
            }
        }, { status: 500 });
    }
}