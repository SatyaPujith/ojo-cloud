"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PersonSearchController = void 0;
const person_search_types_1 = require("./person-search-types");
const disambiguation_engine_1 = require("./disambiguation-engine");
const person_search_utils_1 = require("./person-search-utils");
const multi_source_1 = require("./multi-source");
const wiki_1 = require("./wiki");
const enhanced_search_processor_1 = require("./enhanced-search-processor");
const comprehensive_data_collector_1 = require("./comprehensive-data-collector");
const ai_person_analyzer_1 = require("./ai-person-analyzer");
const smart_search_controller_1 = require("./smart-search-controller");
/**
 * PersonSearchController handles the initial person search and orchestrates
 * search across multiple sources with disambiguation support.
 */
class PersonSearchController {
    constructor() {
        this.sessions = new Map();
        this.disambiguationEngine = new disambiguation_engine_1.DisambiguationEngine();
        this.enhancedProcessor = new enhanced_search_processor_1.EnhancedSearchProcessor();
        this.dataCollector = new comprehensive_data_collector_1.ComprehensiveDataCollector();
        this.aiAnalyzer = new ai_person_analyzer_1.AIPersonAnalyzer();
        this.smartSearchController = new smart_search_controller_1.SmartSearchController();
    }
    /**
     * Main search method that orchestrates person search with intelligent Wikipedia-first strategy
     * @param query - The person's name to search for
     * @param options - Optional search options (for compatibility)
     * @returns PersonSearchResponse with smart search results
     */
    async searchPerson(query, options) {
        try {
            console.log(`🧠 Starting smart person search for: "${query}"`);
            // Step 1: Use Smart Search Controller for intelligent search strategy
            const smartSearchResult = await this.smartSearchController.searchPerson(query);
            console.log(`🎯 Smart search strategy: ${smartSearchResult.strategy}`);
            console.log(`📊 Found ${smartSearchResult.candidates.length} candidates`);
            console.log(`🔀 Requires disambiguation: ${smartSearchResult.requiresDisambiguation}`);
            console.log(`👥 Common name detected: ${smartSearchResult.commonNameDetected}`);
            // Debug: Log first candidate details
            if (smartSearchResult.candidates.length > 0) {
                const firstCandidate = smartSearchResult.candidates[0];
                console.log(`🔍 First candidate: ${firstCandidate.name} (${firstCandidate.source_type})`);
                console.log(`📚 Has Wikipedia data: ${!!firstCandidate.wikipediaData}`);
            }
            if (smartSearchResult.candidates.length === 0) {
                return {
                    success: true,
                    data: [],
                    requiresDisambiguation: false
                };
            }
            // Step 2: Handle different strategies
            if (smartSearchResult.strategy === 'wikipedia-direct') {
                // Wikipedia direct - use Wikipedia data directly, send to AI for timeline processing
                console.log('📚 Using Wikipedia direct strategy - processing with AI...');
                const wikipediaCandidate = smartSearchResult.candidates[0];
                const wikipediaData = wikipediaCandidate.wikipediaData;
                console.log(`📖 Wikipedia data available: extract=${!!wikipediaData.extract}, timeline=${wikipediaData.timeline?.length || 0} events`);
                // Create comprehensive data structure for AI analysis
                const comprehensiveData = {
                    query,
                    totalSources: 1,
                    collectedSources: [{
                            url: wikipediaCandidate.source_url,
                            title: wikipediaCandidate.name,
                            snippet: wikipediaCandidate.snippet,
                            platform: 'wikipedia',
                            extractedText: wikipediaData.extract,
                            fullContent: wikipediaData.fullText,
                            dates: wikipediaData.timeline?.map((t) => t.date) || [],
                            events: wikipediaData.timeline?.map((t) => t.event_text) || [],
                            personalInfo: {
                                name: wikipediaCandidate.name,
                                biography: wikipediaData.extract,
                                timeline: wikipediaData.timeline || [],
                                profileImage: wikipediaCandidate.image_url
                            }
                        }],
                    rawSearchResults: [wikipediaCandidate]
                };
                console.log('🤖 Sending Wikipedia data to AI for analysis...');
                // Use AI to process Wikipedia data and create timeline
                try {
                    const aiAnalysis = await this.aiAnalyzer.analyzeAllData(comprehensiveData);
                    console.log(`✅ AI analysis complete: ${aiAnalysis.persons.length} persons, ${aiAnalysis.totalSourcesAnalyzed} sources analyzed`);
                    // Convert AI analysis to PersonSearchResult format
                    const processedResults = aiAnalysis.persons.map(person => this.convertAnalyzedPersonToSearchResult(person));
                    return {
                        success: true,
                        data: processedResults,
                        requiresDisambiguation: false
                    };
                }
                catch (aiError) {
                    console.error('❌ AI analysis failed, using fallback Wikipedia conversion:', aiError);
                    // Fallback: Use direct Wikipedia conversion without AI
                    const processedResult = await this.convertWikipediaToSearchResult(wikipediaCandidate);
                    return {
                        success: true,
                        data: [processedResult],
                        requiresDisambiguation: false
                    };
                }
            }
            // Step 3: For multi-source or disambiguation strategies, collect comprehensive data
            console.log('🌐 Using multi-source strategy - collecting comprehensive data...');
            // Create a mock comprehensive data structure from smart search results
            const comprehensiveData = {
                query,
                totalSources: smartSearchResult.candidates.length,
                collectedSources: smartSearchResult.candidates.map(candidate => ({
                    url: candidate.source_url,
                    title: candidate.name,
                    snippet: candidate.snippet,
                    platform: candidate.source_type,
                    extractedText: candidate.snippet,
                    dates: [],
                    events: [],
                    personalInfo: candidate.wikipediaData ? {
                        name: candidate.name,
                        biography: candidate.wikipediaData.extract,
                        timeline: candidate.wikipediaData.timeline || []
                    } : undefined
                })),
                rawSearchResults: smartSearchResult.candidates
            };
            // Step 4: Use AI to analyze the data
            console.log('🤖 Analyzing collected data with AI...');
            const aiAnalysis = await this.aiAnalyzer.analyzeAllData(comprehensiveData);
            // Step 5: Convert AI analysis to PersonSearchResult format
            const processedResults = aiAnalysis.persons.map(person => this.convertAnalyzedPersonToSearchResult(person));
            // Step 6: Determine final disambiguation requirement
            const finalRequiresDisambiguation = smartSearchResult.requiresDisambiguation || processedResults.length > 1;
            console.log(`✅ AI analysis complete: Found ${aiAnalysis.distinctPersonsFound} distinct persons from ${aiAnalysis.totalSourcesAnalyzed} sources`);
            if (!finalRequiresDisambiguation) {
                // Single person identified
                return {
                    success: true,
                    data: processedResults,
                    requiresDisambiguation: false
                };
            }
            // Step 5: Multiple distinct persons found - create session for disambiguation
            const sessionId = (0, person_search_utils_1.generateSessionId)();
            const session = {
                sessionId,
                query,
                disambiguationResults: processedResults,
                createdAt: new Date(),
                expiresAt: new Date(Date.now() + 30 * 60 * 1000) // 30 minutes
            };
            this.sessions.set(sessionId, session);
            // Clean up expired sessions
            this.cleanupExpiredSessions();
            return {
                success: true,
                data: processedResults,
                requiresDisambiguation: true,
                sessionId
            };
        }
        catch (error) {
            console.error('Error in AI-powered person search:', error);
            return {
                success: false,
                requiresDisambiguation: false,
                error: {
                    code: 'SEARCH_ERROR',
                    message: error instanceof Error ? error.message : 'Unknown search error occurred',
                    retryable: true
                }
            };
        }
    }
    /**
     * Retrieve a search session by ID
     * @param sessionId - The session identifier
     * @returns SearchSession or null if not found/expired
     */
    getSession(sessionId) {
        const session = this.sessions.get(sessionId);
        if (!session) {
            return null;
        }
        // Check if session is expired
        if (session.expiresAt < new Date()) {
            this.sessions.delete(sessionId);
            return null;
        }
        return session;
    }
    /**
     * Update a search session with selected person
     * @param sessionId - The session identifier
     * @param selectedPersonId - The ID of the selected person
     * @returns boolean indicating success
     */
    updateSessionSelection(sessionId, selectedPersonId) {
        const session = this.getSession(sessionId);
        if (!session) {
            return false;
        }
        // Verify the selected person exists in the disambiguation results
        const selectedPerson = session.disambiguationResults?.find(p => p.id === selectedPersonId);
        if (!selectedPerson) {
            return false;
        }
        session.selectedPerson = selectedPersonId;
        this.sessions.set(sessionId, session);
        return true;
    }
    /**
     * Generate comprehensive timeline for selected person using Wikipedia-first strategy
     * @param sessionId - The session identifier
     * @param selectedPersonId - The ID of the selected person
     * @returns Enhanced PersonSearchResult with comprehensive timeline
     */
    async generateComprehensiveTimeline(sessionId, selectedPersonId) {
        console.log(`🕒 Generating comprehensive timeline for person: ${selectedPersonId}`);
        try {
            const session = this.getSession(sessionId);
            if (!session) {
                console.error('❌ Session not found');
                return null;
            }
            // Find the selected person in disambiguation results
            const selectedPerson = session.disambiguationResults?.find(p => p.id === selectedPersonId);
            if (!selectedPerson) {
                console.error('❌ Selected person not found in session');
                return null;
            }
            console.log(`📊 Selected person: ${selectedPerson.name}`);
            console.log(`🔍 Strategy: Try Wikipedia first for rich timeline, fallback to existing data`);
            // STEP 1: Always try Wikipedia first to get rich biographical data
            console.log('📚 Step 1: Searching Wikipedia for comprehensive biographical data...');
            try {
                const wikipediaResults = await (0, wiki_1.searchWikipedia)(selectedPerson.name);
                if (wikipediaResults.length > 0) {
                    console.log(`✅ Found Wikipedia data! Using rich Wikipedia content for ${selectedPerson.name}`);
                    // Use Wikipedia data as primary source for comprehensive timeline
                    const wikipediaData = wikipediaResults[0];
                    const wikipediaComprehensiveData = {
                        query: selectedPerson.name,
                        totalSources: 1,
                        collectedSources: [{
                                url: wikipediaData.url,
                                title: selectedPerson.name,
                                snippet: wikipediaData.extract,
                                platform: 'wikipedia',
                                extractedText: wikipediaData.fullText || wikipediaData.extract,
                                fullContent: wikipediaData.fullText,
                                dates: wikipediaData.timeline?.map((t) => t.date) || [],
                                events: wikipediaData.timeline?.map((t) => t.event_text) || [],
                                personalInfo: {
                                    name: selectedPerson.name,
                                    biography: wikipediaData.extract,
                                    timeline: wikipediaData.timeline || [],
                                    profileImage: wikipediaData.image?.url
                                }
                            }],
                        rawSearchResults: [selectedPerson]
                    };
                    console.log('🤖 Processing Wikipedia data with AI for comprehensive timeline...');
                    // Use AI to process Wikipedia data and create comprehensive timeline
                    const aiAnalysis = await this.aiAnalyzer.analyzeAllData(wikipediaComprehensiveData);
                    if (aiAnalysis.persons.length > 0) {
                        const wikipediaPerson = aiAnalysis.persons[0];
                        // Generate enhanced timeline from Wikipedia data
                        const enhancedPerson = await this.aiAnalyzer.generateComprehensiveTimeline(wikipediaPerson);
                        console.log(`✅ Wikipedia success: Generated rich timeline with ${enhancedPerson.comprehensiveTimeline.length} events from Wikipedia`);
                        // Convert to result format
                        const enhancedResult = this.convertAnalyzedPersonToSearchResult(enhancedPerson);
                        return enhancedResult;
                    }
                }
            }
            catch (wikipediaError) {
                console.log(`⚠️ Wikipedia search failed: ${wikipediaError instanceof Error ? wikipediaError.message : 'Unknown error'}`);
            }
            // STEP 2: Fallback to existing data if Wikipedia doesn't have good results
            console.log('🌐 Step 2: Wikipedia not available, using existing disambiguation data...');
            // Create comprehensive data from existing disambiguation data
            const existingComprehensiveData = {
                query: selectedPerson.name,
                totalSources: 1,
                collectedSources: [{
                        url: selectedPerson.previewData?.sourceUrl || '',
                        title: selectedPerson.name,
                        snippet: selectedPerson.previewData?.snippet || '',
                        platform: selectedPerson.primarySource || 'web',
                        extractedText: selectedPerson.previewData?.snippet || '',
                        fullContent: selectedPerson.previewData?.snippet || '',
                        dates: [],
                        events: [],
                        personalInfo: {
                            name: selectedPerson.name,
                            biography: selectedPerson.previewData?.snippet || '',
                            company: selectedPerson.previewData?.company,
                            location: selectedPerson.previewData?.location,
                            profession: selectedPerson.profession,
                            profileImage: selectedPerson.previewData?.profileImage
                        }
                    }],
                rawSearchResults: [selectedPerson]
            };
            console.log('🤖 Processing existing data with AI for timeline...');
            // Use AI to process existing data
            const aiAnalysis = await this.aiAnalyzer.analyzeAllData(existingComprehensiveData);
            if (aiAnalysis.persons.length === 0) {
                console.error('❌ No persons found in AI analysis');
                return null;
            }
            // Find the matching person
            const matchingAnalyzedPerson = aiAnalysis.persons.find(p => this.calculateNameSimilarity(p.name, selectedPerson.name) > 0.7) || aiAnalysis.persons[0];
            console.log(`🎯 Found matching person: ${matchingAnalyzedPerson.name}`);
            // Generate timeline using existing data
            const enhancedPerson = await this.aiAnalyzer.generateComprehensiveTimeline(matchingAnalyzedPerson);
            console.log(`✅ Existing data success: Generated timeline with ${enhancedPerson.comprehensiveTimeline.length} events from existing data`);
            // Convert back to PersonSearchResult format with enhanced timeline
            const enhancedResult = this.convertAnalyzedPersonToSearchResult(enhancedPerson);
            return enhancedResult;
        }
        catch (error) {
            console.error('❌ Error generating comprehensive timeline:', error);
            return null;
        }
    }
    /**
     * Perform search across multiple sources
     * @param query - The search query
     * @returns Array of PersonSearchResult
     */
    async performMultiSourceSearch(query) {
        const results = [];
        try {
            console.log(`Calling searchAllSources for: "${query}"`);
            // Perform actual multi-source search
            const candidates = await (0, multi_source_1.searchAllSources)(query);
            console.log(`searchAllSources returned ${candidates.length} candidates`);
            if (candidates.length > 0) {
                console.log('First candidate:', JSON.stringify(candidates[0], null, 2));
            }
            // Convert PersonCandidate to PersonSearchResult format
            const convertedResults = candidates.map((candidate, index) => {
                // Create a more stable ID based on name and source for better deduplication
                const normalizedName = candidate.name.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, '_');
                const result = {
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
                console.log(`Converted candidate ${index}:`, JSON.stringify(result, null, 2));
                return result;
            });
            results.push(...convertedResults);
            // Validate all results against schema
            const validatedResults = results.filter(result => {
                try {
                    person_search_types_1.PersonSearchResultSchema.parse(result);
                    return true;
                }
                catch (error) {
                    console.warn('Invalid search result filtered out:', error);
                    console.warn('Result that failed validation:', JSON.stringify(result, null, 2));
                    return false;
                }
            });
            console.log(`Found ${validatedResults.length} valid search results for "${query}"`);
            return validatedResults;
        }
        catch (error) {
            console.error('Error in multi-source search:', error);
            throw new Error(`Multi-source search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    /**
     * Extract profession from snippet text
     */
    extractProfessionFromSnippet(snippet, descriptor) {
        // Common profession keywords
        const professionKeywords = [
            'CEO', 'CTO', 'Engineer', 'Developer', 'Manager', 'Director', 'President',
            'Founder', 'Professor', 'Doctor', 'Researcher', 'Analyst', 'Consultant',
            'Designer', 'Artist', 'Writer', 'Journalist', 'Actor', 'Musician'
        ];
        const text = `${snippet} ${descriptor}`.toLowerCase();
        for (const profession of professionKeywords) {
            if (text.includes(profession.toLowerCase())) {
                return profession;
            }
        }
        // Fallback to descriptor or generic
        return descriptor || 'Professional';
    }
    /**
     * Extract location from snippet text
     */
    extractLocationFromSnippet(snippet) {
        // Simple location extraction - look for patterns like "City, State" or "City, Country"
        const locationPattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*([A-Z]{2}|[A-Z][a-z]+)/g;
        const match = locationPattern.exec(snippet);
        if (match) {
            return `${match[1]}, ${match[2]}`;
        }
        return undefined;
    }
    /**
     * Extract company from snippet text
     */
    extractCompanyFromSnippet(snippet, descriptor) {
        // Look for company indicators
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
        // Check descriptor for company info
        if (descriptor && !descriptor.includes('Profile') && !descriptor.includes('profile')) {
            return descriptor;
        }
        return undefined;
    }
    /**
     * Map source type to display name
     */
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
    /**
     * Calculate similarity between two names
     */
    calculateNameSimilarity(name1, name2) {
        const n1 = name1.toLowerCase().trim();
        const n2 = name2.toLowerCase().trim();
        if (n1 === n2)
            return 1.0;
        const words1 = n1.split(/\s+/);
        const words2 = n2.split(/\s+/);
        // Count exact word matches
        let exactMatches = 0;
        for (const word1 of words1) {
            if (words2.includes(word1)) {
                exactMatches++;
            }
        }
        // Calculate similarity based on exact word matches
        const maxWords = Math.max(words1.length, words2.length);
        return exactMatches / maxWords;
    }
    /**
     * Convert AI analyzed person to PersonSearchResult for compatibility
     */
    convertAnalyzedPersonToSearchResult(person) {
        return {
            id: person.id,
            name: person.refinedProfile.name,
            profession: person.refinedProfile.profession,
            primarySource: 'AI-Analyzed',
            confidence: person.confidence,
            previewData: {
                profileImage: person.refinedProfile.profileImage,
                location: person.refinedProfile.location,
                company: person.refinedProfile.company,
                title: person.refinedProfile.name,
                platforms: [...new Set(person.sources.map(s => s.platform))],
                sourceUrl: person.sources.length > 0 ? person.sources[0].url : '',
                snippet: `${person.refinedProfile.bio} Comprehensive profile from ${person.sources.length} sources.`,
                allSourceUrls: person.sources.map(s => ({
                    platform: s.platform,
                    url: s.url
                })),
                // Include the comprehensive timeline data
                comprehensiveTimeline: person.comprehensiveTimeline
            }
        };
    }
    /**
     * Convert enhanced profile to PersonSearchResult for compatibility
     */
    convertEnhancedProfileToSearchResult(profile) {
        return {
            id: profile.id,
            name: profile.name,
            profession: profile.profession,
            primarySource: profile.sources.length > 0 ? profile.sources[0].platform : 'Enhanced',
            confidence: profile.confidence,
            previewData: {
                profileImage: profile.previewData.profileImage,
                location: profile.previewData.location,
                company: profile.previewData.company,
                title: profile.name,
                platforms: profile.previewData.platforms,
                sourceUrl: profile.sources.length > 0 ? profile.sources[0].url : '',
                snippet: profile.previewData.snippet,
                allSourceUrls: profile.sources.map(s => ({
                    platform: s.platform,
                    url: s.url
                }))
            }
        };
    }
    /**
     * Convert Wikipedia candidate to PersonSearchResult for direct Wikipedia strategy
     */
    async convertWikipediaToSearchResult(candidate) {
        const wikipediaData = candidate.wikipediaData;
        return {
            id: `wikipedia-${Date.now()}`,
            name: candidate.name,
            profession: 'Wikipedia Biography',
            primarySource: 'wikipedia',
            confidence: candidate.confidence,
            previewData: {
                profileImage: candidate.image_url || wikipediaData?.image?.url,
                location: undefined,
                company: undefined,
                title: candidate.name,
                platforms: ['wikipedia'],
                sourceUrl: candidate.source_url,
                snippet: candidate.snippet,
                allSourceUrls: [{
                        platform: 'wikipedia',
                        url: candidate.source_url
                    }],
                comprehensiveTimeline: wikipediaData?.timeline?.map((event) => ({
                    date: event.date,
                    title: event.event_text.substring(0, 50),
                    description: event.event_text,
                    detailedDescription: event.event_text,
                    category: this.mapWikipediaCategory(event.categories[0]),
                    source: 'wikipedia',
                    confidence: event.confidence,
                    relatedInfo: []
                })) || []
            }
        };
    }
    /**
     * Map Wikipedia categories to our timeline categories
     */
    mapWikipediaCategory(category) {
        const categoryMap = {
            'birth': 'birth',
            'education': 'education',
            'career': 'career',
            'award': 'achievement',
            'personal': 'personal'
        };
        return categoryMap[category] || 'milestone';
    }
    /**
     * Clean up expired sessions to prevent memory leaks
     */
    cleanupExpiredSessions() {
        const now = new Date();
        const expiredSessions = [];
        for (const [sessionId, session] of this.sessions.entries()) {
            if (session.expiresAt < now) {
                expiredSessions.push(sessionId);
            }
        }
        expiredSessions.forEach(sessionId => {
            this.sessions.delete(sessionId);
        });
        if (expiredSessions.length > 0) {
            console.log(`Cleaned up ${expiredSessions.length} expired search sessions`);
        }
    }
}
exports.PersonSearchController = PersonSearchController;
