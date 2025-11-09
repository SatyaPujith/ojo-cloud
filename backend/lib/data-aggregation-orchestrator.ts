import {
    AggregatedPersonData,
    Person,
    DataSource,
    CredibilityScore,
    PersonalInfo,
    ProfessionalInfo,
    SocialPresence,
    Achievement,
    Publication,
    Project,
    PlatformAdapter,
    WorkExperience
} from './person-search-types';
import { GeminiAIService, PersonAnalysisRequest } from './gemini-ai-service';
import { ProfileScraper, ScrapedProfileData } from './profile-scraper';
import { EnhancedSearchProcessor } from './enhanced-search-processor';
import { ComprehensiveDataCollector } from './comprehensive-data-collector';
import { AIPersonAnalyzer, AnalyzedPerson } from './ai-person-analyzer';
import { GoogleSearchAPIService, ProcessedSearchResult } from './google-search-api';
import { WebCrawler } from './web-crawler';
import { ContentExtractor } from './content-extractor';
import { ScrapingJob } from './web-scraping-types';
import { SourceAttributionManager } from './source-attribution-manager';
import { elasticsearchService, ElasticsearchPersonData } from './elasticsearch-service';

/**
 * DataAggregationOrchestrator
 * 
 * Coordinates parallel data fetching from multiple sources, handles data merging,
 * conflict resolution, and source prioritization with credibility scoring.
 * 
 * Requirements: 2.3, 5.4
 */
export class DataAggregationOrchestrator {
    private platformAdapters: Map<string, PlatformAdapter> = new Map();
    private googleSearch: GoogleSearchAPIService;
    private webCrawler: WebCrawler;
    private contentExtractor: ContentExtractor;
    private sourceAttributionManager: SourceAttributionManager;
    private geminiAI: GeminiAIService;
    private profileScraper: ProfileScraper;
    private enhancedProcessor: EnhancedSearchProcessor;
    private dataCollector: ComprehensiveDataCollector;
    private aiAnalyzer: AIPersonAnalyzer;

    constructor(
        platformAdapters: PlatformAdapter[],
        googleSearch: GoogleSearchAPIService,
        webCrawler: WebCrawler,
        contentExtractor: ContentExtractor,
        sourceAttributionManager?: SourceAttributionManager
    ) {
        // Register platform adapters
        platformAdapters.forEach(adapter => {
            this.platformAdapters.set(adapter.platform, adapter);
        });

        this.googleSearch = googleSearch;
        this.webCrawler = webCrawler;
        this.contentExtractor = contentExtractor;
        this.sourceAttributionManager = sourceAttributionManager || new SourceAttributionManager();
        this.geminiAI = new GeminiAIService();
        this.profileScraper = new ProfileScraper();
        this.enhancedProcessor = new EnhancedSearchProcessor();
        this.dataCollector = new ComprehensiveDataCollector();
        this.aiAnalyzer = new AIPersonAnalyzer();
    }

    /**
     * Aggregate person data with Elasticsearch-first, then Wikipedia-first strategy when user confirms a person
     */
    async aggregatePersonData(
        personId: string,
        personName: string,
        knownSources?: string[],
        progressCallback?: (message: string) => void
    ): Promise<AggregatedPersonData> {
        try {
            // Clear previous attribution data
            this.sourceAttributionManager.clear();

            console.log(`🎯 User confirmed person selection: ${personName}`);
            console.log(`📋 Starting Elasticsearch-first, then Wikipedia-first strategy...`);

            // Helper function to update progress
            const updateProgress = (message: string) => {
                console.log(message);
                if (progressCallback) {
                    progressCallback(message);
                }
            };

            // STEP 0: Check Elasticsearch first for cached data
            updateProgress('🔍 Searching Elasticsearch cache for existing data...');

            try {
                const cachedData = await elasticsearchService.searchPersonByName(personName);

                if (cachedData) {
                    updateProgress(`✅ Found cached data in Elasticsearch for ${personName}!`);
                    console.log(`🚀 Using cached Elasticsearch data for: ${personName}`);
                    console.log(`📊 Cached timeline events: ${cachedData.timeline?.length || 0}`);
                    console.log(`📚 Cached data sources: ${cachedData.sources?.length || 0}`);

                    // Normalize Elasticsearch sources to match DataSource type requirements
                    const normalizedSources = (cachedData.sources || []).map(source => ({
                        platform: source.platform,
                        url: source.url,
                        credibility: source.credibility || {
                            score: 0.5,
                            factors: ['cached_data'],
                            verificationStatus: 'unverified' as const
                        },
                        lastUpdated: source.lastUpdated || new Date(),
                        dataPoints: source.dataPoints || ['general_info']
                    }));

                    // Normalize timeline events to match TimelineEvent type requirements
                    const normalizedTimeline = (cachedData.timeline || []).map(event => ({
                        date: event.date,
                        title: event.title,
                        description: event.description,
                        category: this.normalizeTimelineCategory(event.category),
                        source: event.source,
                        confidence: 0.5 // Default confidence for cached data
                    }));

                    // Convert Elasticsearch data to AggregatedPersonData format
                    return {
                        sources: normalizedSources,
                        personalInfo: cachedData.personalInfo || {},
                        professionalInfo: cachedData.professionalInfo || {},
                        achievements: cachedData.achievements || [],
                        timeline: normalizedTimeline
                    };
                } else {
                    updateProgress('📝 No cached data found in Elasticsearch, proceeding with fresh data collection...');
                }
            } catch (elasticsearchError) {
                console.warn('⚠️ Elasticsearch search failed, proceeding with normal flow:', elasticsearchError);
                updateProgress('⚠️ Elasticsearch unavailable, proceeding with fresh data collection...');
            }

            // STEP 1: Search Wikipedia first when user confirms a person
            updateProgress('🔍 Searching Wikipedia for comprehensive biographical data...');
            const { searchWikipedia } = await import('./wiki');
            const wikipediaResults = await searchWikipedia(personName);

            if (wikipediaResults.length > 0) {
                updateProgress(`✅ Found Wikipedia data! Processing rich content for ${personName}...`);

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

                updateProgress('🤖 Analyzing Wikipedia data with AI...');

                // Use AI to process Wikipedia data and create comprehensive timeline
                const aiAnalysis = await this.aiAnalyzer.analyzeAllData(wikipediaComprehensiveData);

                if (aiAnalysis.persons.length > 0) {
                    const wikipediaPerson = aiAnalysis.persons[0];

                    updateProgress('⚡ Generating comprehensive timeline from Wikipedia data...');

                    // Generate enhanced timeline from Wikipedia data
                    const enhancedPerson = await this.aiAnalyzer.generateComprehensiveTimeline(wikipediaPerson);

                    updateProgress(`✅ Wikipedia success: Generated rich timeline with ${enhancedPerson.comprehensiveTimeline.length} events`);

                    // Convert to AggregatedPersonData format
                    const aggregatedData = this.convertAnalyzedPersonToAggregatedData(enhancedPerson);

                    // Store in Elasticsearch for future use
                    this.storeInElasticsearch(personId, personName, aggregatedData);

                    return aggregatedData;
                }
            }

            // STEP 2: If Wikipedia not found, use already collected data
            updateProgress('🌐 Wikipedia not available, using comprehensive data collection...');

            // Check if this is an AI-analyzed profile (from comprehensive analysis)
            if (personId.startsWith('ai_analyzed_')) {
                updateProgress('🤖 Processing AI-analyzed profile...');
                return await this.processAIAnalyzedProfile(personId, personName);
            }

            // Check if this is an enhanced profile (from search results)
            if (personId.startsWith('enhanced_')) {
                updateProgress('⚡ Processing enhanced profile...');
                return await this.processEnhancedProfile(personId, personName);
            }

            // Step 3: Collect data from all available sources (fallback for non-enhanced profiles)
            updateProgress('📊 Collecting data from multiple sources...');
            const allSourceData = await this.collectAllSourceData(personName);

            // Step 4: Use Gemini AI to analyze and unify the data
            updateProgress('🧠 Analyzing collected data with AI...');
            const aiAnalysis = await this.analyzeWithAI(personName, allSourceData);

            // Step 5: Create aggregated data from AI analysis
            updateProgress('⚡ Creating comprehensive profile...');
            const aggregatedData = await this.createAggregatedDataFromAI(aiAnalysis, allSourceData);

            updateProgress(`✅ Profile complete: ${aggregatedData.timeline?.length || 0} timeline events generated`);

            // Store the aggregated data in Elasticsearch for future use
            this.storeInElasticsearch(personId, personName, aggregatedData);

            return aggregatedData;

        } catch (error) {
            console.error('Wikipedia-first data aggregation error:', error);

            // Fallback to basic aggregation
            const updateProgress = (message: string) => {
                console.log(message);
                if (progressCallback) {
                    progressCallback(message);
                }
            };

            updateProgress('⚠️ Using fallback data collection...');
            return await this.fallbackToBasicAggregation(personName);
        }
    }

