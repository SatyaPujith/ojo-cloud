"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createGoogleSearchService = exports.GoogleSearchAPIService = exports.ProcessedSearchResultSchema = exports.GoogleSearchResponseSchema = exports.GoogleSearchItemSchema = void 0;
const zod_1 = require("zod");
const api_resilience_1 = require("./api-resilience");
// ============================================================================
// Google Search API Service for Person Search
// ============================================================================
// Google Search API Response Schemas
exports.GoogleSearchItemSchema = zod_1.z.object({
    title: zod_1.z.string(),
    link: zod_1.z.string().url(),
    snippet: zod_1.z.string(),
    displayLink: zod_1.z.string().optional(),
    formattedUrl: zod_1.z.string().optional(),
    htmlTitle: zod_1.z.string().optional(),
    htmlSnippet: zod_1.z.string().optional(),
    cacheId: zod_1.z.string().optional(),
    pagemap: zod_1.z.record(zod_1.z.any()).optional(),
});
exports.GoogleSearchResponseSchema = zod_1.z.object({
    kind: zod_1.z.string(),
    url: zod_1.z.object({
        type: zod_1.z.string(),
        template: zod_1.z.string(),
    }).optional(),
    queries: zod_1.z.record(zod_1.z.array(zod_1.z.object({
        title: zod_1.z.string().optional(),
        totalResults: zod_1.z.string().optional(),
        searchTerms: zod_1.z.string().optional(),
        count: zod_1.z.number().optional(),
        startIndex: zod_1.z.number().optional(),
        inputEncoding: zod_1.z.string().optional(),
        outputEncoding: zod_1.z.string().optional(),
        safe: zod_1.z.string().optional(),
        cx: zod_1.z.string().optional(),
    }))).optional(),
    context: zod_1.z.record(zod_1.z.any()).optional(),
    searchInformation: zod_1.z.object({
        searchTime: zod_1.z.number(),
        formattedSearchTime: zod_1.z.string(),
        totalResults: zod_1.z.string(),
        formattedTotalResults: zod_1.z.string(),
    }).optional(),
    items: zod_1.z.array(exports.GoogleSearchItemSchema).optional(),
});
exports.ProcessedSearchResultSchema = zod_1.z.object({
    url: zod_1.z.string().url(),
    title: zod_1.z.string(),
    snippet: zod_1.z.string(),
    domain: zod_1.z.string(),
    relevanceScore: zod_1.z.number().min(0).max(1),
    platform: zod_1.z.string().optional(),
    credibilityScore: zod_1.z.number().min(0).max(1),
    extractedData: zod_1.z.record(zod_1.z.any()).optional(),
});
class GoogleSearchAPIService {
    constructor(config) {
        this.config = config;
        this.resilience = (0, api_resilience_1.createGoogleSearchResilience)();
    }
    /**
     * Search for a person using optimized queries
     */
    async searchPerson(personName, additionalContext) {
        const queries = this.generatePersonSearchQueries(personName, additionalContext);
        const allResults = [];
        for (const query of queries) {
            try {
                const results = await this.resilience.executeWithResilience(() => this.performSearch(query), { errorClassifier: api_resilience_1.ErrorClassifier.isGoogleSearchRetryable });
                const processed = await this.processSearchResults(results, personName);
                allResults.push(...processed);
            }
            catch (error) {
                // Continue with other queries even if one fails
                console.warn(`Search query failed: ${query}`, error);
            }
        }
        // Remove duplicates and sort by relevance
        const uniqueResults = this.deduplicateResults(allResults);
        return this.rankResults(uniqueResults, personName);
    }
    /**
     * Generate optimized search queries for person search
     */
    generatePersonSearchQueries(personName, additionalContext) {
        const baseQueries = [
            `"${personName}"`,
            `${personName} portfolio`,
            `${personName} website`,
            `${personName} profile`,
            `${personName} about`,
            `${personName} biography`,
            `${personName} resume`,
            `${personName} developer`,
            `${personName} engineer`,
            `${personName} student`,
            `${personName} LinkedIn`,
            `${personName} GitHub`,
            `${personName} Twitter`, // Social media
        ];
        if (additionalContext) {
            baseQueries.unshift(`"${personName}" ${additionalContext}`);
            baseQueries.push(`${personName} ${additionalContext} profile`);
            baseQueries.push(`${personName} ${additionalContext} portfolio`);
        }
        return baseQueries.slice(0, 8); // Increased to 8 queries for better coverage
    }
    /**
     * Perform actual Google Search API call
     */
    async performSearch(query) {
        const url = new URL('https://www.googleapis.com/customsearch/v1');
        url.searchParams.set('key', this.config.apiKey);
        url.searchParams.set('cx', this.config.searchEngineId);
        url.searchParams.set('q', query);
        url.searchParams.set('num', this.config.maxResults.toString());
        url.searchParams.set('safe', this.config.safeSearch);
        url.searchParams.set('lr', `lang_${this.config.language}`);
        url.searchParams.set('gl', this.config.country);
        const response = await fetch(url.toString(), {
            headers: {
                'User-Agent': 'PersonSearchBot/1.0',
            },
            signal: AbortSignal.timeout(10000), // 10 second timeout
        });
        if (!response.ok) {
            const error = new Error(`Google Search API error: ${response.status} ${response.statusText}`);
            error.status = response.status;
            throw error;
        }
        const data = await response.json();
        return exports.GoogleSearchResponseSchema.parse(data);
    }
    /**
     * Process and filter search results
     */
    async processSearchResults(searchResponse, personName) {
        if (!searchResponse.items) {
            return [];
        }
        const results = [];
        for (const item of searchResponse.items) {
            try {
                const processed = await this.processSearchItem(item, personName);
                if (processed && this.isValidResult(processed)) {
                    results.push(processed);
                }
            }
            catch (error) {
                console.warn('Failed to process search item:', error);
                // Continue processing other items
            }
        }
        return results;
    }
    /**
     * Process individual search result item
     */
    async processSearchItem(item, personName) {
        const domain = this.extractDomain(item.link);
        const platform = this.identifyPlatform(domain);
        const relevanceScore = this.calculateRelevanceScore(item, personName);
        const credibilityScore = this.calculateCredibilityScore(domain, platform);
        // Filter out low-relevance results
        if (relevanceScore < 0.3) {
            return null;
        }
        return {
            url: item.link,
            title: item.title,
            snippet: item.snippet,
            domain,
            relevanceScore,
            platform,
            credibilityScore,
            extractedData: this.extractMetadata(item),
        };
    }
    /**
     * Calculate relevance score based on title, snippet, and URL
     */
    calculateRelevanceScore(item, personName) {
        let score = 0;
        const nameWords = personName.toLowerCase().split(' ');
        // Check title relevance
        const titleLower = item.title.toLowerCase();
        const titleMatches = nameWords.filter(word => titleLower.includes(word)).length;
        score += (titleMatches / nameWords.length) * 0.4;
        // Check snippet relevance
        const snippetLower = item.snippet.toLowerCase();
        const snippetMatches = nameWords.filter(word => snippetLower.includes(word)).length;
        score += (snippetMatches / nameWords.length) * 0.3;
        // Check URL relevance
        const urlLower = item.link.toLowerCase();
        const urlMatches = nameWords.filter(word => urlLower.includes(word)).length;
        score += (urlMatches / nameWords.length) * 0.2;
        // Bonus for profile-related keywords
        const profileKeywords = ['profile', 'about', 'bio', 'biography', 'linkedin', 'github', 'twitter'];
        const portfolioKeywords = ['portfolio', 'website', 'personal site', 'resume', 'cv'];
        const developerKeywords = ['developer', 'engineer', 'programmer', 'student', 'projects'];
        const hasProfileKeywords = profileKeywords.some(keyword => titleLower.includes(keyword) || snippetLower.includes(keyword));
        const hasPortfolioKeywords = portfolioKeywords.some(keyword => titleLower.includes(keyword) || snippetLower.includes(keyword));
        const hasDeveloperKeywords = developerKeywords.some(keyword => titleLower.includes(keyword) || snippetLower.includes(keyword));
        if (hasProfileKeywords)
            score += 0.1;
        if (hasPortfolioKeywords)
            score += 0.15; // Higher bonus for portfolios
        if (hasDeveloperKeywords)
            score += 0.1;
        return Math.min(score, 1);
    }
    /**
     * Calculate credibility score based on domain and platform
     */
    calculateCredibilityScore(domain, platform) {
        // High credibility platforms
        const highCredibility = [
            'linkedin.com', 'github.com', 'scholar.google.com', 'researchgate.net',
            'orcid.org', 'ieee.org', 'acm.org', 'wikipedia.org'
        ];
        // Medium credibility platforms
        const mediumCredibility = [
            'twitter.com', 'facebook.com', 'instagram.com', 'youtube.com',
            'medium.com', 'dev.to', 'stackoverflow.com', 'geeksforgeeks.org'
        ];
        if (highCredibility.some(cred => domain.includes(cred))) {
            return 0.9;
        }
        if (mediumCredibility.some(cred => domain.includes(cred))) {
            return 0.7;
        }
        // Academic or government domains
        if (domain.endsWith('.edu') || domain.endsWith('.gov')) {
            return 0.8;
        }
        // Organization domains
        if (domain.endsWith('.org')) {
            return 0.6;
        }
        // Default credibility for other domains
        return 0.5;
    }
    /**
     * Extract domain from URL
     */
    extractDomain(url) {
        try {
            return new URL(url).hostname;
        }
        catch {
            return '';
        }
    }
    /**
     * Identify platform from domain
     */
    identifyPlatform(domain) {
        const platformMap = {
            'linkedin.com': 'LinkedIn',
            'github.com': 'GitHub',
            'twitter.com': 'Twitter',
            'facebook.com': 'Facebook',
            'instagram.com': 'Instagram',
            'youtube.com': 'YouTube',
            'scholar.google.com': 'Google Scholar',
            'researchgate.net': 'ResearchGate',
            'orcid.org': 'ORCID',
            'medium.com': 'Medium',
            'dev.to': 'Dev.to',
            'stackoverflow.com': 'Stack Overflow',
            'geeksforgeeks.org': 'GeeksforGeeks',
        };
        for (const [domainPattern, platform] of Object.entries(platformMap)) {
            if (domain.includes(domainPattern)) {
                return platform;
            }
        }
        return undefined;
    }
    /**
     * Extract metadata from search item
     */
    extractMetadata(item) {
        const metadata = {};
        if (item.pagemap) {
            // Extract structured data
            if (item.pagemap.person) {
                metadata.person = item.pagemap.person;
            }
            if (item.pagemap.organization) {
                metadata.organization = item.pagemap.organization;
            }
            if (item.pagemap.metatags) {
                metadata.metatags = item.pagemap.metatags;
            }
        }
        return metadata;
    }
    /**
     * Validate search result
     */
    isValidResult(result) {
        // Filter out obviously irrelevant results
        const blacklistedDomains = [
            'spam.com', 'ads.com', 'malware.com' // Add actual blacklisted domains
        ];
        return !blacklistedDomains.some(domain => result.domain.includes(domain)) &&
            result.relevanceScore > 0 &&
            result.url.startsWith('http');
    }
    /**
     * Remove duplicate results
     */
    deduplicateResults(results) {
        const seen = new Set();
        return results.filter(result => {
            const key = result.url;
            if (seen.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
    }
    /**
     * Rank results by relevance and credibility
     */
    rankResults(results, personName) {
        return results.sort((a, b) => {
            // Combined score: 70% relevance + 30% credibility
            const scoreA = (a.relevanceScore * 0.7) + (a.credibilityScore * 0.3);
            const scoreB = (b.relevanceScore * 0.7) + (b.credibilityScore * 0.3);
            return scoreB - scoreA;
        });
    }
    /**
     * Get service status
     */
    getStatus() {
        return this.resilience.getStatus();
    }
}
exports.GoogleSearchAPIService = GoogleSearchAPIService;
/**
 * Factory function to create Google Search API service
 */
function createGoogleSearchService() {
    const config = {
        apiKey: process.env.GOOGLE_SEARCH_API_KEY || '',
        searchEngineId: process.env.GOOGLE_SEARCH_ENGINE_ID || '',
        maxResults: 10,
        safeSearch: 'medium',
        language: 'en',
        country: 'us',
    };
    if (!config.apiKey || !config.searchEngineId) {
        throw new Error('Google Search API configuration is missing. Please set GOOGLE_SEARCH_API_KEY and GOOGLE_SEARCH_ENGINE_ID environment variables.');
    }
    return new GoogleSearchAPIService(config);
}
exports.createGoogleSearchService = createGoogleSearchService;
