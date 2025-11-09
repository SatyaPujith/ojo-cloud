import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { GoogleSearchAPIService, createGoogleSearchService } from '../google-search-api';

// Mock the fetch function
global.fetch = jest.fn() as jest.MockedFunction<typeof fetch>;

describe('GoogleSearchAPIService', () => {
  let service: GoogleSearchAPIService;
  const mockConfig = {
    apiKey: 'test-api-key',
    searchEngineId: 'test-search-engine-id',
    maxResults: 10,
    safeSearch: 'medium' as const,
    language: 'en',
    country: 'us',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new GoogleSearchAPIService(mockConfig);
  });

  describe('searchPerson', () => {
    it('should generate appropriate search queries for a person', () => {
      const queries = (service as any).generatePersonSearchQueries('John Doe', 'software engineer');
      
      expect(queries).toContain('"John Doe" software engineer');
      expect(queries).toContain('"John Doe"');
      expect(queries).toContain('John Doe profile');
      expect(queries.length).toBeLessThanOrEqual(5);
    });

    it('should handle search API errors gracefully', async () => {
      const mockResponse = {
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      };
      
      (fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue(mockResponse as Response);

      const results = await service.searchPerson('John Doe');
      
      // Should return empty results instead of throwing
      expect(results).toEqual([]);
    });

    it('should process valid search results', async () => {
      const mockSearchResponse = {
        kind: 'customsearch#search',
        searchInformation: {
          searchTime: 0.123,
          formattedSearchTime: '0.12',
          totalResults: '1000',
          formattedTotalResults: '1,000',
        },
        items: [
          {
            title: 'John Doe - Software Engineer',
            link: 'https://linkedin.com/in/johndoe',
            snippet: 'John Doe is a software engineer with 5 years of experience...',
            displayLink: 'linkedin.com',
          },
        ],
      };

      const mockResponse = {
        ok: true,
        json: jest.fn().mockResolvedValue(mockSearchResponse),
      };

      (fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue(mockResponse as any);

      const results = await service.searchPerson('John Doe');
      
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe('John Doe - Software Engineer');
      expect(results[0].platform).toBe('LinkedIn');
      expect(results[0].relevanceScore).toBeGreaterThan(0);
    });
  });

  describe('calculateRelevanceScore', () => {
    it('should give higher scores for exact name matches', () => {
      const item = {
        title: 'John Doe Profile',
        snippet: 'John Doe is a professional...',
        link: 'https://example.com/john-doe',
      };

      const score = (service as any).calculateRelevanceScore(item, 'John Doe');
      expect(score).toBeGreaterThan(0.5);
    });

    it('should give bonus for profile-related keywords', () => {
      const profileItem = {
        title: 'John Doe LinkedIn Profile',
        snippet: 'Professional profile of John Doe...',
        link: 'https://linkedin.com/in/johndoe',
      };

      const regularItem = {
        title: 'John Doe mentioned in article',
        snippet: 'John Doe was mentioned in this news article...',
        link: 'https://news.com/article',
      };

      const profileScore = (service as any).calculateRelevanceScore(profileItem, 'John Doe');
      const regularScore = (service as any).calculateRelevanceScore(regularItem, 'John Doe');
      
      expect(profileScore).toBeGreaterThan(regularScore);
    });
  });

  describe('calculateCredibilityScore', () => {
    it('should assign high credibility to professional platforms', () => {
      const linkedinScore = (service as any).calculateCredibilityScore('linkedin.com', 'LinkedIn');
      const githubScore = (service as any).calculateCredibilityScore('github.com', 'GitHub');
      
      expect(linkedinScore).toBe(0.9);
      expect(githubScore).toBe(0.9);
    });

    it('should assign medium credibility to social platforms', () => {
      const twitterScore = (service as any).calculateCredibilityScore('twitter.com', 'Twitter');
      expect(twitterScore).toBe(0.7);
    });

    it('should assign high credibility to academic domains', () => {
      const eduScore = (service as any).calculateCredibilityScore('university.edu');
      expect(eduScore).toBe(0.8);
    });
  });

  describe('identifyPlatform', () => {
    it('should correctly identify known platforms', () => {
      expect((service as any).identifyPlatform('linkedin.com')).toBe('LinkedIn');
      expect((service as any).identifyPlatform('github.com')).toBe('GitHub');
      expect((service as any).identifyPlatform('twitter.com')).toBe('Twitter');
      expect((service as any).identifyPlatform('scholar.google.com')).toBe('Google Scholar');
    });

    it('should return undefined for unknown platforms', () => {
      expect((service as any).identifyPlatform('unknown-site.com')).toBeUndefined();
    });
  });

  describe('deduplicateResults', () => {
    it('should remove duplicate URLs', () => {
      const results = [
        { url: 'https://example.com/1', title: 'Title 1', snippet: 'Snippet 1', domain: 'example.com', relevanceScore: 0.8, credibilityScore: 0.7 },
        { url: 'https://example.com/1', title: 'Title 1 Duplicate', snippet: 'Snippet 1', domain: 'example.com', relevanceScore: 0.9, credibilityScore: 0.7 },
        { url: 'https://example.com/2', title: 'Title 2', snippet: 'Snippet 2', domain: 'example.com', relevanceScore: 0.6, credibilityScore: 0.7 },
      ];

      const deduplicated = (service as any).deduplicateResults(results);
      
      expect(deduplicated).toHaveLength(2);
      expect(deduplicated.map((r: any) => r.url)).toEqual(['https://example.com/1', 'https://example.com/2']);
    });
  });

  describe('rankResults', () => {
    it('should sort results by combined relevance and credibility score', () => {
      const results = [
        { url: 'https://example.com/1', title: 'Title 1', snippet: 'Snippet 1', domain: 'example.com', relevanceScore: 0.6, credibilityScore: 0.5 },
        { url: 'https://example.com/2', title: 'Title 2', snippet: 'Snippet 2', domain: 'example.com', relevanceScore: 0.8, credibilityScore: 0.9 },
        { url: 'https://example.com/3', title: 'Title 3', snippet: 'Snippet 3', domain: 'example.com', relevanceScore: 0.7, credibilityScore: 0.6 },
      ];

      const ranked = (service as any).rankResults(results, 'John Doe');
      
      // Second result should be first (0.8 * 0.7 + 0.9 * 0.3 = 0.83)
      expect(ranked[0].url).toBe('https://example.com/2');
    });
  });

  describe('getStatus', () => {
    it('should return resilience manager status', () => {
      const status = service.getStatus();
      
      expect(status).toHaveProperty('rateLimit');
      expect(status).toHaveProperty('circuitBreaker');
      expect(status).toHaveProperty('isHealthy');
    });
  });
});

describe('createGoogleSearchService', () => {
  it('should throw error when API key is missing', () => {
    const originalApiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const originalEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
    
    delete process.env.GOOGLE_SEARCH_API_KEY;
    delete process.env.GOOGLE_SEARCH_ENGINE_ID;

    expect(() => createGoogleSearchService()).toThrow('Google Search API configuration is missing');

    // Restore environment variables
    if (originalApiKey) process.env.GOOGLE_SEARCH_API_KEY = originalApiKey;
    if (originalEngineId) process.env.GOOGLE_SEARCH_ENGINE_ID = originalEngineId;
  });

  it('should create service with valid configuration', () => {
    process.env.GOOGLE_SEARCH_API_KEY = 'test-key';
    process.env.GOOGLE_SEARCH_ENGINE_ID = 'test-engine-id';

    const service = createGoogleSearchService();
    expect(service).toBeInstanceOf(GoogleSearchAPIService);

    // Clean up
    delete process.env.GOOGLE_SEARCH_API_KEY;
    delete process.env.GOOGLE_SEARCH_ENGINE_ID;
  });
});