    /**
     * Process AI-analyzed profile with comprehensive timeline using Wikipedia-first strategy
     */
    private async processAIAnalyzedProfile(personId: string, personName: string): Promise<AggregatedPersonData> {
        console.log(`🤖 Processing AI-analyzed profile for: ${personName}`);
        console.log(`🔍 Strategy: Elasticsearch-first, then Wikipedia-first for rich biographical data`);

        try {
            // STEP 0: Check Elasticsearch first for cached data
            console.log('� Searchinge Elasticsearch cache for existing data...');

            try {
                const cachedData = await elasticsearchService.searchPersonByName(personName);

                if (cachedData) {
                    console.log(`✅ Found cached data in Elasticsearch for ${personName}!`);
                    console.log(`🚀 Using cached Elasticsearch data for: ${personName}`);
                    console.log(`📊 Cached timeline events: ${cachedData.timeline?.length || 0}`);
                    console.log(`📚 Cached data sources: ${cachedData.sources?.length || 0}`);

                    // Normalize Elasticsearch sources to match DataSource type requirements
                    const normalizedSources = (cachedData.sources || []).map(source => ({
                        platform: source.platform,
                        url: source.url,
                        credibility: source.credibility || {
                            score: 0.5,
                            factors: ['cached_data'],
                            verificationStatus: 'unverified' as const
                        },
                        lastUpdated: source.lastUpdated || new Date(),
                        dataPoints: source.dataPoints || ['general_info']
                    }));

                    // Normalize timeline events to match TimelineEvent type requirements
                    const normalizedTimeline = (cachedData.timeline || []).map(event => ({
                        date: event.date,
                        title: event.title,
                        description: event.description,
                        category: this.normalizeTimelineCategory(event.category),
                        source: event.source,
                        confidence: 0.5 // Default confidence for cached data
                    }));

                    // Convert Elasticsearch data to AggregatedPersonData format
                    return {
                        sources: normalizedSources,
                        personalInfo: cachedData.personalInfo || {},
                        professionalInfo: cachedData.professionalInfo || {},
                        achievements: cachedData.achievements || [],
                        timeline: normalizedTimeline
                    };
                } else {
                    console.log('📝 No cached data found in Elasticsearch, proceeding with fresh data collection...');
                }
            } catch (elasticsearchError) {
                console.warn('⚠️ Elasticsearch search failed, proceeding with normal flow:', elasticsearchError);
            }

            // STEP 1: Try Wikipedia first for rich biographical data
            console.log('📚 Step 1: Searching Wikipedia for comprehensive biographical data...');

            const { searchWikipedia } = await import('./wiki');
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
                const aiAnalysis = await this.aiAnalyzer.analyzeAllData(wikipediaComprehensiveData);

                if (aiAnalysis.persons.length > 0) {
                    const wikipediaPerson = aiAnalysis.persons[0];

                    // Generate enhanced timeline from Wikipedia data
                    const enhancedPerson = await this.aiAnalyzer.generateComprehensiveTimeline(wikipediaPerson);

                    console.log(`✅ Wikipedia success: Generated rich timeline with ${enhancedPerson.comprehensiveTimeline.length} events from Wikipedia`);

                    // Convert to AggregatedPersonData format
                    const aggregatedData = this.convertAnalyzedPersonToAggregatedData(enhancedPerson);

                    // Store in Elasticsearch for future use (15-day cache)
                    await this.storeInElasticsearch(personId, personName, aggregatedData);

                    return aggregatedData;
                }
            }

            // STEP 2: For AI-analyzed profiles, collect fresh data to ensure accuracy
            console.log('⚠️ Step 2: Wikipedia not available for AI-analyzed profile');
            console.log('🔄 Collecting fresh comprehensive data to ensure person-specific accuracy...');

            // We need to collect fresh data to ensure we get the right person's information
            // The hardcoded fallback was causing data mixing between different people
            const comprehensiveData = await this.dataCollector.collectAllData(personName);
            const aiAnalysis = await this.aiAnalyzer.analyzeAllData(comprehensiveData);

            // Find the matching analyzed person
            const matchingPerson = aiAnalysis.persons.find(p =>
                p.id === personId ||
                p.name.toLowerCase().includes(personName.toLowerCase()) ||
                this.normalizeId(p.name) === this.normalizeId(personName)
            ) || aiAnalysis.persons[0];

            if (!matchingPerson) {
                console.log('❌ No matching AI-analyzed person found, using minimal fallback');
                return {
                    sources: [],
                    personalInfo: {},
                    professionalInfo: {},
                    achievements: [],
                    timeline: [{
                        date: new Date().toISOString(),
                        title: `Profile for ${personName}`,
                        description: `Profile information for ${personName}`,
                        category: 'personal',
                        source: 'system'
                    }]
                };
            }

            console.log(`✅ Found AI-analyzed person: ${matchingPerson.name} with ${matchingPerson.comprehensiveTimeline.length} timeline events`);

            // Convert to AggregatedPersonData format with the correct person's data
            const aggregatedData = this.convertAnalyzedPersonToAggregatedData(matchingPerson);

            // Store in Elasticsearch for future use (15-day cache)
            await this.storeInElasticsearch(personId, personName, aggregatedData);

            return aggregatedData;

        } catch (error) {
            console.error('❌ Error processing AI-analyzed profile:', error);
            throw error;
        }
    }

    /**
     * Process enhanced profile with comprehensive timeline generation
     */
    private async processEnhancedProfile(personId: string, personName: string): Promise<AggregatedPersonData> {
        console.log(`Processing enhanced profile for: ${personName}`);

        try {
            // Step 1: Recreate enhanced profile from search results
            // In a real implementation, you'd store the enhanced profile or pass it through
            // For now, we'll do a fresh search and processing
            const { searchAllSources } = await import('./multi-source');
            const searchResults = await searchAllSources(personName);

            // Convert to PersonSearchResult format
            const convertedResults = searchResults.map((candidate, index) => {
                const normalizedName = candidate.name.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, '_');
                return {
                    id: `${normalizedName}_${candidate.source_type}`,
                    name: candidate.name,
                    profession: this.extractProfessionFromSnippet(candidate.snippet, candidate.descriptor),
                    primarySource: this.mapSourceType(candidate.source_type),
                    confidence: candidate.confidence,
                    previewData: {
                        profileImage: candidate.profile_image,
                        location: this.extractLocationFromSnippet(candidate.snippet),
                        company: this.extractCompanyFromSnippet(candidate.snippet, candidate.descriptor),
                        title: candidate.descriptor,
                        platforms: [this.mapSourceType(candidate.source_type)],
                        sourceUrl: candidate.source_url,
                        snippet: candidate.snippet
                    }
                };
            });

            // Step 2: Process with enhanced processor
            const enhancedProfiles = await this.enhancedProcessor.processSearchResults(personName, convertedResults);

            // Step 3: Find the matching enhanced profile
            const matchingProfile = enhancedProfiles.find(p => p.id === personId) || enhancedProfiles[0];

            if (!matchingProfile) {
                throw new Error('Enhanced profile not found');
            }

            // Step 4: Generate comprehensive timeline
            const comprehensiveData = await this.enhancedProcessor.generateComprehensiveTimeline(matchingProfile);

            // Step 5: Convert to AggregatedPersonData format
            return {
                sources: comprehensiveData.sources,
                personalInfo: comprehensiveData.personalInfo,
                professionalInfo: comprehensiveData.professionalInfo,
                socialPresence: {
                    platforms: matchingProfile.sources.map(s => ({
                        platform: s.platform,
                        url: s.url,
                        verified: false
                    }))
                },
                achievements: comprehensiveData.achievements,
                timeline: comprehensiveData.timeline
            };

        } catch (error) {
            console.error('Error processing enhanced profile:', error);
            throw error;
        }
    }

    /**
     * Collect comprehensive data from all available sources
     */
    private async collectAllSourceData(personName: string): Promise<{
        wikipedia?: any;
        googleResults?: any[];
        detailedSources: Array<{
            title: string;
            snippet: string;
            url: string;
            source: string;
            fullContent?: string;
            extractedDates?: string[];
            extractedEvents?: string[];
        }>;
        searchResults: Array<{
            title: string;
            snippet: string;
            url: string;
            source: string;
        }>;
    }> {
        const sourceData: any = {
            searchResults: [],
            detailedSources: []
        };

        try {
            // Get Wikipedia data with full text
            console.log('Collecting comprehensive Wikipedia data...');
            const wikipediaResults = await this.fetchFromWikipedia(personName);
            if (wikipediaResults) {
                sourceData.wikipedia = wikipediaResults;

                // Add Wikipedia as a detailed source
                sourceData.detailedSources.push({
                    title: `${personName} - Wikipedia`,
                    snippet: wikipediaResults.extract,
                    url: wikipediaResults.url,
                    source: 'wikipedia',
                    fullContent: wikipediaResults.fullText,
                    extractedDates: this.extractDatesFromText(wikipediaResults.fullText || wikipediaResults.extract),
                    extractedEvents: this.extractEventsFromText(wikipediaResults.fullText || wikipediaResults.extract)
                });
            }
        } catch (error) {
            console.warn('Wikipedia collection failed:', error);
        }

        try {
            // Get comprehensive Google search results
            console.log('Collecting comprehensive Google search results...');
            const googleResults = await this.fetchFromGoogleSearch(personName);
            if (googleResults && googleResults.data) {
                sourceData.googleResults = googleResults.data;

                // Process each Google result for detailed information
                for (const result of googleResults.data) {
                    const detailedSource = {
                        title: result.title,
                        snippet: result.snippet,
                        url: result.url,
                        source: this.identifySourceType(result.url),
                        extractedDates: this.extractDatesFromText(result.snippet),
                        extractedEvents: this.extractEventsFromText(result.snippet)
                    };

                    sourceData.detailedSources.push(detailedSource);

                    // Also add to simple search results for backward compatibility
                    sourceData.searchResults.push({
                        title: result.title,
                        snippet: result.snippet,
                        url: result.url,
                        source: detailedSource.source
                    });
                }
            }
        } catch (error) {
            console.warn('Google search collection failed:', error);
        }

        // Try to get additional detailed content from specific platforms
        await this.enrichWithPlatformSpecificData(personName, sourceData);

        console.log(`Collected detailed data from ${sourceData.detailedSources.length} sources with ${sourceData.searchResults.length} search results`);
        return sourceData;
    }

    /**
     * Extract dates from text content
     */
    private extractDatesFromText(text: string): string[] {
        if (!text) return [];

        const datePatterns = [
            /\b(\d{4})\b/g, // Years like 2020
            /\b(\d{1,2}\/\d{1,2}\/\d{4})\b/g, // MM/DD/YYYY
            /\b(\d{1,2}-\d{1,2}-\d{4})\b/g, // MM-DD-YYYY
            /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/gi, // Month DD, YYYY
            /\b(\d{1,2}\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b/gi, // DD Month YYYY
        ];

        const dates: string[] = [];
        datePatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                dates.push(match[0]);
            }
        });

        return [...new Set(dates)]; // Remove duplicates
    }

    /**
     * Extract events from text content
     */
    private extractEventsFromText(text: string): string[] {
        if (!text) return [];

        const eventPatterns = [
            /\b(founded|established|created|launched|started|began|joined|became|appointed|elected|graduated|received|awarded|won|published|released)\s+[^.!?]*[.!?]/gi,
            /\b(born|died|married|divorced|retired)\s+[^.!?]*[.!?]/gi,
            /\bIn\s+\d{4}[^.!?]*[.!?]/gi,
            /\b\d{4}:\s*[^.!?]*[.!?]/gi
        ];

        const events: string[] = [];
        eventPatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                events.push(match[0].trim());
            }
        });

        return events.slice(0, 20); // Limit to top 20 events per source
    }

    /**
     * Identify source type from URL
     */
    private identifySourceType(url: string): string {
        const urlLower = url.toLowerCase();

        if (urlLower.includes('linkedin.com')) return 'linkedin';
        if (urlLower.includes('github.com')) return 'github';
        if (urlLower.includes('twitter.com') || urlLower.includes('x.com')) return 'twitter';
        if (urlLower.includes('facebook.com')) return 'facebook';
        if (urlLower.includes('instagram.com')) return 'instagram';
        if (urlLower.includes('youtube.com')) return 'youtube';
        if (urlLower.includes('wikipedia.org')) return 'wikipedia';
        if (urlLower.includes('forbes.com')) return 'forbes';
        if (urlLower.includes('bloomberg.com')) return 'bloomberg';
        if (urlLower.includes('reuters.com')) return 'reuters';
        if (urlLower.includes('cnn.com')) return 'cnn';
        if (urlLower.includes('bbc.com')) return 'bbc';
        if (urlLower.includes('techcrunch.com')) return 'techcrunch';
        if (urlLower.includes('medium.com')) return 'medium';
        if (urlLower.includes('dev.to')) return 'devto';

        return 'web';
    }

    /**
     * Enrich data with platform-specific information
     */
    private async enrichWithPlatformSpecificData(personName: string, sourceData: any): Promise<void> {
        console.log('Enriching with platform-specific data...');

        // Look for LinkedIn profiles in search results
        const linkedinResults = sourceData.detailedSources.filter((s: any) => s.source === 'linkedin');
        if (linkedinResults.length > 0) {
            console.log(`Found ${linkedinResults.length} LinkedIn sources`);
        }

        // Look for GitHub profiles
        const githubResults = sourceData.detailedSources.filter((s: any) => s.source === 'github');
        if (githubResults.length > 0) {
            console.log(`Found ${githubResults.length} GitHub sources`);
        }

        // Look for news articles
        const newsResults = sourceData.detailedSources.filter((s: any) =>
            ['forbes', 'bloomberg', 'reuters', 'cnn', 'bbc', 'techcrunch'].includes(s.source)
        );
        if (newsResults.length > 0) {
            console.log(`Found ${newsResults.length} news sources`);
        }
    }

    /**
     * Analyze collected data using Gemini AI
     */
    private async analyzeWithAI(personName: string, sourceData: any): Promise<any> {
        try {
            console.log('Sending data to Gemini AI for analysis...');

            const analysisRequest: PersonAnalysisRequest = {
                searchQuery: personName,
                searchResults: sourceData.searchResults || [],
                detailedSources: sourceData.detailedSources || [],
                wikipediaData: sourceData.wikipedia ? {
                    extract: sourceData.wikipedia.extract || '',
                    fullText: sourceData.wikipedia.fullText,
                    timeline: sourceData.wikipedia.timeline || []
                } : undefined
            };

            const aiAnalysis = await this.geminiAI.analyzePersonData(analysisRequest);

            console.log(`AI Analysis complete:`, {
                isSamePerson: aiAnalysis.isSamePerson,
                confidence: aiAnalysis.confidence,
                timelineEvents: aiAnalysis.unifiedProfile.timeline.length,
                reasoning: aiAnalysis.reasoning.substring(0, 100) + '...'
            });

            return aiAnalysis;

        } catch (error) {
            console.error('AI analysis failed:', error);
            throw error;
        }
    }

    /**
     * Create aggregated data from AI analysis results and scraped data
     */
    private async createAggregatedDataFromAI(aiAnalysis: any, sourceData: any, scrapedData?: ScrapedProfileData | null): Promise<AggregatedPersonData> {
        // Create data sources for attribution
        const sources: DataSource[] = [];

        // Add Wikipedia source if available
        if (sourceData.wikipedia) {
            sources.push({
                platform: 'wikipedia',
                url: sourceData.wikipedia.url || 'https://en.wikipedia.org',
                credibility: {
                    score: 0.95,
                    factors: ['editorial_review', 'citation_required', 'community_moderated'],
                    verificationStatus: 'verified'
                },
                lastUpdated: new Date(),
                dataPoints: ['biography', 'timeline', 'achievements', 'personal_info']
            });
        }

        // Add Google search sources
        if (sourceData.googleResults) {
            sourceData.googleResults.forEach((result: any, index: number) => {
                if (index < 5) { // Limit to top 5 sources
                    sources.push({
                        platform: 'google-search',
                        url: result.url,
                        credibility: {
                            score: Math.max(0.6, result.relevanceScore || 0.7),
                            factors: ['search_ranking', 'content_quality'],
                            verificationStatus: 'unverified'
                        },
                        lastUpdated: new Date(),
                        dataPoints: ['title', 'snippet', 'url']
                    });
                }
            });
        }

        // Add AI analysis source
        sources.push({
            platform: 'gemini-ai',
            url: 'https://ai.google.dev/gemini-api',
            credibility: {
                score: aiAnalysis.confidence,
                factors: ['ai_analysis', 'data_unification'],
                verificationStatus: 'verified'
            },
            lastUpdated: new Date(),
            dataPoints: ['unified_profile', 'timeline', 'person_verification']
        });

        // Enhance AI analysis with scraped data
        let enhancedAnalysis = aiAnalysis;
        if (scrapedData) {
            console.log('Enhancing AI analysis with scraped profile data...');
            enhancedAnalysis = await this.enhanceAIAnalysisWithScrapedData(aiAnalysis, scrapedData);
        }

        // Convert enhanced AI analysis to aggregated data format
        const aggregatedData: AggregatedPersonData = {
            sources,
            personalInfo: {
                dateOfBirth: enhancedAnalysis.unifiedProfile.dateOfBirth || scrapedData?.personalInfo.dateOfBirth,
                location: enhancedAnalysis.unifiedProfile.placeOfBirth || scrapedData?.personalInfo.location,
                education: enhancedAnalysis.unifiedProfile.education || scrapedData?.professionalInfo.education
            },
            professionalInfo: {
                currentRole: enhancedAnalysis.unifiedProfile.currentPosition || scrapedData?.professionalInfo.currentPosition,
                company: enhancedAnalysis.unifiedProfile.companies[0] || scrapedData?.professionalInfo.company,
                experience: scrapedData?.professionalInfo.experience || [],
                skills: scrapedData?.professionalInfo.skills || []
            },
            socialPresence: {
                platforms: sources.map(s => ({
                    platform: s.platform,
                    url: s.url,
                    verified: s.credibility.verificationStatus === 'verified'
                }))
            },
            achievements: [
                ...(enhancedAnalysis.unifiedProfile.achievements || []),
                ...(scrapedData?.achievements || [])
            ],
            timeline: enhancedAnalysis.unifiedProfile.timeline.map((event: any) => ({
                date: event.date,
                title: event.title,
                description: event.description,
                detailedDescription: event.detailedDescription,
                category: event.category,
                source: event.source,
                confidence: event.confidence,
                impact: event.impact,
                relatedCompanies: event.relatedCompanies,
                relatedPeople: event.relatedPeople
            }))
        };

        return aggregatedData;
    }

    /**
     * Check if the data from a source is comprehensive enough
     */
    private isComprehensiveData(data: any): boolean {
        if (!data) return false;

        // For now, consider any Wikipedia data as comprehensive
        // This ensures we use Wikipedia when available
        console.log('Checking if data is comprehensive:', {
            hasPersonalInfo: !!data.personalInfo,
            hasProfessionalInfo: !!data.professionalInfo,
            hasAchievements: !!data.achievements,
            hasTimeline: !!data.timeline,
            timelineLength: data.timeline ? data.timeline.length : 0
        });

        // If we have any meaningful data, consider it comprehensive
        const hasAnyData = data.personalInfo || data.professionalInfo || data.achievements || data.timeline;

        return !!hasAnyData;
    }

    /**
     * Fetch data from Wikipedia
     */
    private async fetchFromWikipedia(personName: string): Promise<any> {
        try {
            console.log(`Fetching Wikipedia data for: ${personName}`);

            // Use the existing Wikipedia functionality
            const { searchWikipedia } = await import('./wiki');
            const wikipediaResults = await searchWikipedia(personName);

            console.log(`Wikipedia search returned ${wikipediaResults.length} results`);

            if (wikipediaResults && wikipediaResults.length > 0) {
                const bestMatch = wikipediaResults[0];

                console.log('Best Wikipedia match:', {
                    url: bestMatch.url,
                    extractLength: bestMatch.extract.length,
                    hasTimeline: !!bestMatch.timeline,
                    timelineEvents: bestMatch.timeline ? bestMatch.timeline.length : 0
                });

                // Create data source for attribution
                const dataSource: DataSource = {
                    platform: 'wikipedia',
                    url: bestMatch.url,
                    credibility: {
                        score: 0.95, // Wikipedia is highly credible
                        factors: ['editorial_review', 'citation_required', 'community_moderated'],
                        verificationStatus: 'verified'
                    },
                    lastUpdated: new Date(),
                    dataPoints: ['biography', 'timeline', 'achievements', 'personal_info']
                };

                this.sourceAttributionManager.addSource(dataSource);
                const sourceId = `src_${dataSource.platform}_${this.simpleHash(`${dataSource.platform}-${dataSource.url}`)}`;
                this.sourceAttributionManager.trackDataExtraction(sourceId, dataSource.dataPoints);

                // Return raw Wikipedia data for AI analysis, plus converted person data for fallback
                const personData = this.convertWikipediaToPersonData(bestMatch);

                return {
                    ...bestMatch,
                    personalInfo: personData.personalInfo,
                    professionalInfo: personData.professionalInfo,
                    timeline: personData.timeline,
                    achievements: personData.achievements
                };
            }

            console.log('No Wikipedia results found');
            return null;
        } catch (error) {
            console.error('Wikipedia fetch error:', error);
            return null;
        }
    }

    /**
     * Convert Wikipedia data to Person format with timeline
     */
    private convertWikipediaToPersonData(wikipediaResult: any): Partial<Person> {
        const personalInfo = {
            dateOfBirth: this.extractDateOfBirth(wikipediaResult.extract),
            location: this.extractLocation(wikipediaResult.extract),
            education: this.extractEducation(wikipediaResult.extract)
        };

        const professionalInfo = {
            currentRole: this.extractCurrentPosition(wikipediaResult.extract),
            experience: this.extractWorkExperience(wikipediaResult.extract)
        };

        // Extract achievements from both the summary and timeline
        const achievements = [
            ...this.extractAchievements(wikipediaResult.extract),
            ...(wikipediaResult.timeline || [])
                .filter((event: any) => event.categories.includes('award'))
                .map((event: any) => ({
                    title: event.event_text,
                    date: event.date,
                    source: 'wikipedia',
                    category: 'achievement'
                }))
        ];

        // Add timeline events as a special property
        const timelineEvents = (wikipediaResult.timeline || []).map((event: any) => ({
            date: event.date,
            title: event.event_text,
            category: this.mapEventCategory(event.categories[0]) || 'milestone',
            description: event.source_snippet,
            source: 'wikipedia',
            confidence: event.confidence
        }));

        // Add a basic birth event if we can extract it
        const birthDate = this.extractDateOfBirth(wikipediaResult.extract);
        if (birthDate && !timelineEvents.some((e: any) => e.category === 'birth')) {
            timelineEvents.unshift({
                date: birthDate,
                title: `Born`,
                category: 'birth' as const,
                description: `Birth date`,
                source: 'wikipedia',
                confidence: 0.9
            });
        }

        return {
            personalInfo,
            professionalInfo,
            achievements,
            timeline: timelineEvents, // Add timeline as a new property
            socialPresence: {
                platforms: [{
                    platform: 'wikipedia',
                    url: wikipediaResult.url,
                    verified: true
                }]
            }
        };
    }

    /**
     * Enhance AI analysis with scraped profile data
     */
    private async enhanceAIAnalysisWithScrapedData(aiAnalysis: any, scrapedData: ScrapedProfileData): Promise<any> {
        console.log('Enhancing AI analysis with scraped data...');

        try {
            // Use AI to create enhanced timeline from scraped data
            const enhancedTimeline = await this.generateEnhancedTimelineFromScrapedData(aiAnalysis, scrapedData);

            // Merge the timelines
            const combinedTimeline = [
                ...aiAnalysis.unifiedProfile.timeline,
                ...enhancedTimeline
            ].sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

            return {
                ...aiAnalysis,
                unifiedProfile: {
                    ...aiAnalysis.unifiedProfile,
                    timeline: combinedTimeline,
                    // Enhance other fields with scraped data
                    currentPosition: scrapedData.personalInfo.title || aiAnalysis.unifiedProfile.currentPosition,
                    companies: [
                        ...(aiAnalysis.unifiedProfile.companies || []),
                        ...(scrapedData.professionalInfo.company ? [scrapedData.professionalInfo.company] : [])
                    ],
                    education: [
                        ...(aiAnalysis.unifiedProfile.education || []),
                        ...(scrapedData.professionalInfo.education || [])
                    ]
                }
            };

        } catch (error) {
            console.error('Error enhancing AI analysis with scraped data:', error);
            return aiAnalysis; // Return original if enhancement fails
        }
    }

    /**
     * Generate enhanced timeline from scraped data
     */
    private async generateEnhancedTimelineFromScrapedData(aiAnalysis: any, scrapedData: ScrapedProfileData): Promise<any[]> {
        const timeline: any[] = [];

        try {
            // Add education events
            if (scrapedData.professionalInfo.education) {
                scrapedData.professionalInfo.education.forEach(edu => {
                    if (edu.year) {
                        timeline.push({
                            date: `${edu.year}-01-01`,
                            title: `Education at ${edu.institution}`,
                            description: `${edu.degree || 'Studied'} at ${edu.institution}`,
                            detailedDescription: `Completed ${edu.degree || 'studies'} in ${edu.field || 'various subjects'} at ${edu.institution}. This educational experience provided foundational knowledge and skills for future career development.`,
                            category: 'education',
                            source: 'scraped_profile',
                            confidence: 0.8,
                            relatedCompanies: [edu.institution]
                        });
                    }
                });
            }

            // Add project events
            if (scrapedData.projects) {
                scrapedData.projects.forEach(project => {
                    const year = project.startDate ? new Date(project.startDate).getFullYear() : new Date().getFullYear();
                    timeline.push({
                        date: `${year}-01-01`,
                        title: `Project: ${project.name}`,
                        description: `Developed ${project.name}`,
                        detailedDescription: `Created and developed ${project.name}. ${project.description || 'This project showcased technical skills and innovation.'} ${project.technologies ? `Technologies used: ${project.technologies.join(', ')}.` : ''}`,
                        category: 'milestone',
                        source: 'scraped_profile',
                        confidence: 0.8,
                        impact: project.achievements ? project.achievements.join('. ') : undefined
                    });
                });
            }

            // Add achievement events
            if (scrapedData.achievements) {
                scrapedData.achievements.forEach(achievement => {
                    const year = achievement.date ? new Date(achievement.date).getFullYear() : new Date().getFullYear();
                    timeline.push({
                        date: achievement.date || `${year}-01-01`,
                        title: achievement.title,
                        description: achievement.description || achievement.title,
                        detailedDescription: `${achievement.title}. ${achievement.description || 'This achievement demonstrates excellence and recognition in the field.'} ${achievement.organization ? `Awarded by ${achievement.organization}.` : ''}`,
                        category: 'achievement',
                        source: 'scraped_profile',
                        confidence: 0.9,
                        relatedCompanies: achievement.organization ? [achievement.organization] : undefined
                    });
                });
            }

        } catch (error) {
            console.error('Error generating timeline from scraped data:', error);
        }

        return timeline;
    }

    // Helper methods for enhanced profile processing
    private extractProfessionFromSnippet(snippet: string, descriptor: string): string {
        const professionKeywords = [
            'CEO', 'CTO', 'Engineer', 'Developer', 'Manager', 'Director', 'President',
            'Founder', 'Professor', 'Doctor', 'Researcher', 'Analyst', 'Consultant',
            'Designer', 'Artist', 'Writer', 'Journalist', 'Actor', 'Musician', 'Student'
        ];

        const text = `${snippet} ${descriptor}`.toLowerCase();

        for (const profession of professionKeywords) {
            if (text.includes(profession.toLowerCase())) {
                return profession;
            }
        }

        return descriptor || 'Professional';
    }

    private extractLocationFromSnippet(snippet: string): string | undefined {
        const locationPattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*([A-Z]{2}|[A-Z][a-z]+)/g;
        const match = locationPattern.exec(snippet);

        if (match) {
            return `${match[1]}, ${match[2]}`;
        }

        return undefined;
    }

    private extractCompanyFromSnippet(snippet: string, descriptor: string): string | undefined {
        const companyIndicators = ['at ', 'works at ', 'employed by ', 'CEO of ', 'founder of '];
        const text = snippet.toLowerCase();

        for (const indicator of companyIndicators) {
            const index = text.indexOf(indicator);
            if (index !== -1) {
                const afterIndicator = snippet.substring(index + indicator.length);
                const companyMatch = afterIndicator.match(/^([^.,;]+)/);
                if (companyMatch) {
                    return companyMatch[1].trim();
                }
            }
        }

        if (descriptor && !descriptor.includes('Profile') && !descriptor.includes('profile')) {
            return descriptor;
        }

        return undefined;
    }

    private mapSourceType(sourceType: string): string {
        const sourceMap: Record<string, string> = {
            'wikipedia': 'Wikipedia',
            'facebook': 'Facebook',
            'google': 'Google',
            'youtube': 'YouTube',
            'linkedin': 'LinkedIn',
            'github': 'GitHub',
            'twitter': 'Twitter',
            'instagram': 'Instagram',
            'geeksforgeeks': 'GeeksforGeeks',
            'medium': 'Medium',
            'devto': 'Dev.to',
            'stackoverflow': 'Stack Overflow',
            'quora': 'Quora',
            'behance': 'Behance',
            'dribbble': 'Dribbble',
            'aboutme': 'About.me',
            'education': 'Educational Institution'
        };

        return sourceMap[sourceType] || sourceType;
    }

    // Helper methods for extracting data from AI-generated timeline
    private extractBirthDateFromTimeline(timeline: any[]): string | undefined {
        const birthEvent = timeline.find(event => event.category === 'birth');
        return birthEvent?.date;
    }

    private extractEducationFromTimeline(timeline: any[]): any[] {
        return timeline
            .filter(event => event.category === 'education')
            .map(event => ({
                institution: this.extractInstitutionFromTitle(event.title),
                degree: this.extractDegreeFromDescription(event.description),
                year: event.date ? new Date(event.date).getFullYear().toString() : undefined
            }));
    }

    private extractExperienceFromTimeline(timeline: any[]): any[] {
        return timeline
            .filter(event => event.category === 'career')
            .map(event => ({
                title: this.extractJobTitleFromTitle(event.title),
                company: this.extractCompanyFromTitle(event.title),
                startDate: event.date,
                description: event.description
            }));
    }

    private extractAchievementsFromTimeline(timeline: any[]): any[] {
        return timeline
            .filter(event => event.category === 'achievement')
            .map(event => ({
                title: event.title,
                date: event.date,
                description: event.description,
                source: event.source
            }));
    }

    private extractInstitutionFromTitle(title: string): string {
        const match = title.match(/at\s+(.+)$/i);
        return match ? match[1] : title;
    }

    private extractDegreeFromDescription(description: string): string | undefined {
        const degreeMatch = description.match(/(bachelor|master|phd|degree|diploma|certification)/i);
        return degreeMatch ? degreeMatch[0] : undefined;
    }

    private extractJobTitleFromTitle(title: string): string {
        const match = title.match(/^([^@]+)(?:\s+at\s+.+)?$/i);
        return match ? match[1].trim() : title;
    }

    private extractCompanyFromTitle(title: string): string | undefined {
        const match = title.match(/at\s+(.+)$/i);
        return match ? match[1] : undefined;
    }

    /**
     * Fallback to basic aggregation when AI analysis fails
     */
    private async fallbackToBasicAggregation(personName: string): Promise<AggregatedPersonData> {
        console.log('Using basic fallback aggregation...');

        const aggregatedData: AggregatedPersonData = {
            sources: [],
            personalInfo: {},
            professionalInfo: {},
            timeline: []
        };

        try {
            // Try to get at least Wikipedia data
            const wikipediaData = await this.fetchFromWikipedia(personName);
            if (wikipediaData) {
                aggregatedData.personalInfo = wikipediaData.personalInfo;
                aggregatedData.professionalInfo = wikipediaData.professionalInfo;
                aggregatedData.timeline = wikipediaData.timeline;
                aggregatedData.sources = this.sourceAttributionManager.getAllSources();
            }
        } catch (error) {
            console.warn('Fallback Wikipedia fetch failed:', error);
        }

        return aggregatedData;
    }

    // Helper methods for data extraction
    private extractDateOfBirth(text: string): string | undefined {
        const birthPatterns = [
            /born\s+(?:on\s+)?([A-Z][a-z]+\s+\d{1,2},?\s+\d{4})/i,
            /\(born\s+([^)]+)\)/i,
            /birth.*?(\d{4})/i
        ];

        for (const pattern of birthPatterns) {
            const match = text.match(pattern);
            if (match) return match[1];
        }
        return undefined;
    }

    private extractLocation(text: string): string | undefined {
        const locationPatterns = [
            /born\s+in\s+([^,]+(?:,\s*[^,]+)?)/i,
            /from\s+([A-Z][a-z]+(?:,\s*[A-Z][a-z]+)?)/i
        ];

        for (const pattern of locationPatterns) {
            const match = text.match(pattern);
            if (match) return match[1];
        }
        return undefined;
    }

    private extractEducation(text: string): any[] {
        const educationPatterns = [
            /(?:graduated|studied|attended)\s+(?:from\s+)?([^.]+(?:University|College|Institute|School))/gi
        ];

        const education: any[] = [];
        for (const pattern of educationPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                education.push({ institution: match[1].trim() });
            }
        }
        return education;
    }

    private extractCurrentPosition(text: string): string | undefined {
        const positionPatterns = [
            /(?:is|serves as)\s+(?:the\s+)?([^.]+(?:CEO|CTO|President|Director|Founder))/i,
            /(CEO|CTO|President|Director|Founder)\s+of\s+([^.]+)/i
        ];

        for (const pattern of positionPatterns) {
            const match = text.match(pattern);
            if (match) return match[1];
        }
        return undefined;
    }

    private extractWorkExperience(text: string): WorkExperience[] {
        // Simple extraction - can be enhanced
        return [];
    }

    private extractAchievements(text: string): any[] {
        const achievementPatterns = [
            /(?:won|received|awarded)\s+([^.]+)/gi,
            /(?:Nobel|Pulitzer|Grammy|Oscar|Emmy)\s+([^.]+)/gi
        ];

        const achievements: any[] = [];
        for (const pattern of achievementPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                achievements.push({
                    title: match[1].trim(),
                    source: 'wikipedia'
                });
            }
        }
        return achievements;
    }

    private extractPersonalInfoFromSearch(searchResults: any[]): any {
        // Extract basic info from Google search results
        return {};
    }

    private extractProfessionalInfoFromSearch(searchResults: any[]): any {
        // Extract professional info from Google search results
        return {};
    }

    private mapEventCategory(category: string): 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone' {
        const categoryMap: Record<string, 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone'> = {
            'education': 'education',
            'career': 'career',
            'award': 'achievement',
            'personal': 'personal',
            'birth': 'birth'
        };

        return categoryMap[category] || 'milestone';
    }

    /**
     * Get the source attribution manager for external access
     */
    getSourceAttributionManager(): SourceAttributionManager {
        return this.sourceAttributionManager;
    }

    /**
     * Create fetch promises for safe sources only (avoiding problematic platform scraping)
     */
    private createFetchPromises(
        personId: string,
        personName: string,
        knownSources?: string[]
    ): Promise<any>[] {
        const promises: Promise<any>[] = [];

        // Only add Google search promise for now
        // Platform adapters are disabled due to URL validation issues
        promises.push(this.fetchFromGoogleSearch(personName));

        return promises;
    }

    /**
     * Fetch data from a specific platform adapter
     */
    private async fetchFromPlatform(
        adapter: PlatformAdapter,
        personId: string,
        personName: string
    ): Promise<{ platform: string; data: Partial<Person> | null }> {
        try {
            const data = await adapter.fetchPersonData(personId);

            // Create data source for attribution
            if (data && Object.keys(data).length > 0) {
                const dataSource: DataSource = {
                    platform: adapter.platform,
                    url: `https://${adapter.platform}.com/profile/${personId}`, // Placeholder URL
                    credibility: {
                        score: 0.8, // Default credibility
                        factors: ['platform_api'],
                        verificationStatus: 'unverified'
                    },
                    lastUpdated: new Date(),
                    dataPoints: Object.keys(data)
                };

                // Add source and get the generated source ID
                this.sourceAttributionManager.addSource(dataSource);

                // Use the same ID generation logic as the SourceAttributionManager
                const sourceId = `src_${dataSource.platform}_${this.simpleHash(`${dataSource.platform}-${dataSource.url}`)}`;
                this.sourceAttributionManager.trackDataExtraction(
                    sourceId,
                    Object.keys(data)
                );
            }

            return { platform: adapter.platform, data };
        } catch (error) {
            return { platform: adapter.platform, data: null };
        }
    }

    /**
     * Fetch data from Google Search
     */
    private async fetchFromGoogleSearch(personName: string): Promise<{ platform: string; data: ProcessedSearchResult[] | null }> {
        try {
            const searchResults = await this.googleSearch.searchPerson(personName);

            // Create data sources for each search result
            searchResults.forEach(result => {
                const dataSource: DataSource = {
                    platform: 'google-search',
                    url: result.url,
                    credibility: {
                        score: result.relevanceScore,
                        factors: ['search_ranking', 'content_quality'],
                        verificationStatus: 'unverified'
                    },
                    lastUpdated: new Date(),
                    dataPoints: ['title', 'snippet', 'url']
                };

                this.sourceAttributionManager.addSource(dataSource);
                // Use the same ID generation logic as the SourceAttributionManager
                const sourceId = `src_${dataSource.platform}_${this.simpleHash(`${dataSource.platform}-${dataSource.url}`)}`;
                this.sourceAttributionManager.trackDataExtraction(
                    sourceId,
                    ['title', 'snippet', 'url']
                );
            });

            return { platform: 'google-search', data: searchResults };
        } catch (error) {
            return { platform: 'google-search', data: null };
        }
    }

    /**
     * Process all fetch results and create aggregated data
     */
    private processResults(results: PromiseSettledResult<any>[]): AggregatedPersonData {
        const aggregatedData: AggregatedPersonData = {
            sources: [] // Will be populated by source attribution manager
        };

        results.forEach(result => {
            if (result.status === 'fulfilled' && result.value?.data) {
                // Merge data from different sources
                // This is a simplified implementation - in practice, you'd want more sophisticated merging logic
                const { platform, data } = result.value;

                if (platform !== 'google-search') {
                    // Merge person data
                    if (data.personalInfo) {
                        aggregatedData.personalInfo = { ...aggregatedData.personalInfo, ...data.personalInfo };
                    }
                    if (data.professionalInfo) {
                        aggregatedData.professionalInfo = { ...aggregatedData.professionalInfo, ...data.professionalInfo };
                    }
                    if (data.socialPresence) {
                        aggregatedData.socialPresence = { ...aggregatedData.socialPresence, ...data.socialPresence };
                    }
                    if (data.achievements) {
                        aggregatedData.achievements = [...(aggregatedData.achievements || []), ...data.achievements];
                    }
                    // Projects removed from aggregated data schema
                }
            }
        });

        return aggregatedData;
    }

    /**
     * Convert AnalyzedPerson to AggregatedPersonData format
     */
    private convertAnalyzedPersonToAggregatedData(analyzedPerson: AnalyzedPerson): AggregatedPersonData {
        // Extract profile image from sources
        const profileImage = analyzedPerson.sources.find((s: any) => s.personalInfo?.profileImage)?.personalInfo?.profileImage;

        return {
            sources: analyzedPerson.sources.map((source: any) => ({
                platform: source.platform,
                url: source.url,
                credibility: {
                    score: 0.9,
                    factors: ['Wikipedia verified', 'AI analyzed'],
                    verificationStatus: 'verified' as const
                },
                lastUpdated: new Date(),
                dataPoints: ['biography', 'timeline', 'achievements']
            })),
            personalInfo: {
                location: analyzedPerson.refinedProfile.location,
                education: [],
                dateOfBirth: undefined,
                languages: [],
                profileImage: profileImage // Add Wikipedia profile image
            },
            professionalInfo: {
                company: analyzedPerson.refinedProfile.company,
                currentRole: analyzedPerson.refinedProfile.profession,
                industry: undefined,
                experience: [],
                skills: []
            },
            achievements: analyzedPerson.comprehensiveTimeline
                .filter((event: any) => event.category === 'achievement')
                .map((event: any) => ({
                    title: event.title,
                    date: event.date,
                    description: event.description,
                    category: event.category,
                    source: event.source
                })),
            timeline: analyzedPerson.comprehensiveTimeline.map((event: any) => ({
                title: event.title,
                date: event.date,
                description: event.detailedDescription || event.description || '',
                category: this.normalizeTimelineCategory(event.category),
                source: event.source || 'wikipedia',
                confidence: 0.9
            }))
        };
    }

    /**
     * Store aggregated person data in Elasticsearch for caching
     */
    private async storeInElasticsearch(personId: string, personName: string, aggregatedData: AggregatedPersonData): Promise<void> {
        try {
            console.log(`💾 Storing ${personName} data in Elasticsearch for 15-day cache...`);

            const elasticsearchData: Omit<ElasticsearchPersonData, 'createdAt' | 'expiresAt'> = {
                personName,
                personId,
                personalInfo: aggregatedData.personalInfo,
                professionalInfo: aggregatedData.professionalInfo,
                timeline: aggregatedData.timeline?.map(event => ({
                    date: event.date,
                    title: event.title,
                    description: event.description || '',
                    category: event.category || 'personal',
                    source: event.source || 'unknown'
                })),
                sources: aggregatedData.sources,
                achievements: aggregatedData.achievements
            };

            await elasticsearchService.storePersonData(elasticsearchData);
            console.log(`✅ Successfully cached ${personName} data in Elasticsearch`);

        } catch (error) {
            console.warn(`⚠️ Failed to store ${personName} in Elasticsearch (non-critical):`, error);
            // Don't throw error - this is not critical for the main flow
        }
    }

    /**
     * Normalize timeline category to match expected enum values
     */
    private normalizeTimelineCategory(category: string): "education" | "birth" | "career" | "achievement" | "personal" | "milestone" {
        const normalized = category.toLowerCase();
        
        // Map common category names to expected enum values
        if (normalized.includes('education') || normalized.includes('school') || normalized.includes('university') || normalized.includes('college')) {
            return 'education';
        } else if (normalized.includes('birth') || normalized.includes('born')) {
            return 'birth';
        } else if (normalized.includes('career') || normalized.includes('work') || normalized.includes('job') || normalized.includes('professional')) {
            return 'career';
        } else if (normalized.includes('achievement') || normalized.includes('award') || normalized.includes('recognition') || normalized.includes('accomplishment')) {
            return 'achievement';
        } else if (normalized.includes('personal') || normalized.includes('life') || normalized.includes('family')) {
            return 'personal';
        } else if (normalized.includes('milestone') || normalized.includes('important') || normalized.includes('significant')) {
            return 'milestone';
        }
        
        // Default to 'personal' if no match found
        return 'personal';
    }

    /**
     * Normalize ID for comparison
     */
    private normalizeId(name: string): string {
        return name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    }

    /**
     * Simple hash function for generating IDs
     */
    private simpleHash(str: string): string {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(36);
    }
}
