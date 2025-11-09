import { z } from 'zod';
import { APIResilienceManager, ErrorClassifier, createGoogleSearchResilience } from './api-resilience';

// ============================================================================
// Google Search API Service for Person Search
// ============================================================================

// Google Search API Response Schemas
export const GoogleSearchItemSchema = z.object({
  title: z.string(),
  link: z.string().url(),
  snippet: z.string(),
  displayLink: z.string().optional(),
  formattedUrl: z.string().optional(),
  htmlTitle: z.string().optional(),
  htmlSnippet: z.string().optional(),
  cacheId: z.string().optional(),
  pagemap: z.record(z.any()).optional(),
});

export const GoogleSearchResponseSchema = z.object({
  kind: z.string(),
  url: z.object({
    type: z.string(),
    template: z.string(),
  }).optional(),
  queries: z.record(z.array(z.object({
    title: z.string().optional(),
    totalResults: z.string().optional(),
    searchTerms: z.string().optional(),
    count: z.number().optional(),
    startIndex: z.number().optional(),
    inputEncoding: z.string().optional(),
    outputEncoding: z.string().optional(),
    safe: z.string().optional(),
    cx: z.string().optional(),
  }))).optional(),
  context: z.record(z.any()).optional(),
  searchInformation: z.object({
    searchTime: z.number(),
    formattedSearchTime: z.string(),
    totalResults: z.string(),
    formattedTotalResults: z.string(),
  }).optional(),
  items: z.array(GoogleSearchItemSchema).optional(),
});

export const ProcessedSearchResultSchema = z.object({
  url: z.string().url(),
  title: z.string(),
  snippet: z.string(),
  domain: z.string(),
  relevanceScore: z.number().min(0).max(1),
  platform: z.string().optional(),
  credibilityScore: z.number().min(0).max(1),
  extractedData: z.record(z.any()).optional(),
});

// TypeScript Interfaces
export type GoogleSearchItem = z.infer<typeof GoogleSearchItemSchema>;
export type GoogleSearchResponse = z.infer<typeof GoogleSearchResponseSchema>;
export type ProcessedSearchResult = z.infer<typeof ProcessedSearchResultSchema>;

// Search Configuration
export interface GoogleSearchConfig {
  apiKey: string;
  searchEngineId: string;
  maxResults: number;
  safeSearch: 'off' | 'medium' | 'high';
  language: string;
  country: string;
}



export class GoogleSearchAPIService {
  private config: GoogleSearchConfig;
  private resilience: APIResilienceManager;

  constructor(config: GoogleSearchConfig) {
    this.config = config;
    this.resilience = createGoogleSearchResilience();
  }

  /**
   * Search for a person using optimized queries
   */
  async searchPerson(personName: string, additionalContext?: string): Promise<ProcessedSearchResult[]> {
    const queries = this.generatePersonSearchQueries(personName, additionalContext);
    const allResults: ProcessedSearchResult[] = [];

    for (const query of queries) {
      try {
        const results = await this.resilience.executeWithResilience(
          () => this.performSearch(query),
          { errorClassifier: ErrorClassifier.isGoogleSearchRetryable }
        );
        const processed = await this.processSearchResults(results, personName);
        allResults.push(...processed);
      } catch (error) {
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
  private generatePersonSearchQueries(personName: string, additionalContext?: string): string[] {
    const baseQueries = [
      `"${personName}"`, // Exact name match
      `${personName} portfolio`, // Personal portfolios
      `${personName} website`, // Personal websites
      `${personName} profile`, // Profile pages
      `${personName} about`, // About pages
      `${personName} biography`, // Biographical information
      `${personName} resume`, // Resume/CV pages
      `${personName} developer`, // Developer profiles
      `${personName} engineer`, // Engineering profiles
      `${personName} student`, // Student profiles
      `${personName} LinkedIn`, // Professional network
      `${personName} GitHub`, // Developer profiles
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
  private async performSearch(query: string): Promise<GoogleSearchResponse> {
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
      const error = new Error(`Google Search API error: ${response.status} ${response.statusText}`) as any;
      error.status = response.status;
      throw error;
    }

    const data = await response.json();
    return GoogleSearchResponseSchema.parse(data);
  }



  /**
   * Process and filter search results
   */
  private async processSearchResults(
    searchResponse: GoogleSearchResponse, 
    personName: string
  ): Promise<ProcessedSearchResult[]> {
    if (!searchResponse.items) {
      return [];
    }

    const results: ProcessedSearchResult[] = [];

    for (const item of searchResponse.items) {
      try {
        const processed = await this.processSearchItem(item, personName);
        if (processed && this.isValidResult(processed)) {
          results.push(processed);
        }
      } catch (error) {
        console.warn('Failed to process search item:', error);
        // Continue processing other items
      }
    }

    return results;
  }

  /**
   * Process individual search result item
   */
  private async processSearchItem(item: GoogleSearchItem, personName: string): Promise<ProcessedSearchResult | null> {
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
  private calculateRelevanceScore(item: GoogleSearchItem, personName: string): number {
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
    
    const hasProfileKeywords = profileKeywords.some(keyword => 
      titleLower.includes(keyword) || snippetLower.includes(keyword)
    );
    const hasPortfolioKeywords = portfolioKeywords.some(keyword => 
      titleLower.includes(keyword) || snippetLower.includes(keyword)
    );
    const hasDeveloperKeywords = developerKeywords.some(keyword => 
      titleLower.includes(keyword) || snippetLower.includes(keyword)
    );
    
    if (hasProfileKeywords) score += 0.1;
    if (hasPortfolioKeywords) score += 0.15; // Higher bonus for portfolios
    if (hasDeveloperKeywords) score += 0.1;

    return Math.min(score, 1);
  }

  /**
   * Calculate credibility score based on domain and platform
   */
  private calculateCredibilityScore(domain: string, platform?: string): number {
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
  private extractDomain(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  }

  /**
   * Identify platform from domain
   */
  private identifyPlatform(domain: string): string | undefined {
    const platformMap: Record<string, string> = {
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
  private extractMetadata(item: GoogleSearchItem): Record<string, any> {
    const metadata: Record<string, any> = {};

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
  private isValidResult(result: ProcessedSearchResult): boolean {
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
  private deduplicateResults(results: ProcessedSearchResult[]): ProcessedSearchResult[] {
    const seen = new Set<string>();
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
  private rankResults(results: ProcessedSearchResult[], personName: string): ProcessedSearchResult[] {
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
  getStatus(): ReturnType<APIResilienceManager['getStatus']> {
    return this.resilience.getStatus();
  }
}

/**
 * Factory function to create Google Search API service
 */
export function createGoogleSearchService(): GoogleSearchAPIService {
  const config: GoogleSearchConfig = {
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