"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DataAggregationOrchestrator = void 0;
const gemini_ai_service_1 = require("./gemini-ai-service");
const profile_scraper_1 = require("./profile-scraper");
const enhanced_search_processor_1 = require("./enhanced-search-processor");
const comprehensive_data_collector_1 = require("./comprehensive-data-collector");
const ai_person_analyzer_1 = require("./ai-person-analyzer");
const source_attribution_manager_1 = require("./source-attribution-manager");
/**
 * DataAggregationOrchestrator
 *
 * Coordinates parallel data fetching from multiple sources, handles data merging,
 * conflict resolution, and source prioritization with credibility scoring.
 *
 * Requirements: 2.3, 5.4
 */
class DataAggregationOrchestrator {
    constructor(platformAdapters, googleSearch, webCrawler, contentExtractor, sourceAttributionManager) {
        this.platformAdapters = new Map();
        // Register platform adapters
        platformAdapters.forEach(adapter => {
            this.platformAdapters.set(adapter.platform, adapter);
        });
        this.googleSearch = googleSearch;
        this.webCrawler = webCrawler;
        this.contentExtractor = contentExtractor;
        this.sourceAttributionManager = sourceAttributionManager || new source_attribution_manager_1.SourceAttributionManager();
        this.geminiAI = new gemini_ai_service_1.GeminiAIService();
        this.profileScraper = new profile_scraper_1.ProfileScraper();
        this.enhancedProcessor = new enhanced_search_processor_1.EnhancedSearchProcessor();
        this.dataCollector = new comprehensive_data_collector_1.ComprehensiveDataCollector();
        this.aiAnalyzer = new ai_person_analyzer_1.AIPersonAnalyzer();
    }
    /**
     * Aggregate person data with Wikipedia-first strategy when user confirms a person
     */
    async aggregatePersonData(personId, personName, knownSources, progressCallback) {
        try {
            // Clear previous attribution data
            this.sourceAttributionManager.clear();
            console.log(`🎯 User confirmed person selection: ${personName}`);
            console.log(`📋 Starting Wikipedia-first strategy for confirmed person...`);
            // Helper function to update progress
            const updateProgress = (message) => {
                console.log(message);
                if (progressCallback) {
                    progressCallback(message);
                }
            };
            // STEP 1: Search Wikipedia first when user confirms a person
            updateProgress('🔍 Searching Wikipedia for comprehensive biographical data...');
            const { searchWikipedia } = await Promise.resolve().then(() => __importStar(require('./wiki')));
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
                            dates: wikipediaData.timeline?.map((t) => t.date) || [],
                            events: wikipediaData.timeline?.map((t) => t.event_text) || [],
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
                    return this.convertAnalyzedPersonToAggregatedData(enhancedPerson);
                }
            }
            // STEP 2: If Wikipedia not found, use already collected data
            console.log('🌐 Step 2: Wikipedia not available, using existing comprehensive data collection...');
            // Check if this is an AI-analyzed profile (from comprehensive analysis)
            if (personId.startsWith('ai_analyzed_')) {
                console.log('🤖 Processing AI-analyzed profile with comprehensive timeline...');
                return await this.processAIAnalyzedProfile(personId, personName);
            }
            // Check if this is an enhanced profile (from search results)
            if (personId.startsWith('enhanced_')) {
                console.log('Processing enhanced profile with comprehensive timeline generation...');
                return await this.processEnhancedProfile(personId, personName);
            }
            // Step 3: Collect data from all available sources (fallback for non-enhanced profiles)
            const allSourceData = await this.collectAllSourceData(personName);
            // Step 4: Use Gemini AI to analyze and unify the data
            const aiAnalysis = await this.analyzeWithAI(personName, allSourceData);
            // Step 5: Create aggregated data from AI analysis
            const aggregatedData = await this.createAggregatedDataFromAI(aiAnalysis, allSourceData);
            console.log(`AI-powered aggregation complete. Timeline events: ${aggregatedData.timeline?.length || 0}`);
            return aggregatedData;
        }
        catch (error) {
            console.error('Wikipedia-first data aggregation error:', error);
            // Fallback to basic aggregation
            console.log('Falling back to basic aggregation...');
            return await this.fallbackToBasicAggregation(personName);
        }
    }
    /**
     * Process AI-analyzed profile with comprehensive timeline using Wikipedia-first strategy
     */
    async processAIAnalyzedProfile(personId, personName) {
        console.log(`🤖 Processing AI-analyzed profile for: ${personName}`);
        console.log(`🔍 Strategy: Wikipedia-first for rich biographical data`);
        try {
            // STEP 1: Try Wikipedia first for rich biographical data
            console.log('📚 Step 1: Searching Wikipedia for comprehensive biographical data...');
            const { searchWikipedia } = await Promise.resolve().then(() => __importStar(require('./wiki')));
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
                            dates: wikipediaData.timeline?.map((t) => t.date) || [],
                            events: wikipediaData.timeline?.map((t) => t.event_text) || [],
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
                    return this.convertAnalyzedPersonToAggregatedData(enhancedPerson);
                }
            }
            // STEP 2: Fallback to existing approach if Wikipedia doesn't have good results
            console.log('🌐 Step 2: Wikipedia not available, using existing comprehensive data collection...');
            const comprehensiveData = await this.dataCollector.collectAllData(personName);
            const aiAnalysis = await this.aiAnalyzer.analyzeAllData(comprehensiveData);
            // Find the matching analyzed person
            const matchingPerson = aiAnalysis.persons.find(p => p.id === personId) || aiAnalysis.persons[0];
            if (!matchingPerson) {
                throw new Error('AI-analyzed person not found');
            }
            console.log(`✅ Found AI-analyzed person with ${matchingPerson.comprehensiveTimeline.length} timeline events`);
            // Step 3: Convert to AggregatedPersonData format
            return {
                sources: matchingPerson.sources.map(s => ({
                    platform: s.platform,
                    url: s.url,
                    credibility: {
                        score: 0.9,
                        factors: ['ai_analysis', 'comprehensive_collection'],
                        verificationStatus: 'verified'
                    },
                    lastUpdated: new Date(),
                    dataPoints: ['comprehensive_profile', 'timeline', 'personal_info']
                })),
                personalInfo: {
                    location: matchingPerson.refinedProfile.location,
                    // Extract more personal info from timeline
                    dateOfBirth: this.extractBirthDateFromTimeline(matchingPerson.comprehensiveTimeline),
                    education: this.extractEducationFromTimeline(matchingPerson.comprehensiveTimeline)
                },
                professionalInfo: {
                    currentRole: matchingPerson.refinedProfile.profession,
                    company: matchingPerson.refinedProfile.company,
                    experience: this.extractExperienceFromTimeline(matchingPerson.comprehensiveTimeline),
                    skills: []
                },
                socialPresence: {
                    platforms: matchingPerson.sources.map(s => ({
                        platform: s.platform,
                        url: s.url,
                        verified: true
                    }))
                },
                achievements: this.extractAchievementsFromTimeline(matchingPerson.comprehensiveTimeline),
                timeline: matchingPerson.comprehensiveTimeline
            };
        }
        catch (error) {
            console.error('❌ Error processing AI-analyzed profile:', error);
            throw error;
        }
    }
    /**
     * Process enhanced profile with comprehensive timeline generation
     */
    async processEnhancedProfile(personId, personName) {
        console.log(`Processing enhanced profile for: ${personName}`);
        try {
            // Step 1: Recreate enhanced profile from search results
            // In a real implementation, you'd store the enhanced profile or pass it through
            // For now, we'll do a fresh search and processing
            const { searchAllSources } = await Promise.resolve().then(() => __importStar(require('./multi-source')));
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
        }
        catch (error) {
            console.error('Error processing enhanced profile:', error);
            throw error;
        }
    }
    /**
     * Collect comprehensive data from all available sources
     */
    async collectAllSourceData(personName) {
        const sourceData = {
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
        }
        catch (error) {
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
        }
        catch (error) {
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
    extractDatesFromText(text) {
        if (!text)
            return [];
        const datePatterns = [
            /\b(\d{4})\b/g,
            /\b(\d{1,2}\/\d{1,2}\/\d{4})\b/g,
            /\b(\d{1,2}-\d{1,2}-\d{4})\b/g,
            /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/gi,
            /\b(\d{1,2}\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b/gi, // DD Month YYYY
        ];
        const dates = [];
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
    extractEventsFromText(text) {
        if (!text)
            return [];
        const eventPatterns = [
            /\b(founded|established|created|launched|started|began|joined|became|appointed|elected|graduated|received|awarded|won|published|released)\s+[^.!?]*[.!?]/gi,
            /\b(born|died|married|divorced|retired)\s+[^.!?]*[.!?]/gi,
            /\bIn\s+\d{4}[^.!?]*[.!?]/gi,
            /\b\d{4}:\s*[^.!?]*[.!?]/gi
        ];
        const events = [];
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
    identifySourceType(url) {
        const urlLower = url.toLowerCase();
        if (urlLower.includes('linkedin.com'))
            return 'linkedin';
        if (urlLower.includes('github.com'))
            return 'github';
        if (urlLower.includes('twitter.com') || urlLower.includes('x.com'))
            return 'twitter';
        if (urlLower.includes('facebook.com'))
            return 'facebook';
        if (urlLower.includes('instagram.com'))
            return 'instagram';
        if (urlLower.includes('youtube.com'))
            return 'youtube';
        if (urlLower.includes('wikipedia.org'))
            return 'wikipedia';
        if (urlLower.includes('forbes.com'))
            return 'forbes';
        if (urlLower.includes('bloomberg.com'))
            return 'bloomberg';
        if (urlLower.includes('reuters.com'))
            return 'reuters';
        if (urlLower.includes('cnn.com'))
            return 'cnn';
        if (urlLower.includes('bbc.com'))
            return 'bbc';
        if (urlLower.includes('techcrunch.com'))
            return 'techcrunch';
        if (urlLower.includes('medium.com'))
            return 'medium';
        if (urlLower.includes('dev.to'))
            return 'devto';
        return 'web';
    }
    /**
     * Enrich data with platform-specific information
     */
    async enrichWithPlatformSpecificData(personName, sourceData) {
        console.log('Enriching with platform-specific data...');
        // Look for LinkedIn profiles in search results
        const linkedinResults = sourceData.detailedSources.filter((s) => s.source === 'linkedin');
        if (linkedinResults.length > 0) {
            console.log(`Found ${linkedinResults.length} LinkedIn sources`);
        }
        // Look for GitHub profiles
        const githubResults = sourceData.detailedSources.filter((s) => s.source === 'github');
        if (githubResults.length > 0) {
            console.log(`Found ${githubResults.length} GitHub sources`);
        }
        // Look for news articles
        const newsResults = sourceData.detailedSources.filter((s) => ['forbes', 'bloomberg', 'reuters', 'cnn', 'bbc', 'techcrunch'].includes(s.source));
        if (newsResults.length > 0) {
            console.log(`Found ${newsResults.length} news sources`);
        }
    }
    /**
     * Analyze collected data using Gemini AI
     */
    async analyzeWithAI(personName, sourceData) {
        try {
            console.log('Sending data to Gemini AI for analysis...');
            const analysisRequest = {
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
        }
        catch (error) {
            console.error('AI analysis failed:', error);
            throw error;
        }
    }
    /**
     * Create aggregated data from AI analysis results and scraped data
     */
    async createAggregatedDataFromAI(aiAnalysis, sourceData, scrapedData) {
        // Create data sources for attribution
        const sources = [];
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
            sourceData.googleResults.forEach((result, index) => {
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
        const aggregatedData = {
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
            timeline: enhancedAnalysis.unifiedProfile.timeline.map((event) => ({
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
    isComprehensiveData(data) {
        if (!data)
            return false;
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
    async fetchFromWikipedia(personName) {
        try {
            console.log(`Fetching Wikipedia data for: ${personName}`);
            // Use the existing Wikipedia functionality
            const { searchWikipedia } = await Promise.resolve().then(() => __importStar(require('./wiki')));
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
                const dataSource = {
                    platform: 'wikipedia',
                    url: bestMatch.url,
                    credibility: {
                        score: 0.95,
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
        }
        catch (error) {
            console.error('Wikipedia fetch error:', error);
            return null;
        }
    }
    /**
     * Convert Wikipedia data to Person format with timeline
     */
    convertWikipediaToPersonData(wikipediaResult) {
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
                .filter((event) => event.categories.includes('award'))
                .map((event) => ({
                title: event.event_text,
                date: event.date,
                source: 'wikipedia',
                category: 'achievement'
            }))
        ];
        // Add timeline events as a special property
        const timelineEvents = (wikipediaResult.timeline || []).map((event) => ({
            date: event.date,
            title: event.event_text,
            category: this.mapEventCategory(event.categories[0]) || 'milestone',
            description: event.source_snippet,
            source: 'wikipedia',
            confidence: event.confidence
        }));
        // Add a basic birth event if we can extract it
        const birthDate = this.extractDateOfBirth(wikipediaResult.extract);
        if (birthDate && !timelineEvents.some((e) => e.category === 'birth')) {
            timelineEvents.unshift({
                date: birthDate,
                title: `Born`,
                category: 'birth',
                description: `Birth date`,
                source: 'wikipedia',
                confidence: 0.9
            });
        }
        return {
            personalInfo,
            professionalInfo,
            achievements,
            timeline: timelineEvents,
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
    async enhanceAIAnalysisWithScrapedData(aiAnalysis, scrapedData) {
        console.log('Enhancing AI analysis with scraped data...');
        try {
            // Use AI to create enhanced timeline from scraped data
            const enhancedTimeline = await this.generateEnhancedTimelineFromScrapedData(aiAnalysis, scrapedData);
            // Merge the timelines
            const combinedTimeline = [
                ...aiAnalysis.unifiedProfile.timeline,
                ...enhancedTimeline
            ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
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
        }
        catch (error) {
            console.error('Error enhancing AI analysis with scraped data:', error);
            return aiAnalysis; // Return original if enhancement fails
        }
    }
    /**
     * Generate enhanced timeline from scraped data
     */
    async generateEnhancedTimelineFromScrapedData(aiAnalysis, scrapedData) {
        const timeline = [];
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
        }
        catch (error) {
            console.error('Error generating timeline from scraped data:', error);
        }
        return timeline;
    }
    // Helper methods for enhanced profile processing
    extractProfessionFromSnippet(snippet, descriptor) {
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
    extractLocationFromSnippet(snippet) {
        const locationPattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*([A-Z]{2}|[A-Z][a-z]+)/g;
        const match = locationPattern.exec(snippet);
        if (match) {
            return `${match[1]}, ${match[2]}`;
        }
        return undefined;
    }
    extractCompanyFromSnippet(snippet, descriptor) {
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
    mapSourceType(sourceType) {
        const sourceMap = {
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
    extractBirthDateFromTimeline(timeline) {
        const birthEvent = timeline.find(event => event.category === 'birth');
        return birthEvent?.date;
    }
    extractEducationFromTimeline(timeline) {
        return timeline
            .filter(event => event.category === 'education')
            .map(event => ({
            institution: this.extractInstitutionFromTitle(event.title),
            degree: this.extractDegreeFromDescription(event.description),
            year: event.date ? new Date(event.date).getFullYear().toString() : undefined
        }));
    }
    extractExperienceFromTimeline(timeline) {
        return timeline
            .filter(event => event.category === 'career')
            .map(event => ({
            title: this.extractJobTitleFromTitle(event.title),
            company: this.extractCompanyFromTitle(event.title),
            startDate: event.date,
            description: event.description
        }));
    }
    extractAchievementsFromTimeline(timeline) {
        return timeline
            .filter(event => event.category === 'achievement')
            .map(event => ({
            title: event.title,
            date: event.date,
            description: event.description,
            source: event.source
        }));
    }
    extractInstitutionFromTitle(title) {
        const match = title.match(/at\s+(.+)$/i);
        return match ? match[1] : title;
    }
    extractDegreeFromDescription(description) {
        const degreeMatch = description.match(/(bachelor|master|phd|degree|diploma|certification)/i);
        return degreeMatch ? degreeMatch[0] : undefined;
    }
    extractJobTitleFromTitle(title) {
        const match = title.match(/^([^@]+)(?:\s+at\s+.+)?$/i);
        return match ? match[1].trim() : title;
    }
    extractCompanyFromTitle(title) {
        const match = title.match(/at\s+(.+)$/i);
        return match ? match[1] : undefined;
    }
    /**
     * Fallback to basic aggregation when AI analysis fails
     */
    async fallbackToBasicAggregation(personName) {
        console.log('Using basic fallback aggregation...');
        const aggregatedData = {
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
        }
        catch (error) {
            console.warn('Fallback Wikipedia fetch failed:', error);
        }
        return aggregatedData;
    }
    // Helper methods for data extraction
    extractDateOfBirth(text) {
        const birthPatterns = [
            /born\s+(?:on\s+)?([A-Z][a-z]+\s+\d{1,2},?\s+\d{4})/i,
            /\(born\s+([^)]+)\)/i,
            /birth.*?(\d{4})/i
        ];
        for (const pattern of birthPatterns) {
            const match = text.match(pattern);
            if (match)
                return match[1];
        }
        return undefined;
    }
    extractLocation(text) {
        const locationPatterns = [
            /born\s+in\s+([^,]+(?:,\s*[^,]+)?)/i,
            /from\s+([A-Z][a-z]+(?:,\s*[A-Z][a-z]+)?)/i
        ];
        for (const pattern of locationPatterns) {
            const match = text.match(pattern);
            if (match)
                return match[1];
        }
        return undefined;
    }
    extractEducation(text) {
        const educationPatterns = [
            /(?:graduated|studied|attended)\s+(?:from\s+)?([^.]+(?:University|College|Institute|School))/gi
        ];
        const education = [];
        for (const pattern of educationPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                education.push({ institution: match[1].trim() });
            }
        }
        return education;
    }
    extractCurrentPosition(text) {
        const positionPatterns = [
            /(?:is|serves as)\s+(?:the\s+)?([^.]+(?:CEO|CTO|President|Director|Founder))/i,
            /(CEO|CTO|President|Director|Founder)\s+of\s+([^.]+)/i
        ];
        for (const pattern of positionPatterns) {
            const match = text.match(pattern);
            if (match)
                return match[1];
        }
        return undefined;
    }
    extractWorkExperience(text) {
        // Simple extraction - can be enhanced
        return [];
    }
    extractAchievements(text) {
        const achievementPatterns = [
            /(?:won|received|awarded)\s+([^.]+)/gi,
            /(?:Nobel|Pulitzer|Grammy|Oscar|Emmy)\s+([^.]+)/gi
        ];
        const achievements = [];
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
    extractPersonalInfoFromSearch(searchResults) {
        // Extract basic info from Google search results
        return {};
    }
    extractProfessionalInfoFromSearch(searchResults) {
        // Extract professional info from Google search results
        return {};
    }
    mapEventCategory(category) {
        const categoryMap = {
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
    getSourceAttributionManager() {
        return this.sourceAttributionManager;
    }
    /**
     * Create fetch promises for safe sources only (avoiding problematic platform scraping)
     */
    createFetchPromises(personId, personName, knownSources) {
        const promises = [];
        // Only add Google search promise for now
        // Platform adapters are disabled due to URL validation issues
        promises.push(this.fetchFromGoogleSearch(personName));
        return promises;
    }
    /**
     * Fetch data from a specific platform adapter
     */
    async fetchFromPlatform(adapter, personId, personName) {
        try {
            const data = await adapter.fetchPersonData(personId);
            // Create data source for attribution
            if (data && Object.keys(data).length > 0) {
                const dataSource = {
                    platform: adapter.platform,
                    url: `https://${adapter.platform}.com/profile/${personId}`,
                    credibility: {
                        score: 0.8,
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
                this.sourceAttributionManager.trackDataExtraction(sourceId, Object.keys(data));
            }
            return { platform: adapter.platform, data };
        }
        catch (error) {
            return { platform: adapter.platform, data: null };
        }
    }
    /**
     * Fetch data from Google Search
     */
    async fetchFromGoogleSearch(personName) {
        try {
            const searchResults = await this.googleSearch.searchPerson(personName);
            // Create data sources for each search result
            searchResults.forEach(result => {
                const dataSource = {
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
                this.sourceAttributionManager.trackDataExtraction(sourceId, ['title', 'snippet', 'url']);
            });
            return { platform: 'google-search', data: searchResults };
        }
        catch (error) {
            return { platform: 'google-search', data: null };
        }
    }
    /**
     * Process all fetch results and create aggregated data
     */
    processResults(results) {
        const aggregatedData = {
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
     * Simple hash function for generating IDs
     */
    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(36);
    }
    
    /**
     * Convert AnalyzedPerson to AggregatedPersonData format
     */
    convertAnalyzedPersonToAggregatedData(analyzedPerson) {
        return {
            sources: analyzedPerson.sources.map((source) => ({
                platform: source.platform,
                url: source.url,
                credibility: {
                    score: 0.9,
                    factors: ['Wikipedia verified', 'AI analyzed'],
                    verificationStatus: 'verified'
                },
                lastUpdated: new Date(),
                dataPoints: ['biography', 'timeline', 'achievements']
            })),
            personalInfo: {
                location: analyzedPerson.refinedProfile.location,
                education: [],
                dateOfBirth: undefined,
                languages: []
            },
            professionalInfo: {
                company: analyzedPerson.refinedProfile.company,
                currentRole: analyzedPerson.refinedProfile.profession,
                industry: undefined,
                experience: [],
                skills: [],
                certifications: [],
                projects: []
            },
            achievements: analyzedPerson.comprehensiveTimeline
                .filter((event) => event.category === 'achievement')
                .map((event) => ({
                title: event.title,
                date: event.date,
                description: event.description,
                category: event.category,
                source: event.source
            })),
            timeline: analyzedPerson.comprehensiveTimeline.map((event) => ({
                title: event.title,
                date: event.date,
                description: event.detailedDescription || event.description,
                category: event.category,
                source: event.source
            }))
        };
    }
}
exports.DataAggregationOrchestrator = DataAggregationOrchestrator;