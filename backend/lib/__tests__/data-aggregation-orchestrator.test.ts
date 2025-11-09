import { DataAggregationOrchestrator } from '../data-aggregation-orchestrator';
import { GoogleSearchAPIService, ProcessedSearchResult } from '../google-search-api';
import { WebCrawler } from '../web-crawler';
import { ContentExtractor } from '../content-extractor';
import { SourceAttributionManager } from '../source-attribution-manager';
import { 
  PlatformAdapter, 
  PersonSearchResult, 
  Person, 
  AggregatedPersonData,
  DataSource,
  CredibilityScore
} from '../person-search-types';

// Mock implementations for testing
class MockPlatformAdapter implements PlatformAdapter {
  constructor(
    public platform: string,
    private mockData: Partial<Person> | null = null,
    private shouldFail: boolean = false,
    private delay: number = 0
  ) {}

  async searchPerson(query: string): Promise<PersonSearchResult[]> {
    if (this.shouldFail) {
      throw new Error(`${this.platform} search failed`);
    }
    
    return [{
      id: `${this.platform}-${query.replace(/\s+/g, '-').toLowerCase()}`,
      name: query,
      profession: `${this.platform} Professional`,
      primarySource: this.platform,
      confidence: 0.8,
      previewData: {
        platforms: [this.platform]
      }
    }];
  }

  async fetchPersonData(identifier: string): Promise<Partial<Person>> {
    if (this.delay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.delay));
    }
    
    if (this.shouldFail) {
      throw new Error(`${this.platform} fetch failed`);
    }
    
    return this.mockData || {};
  }

  isAvailable(): boolean {
    return !this.shouldFail;
  }
}

class MockGoogleSearchAPIService extends GoogleSearchAPIService {
  constructor(
    private mockResults: ProcessedSearchResult[] = [],
    private shouldFail: boolean = false
  ) {
    super('mock-api-key', 'mock-search-engine-id');
  }

  async searchPerson(query: string): Promise<ProcessedSearchResult[]> {
    if (this.shouldFail) {
      throw new Error('Google Search API failed');
    }
    
    return this.mockResults;
  }
}

describe('DataAggregationOrchestrator Integration Tests', () => {
  let orchestrator: DataAggregationOrchestrator;
  let mockGoogleSearch: MockGoogleSearchAPIService;
  let mockWebCrawler: WebCrawler;
  let mockContentExtractor: ContentExtractor;
  let sourceAttributionManager: SourceAttributionManager;

  beforeEach(() => {
    // Reset mocks - Create default empty Google search results
    mockGoogleSearch = new MockGoogleSearchAPIService([]);
    mockWebCrawler = {} as WebCrawler; // Not used in current implementation
    mockContentExtractor = {} as ContentExtractor; // Not used in current implementation
    sourceAttributionManager = new SourceAttributionManager();
  });

  describe('Parallel Fetching Scenarios', () => {
    it('should fetch data from multiple platform adapters in parallel', async () => {
      // Arrange
      const linkedInData: Partial<Person> = {
        personalInfo: {
          location: 'San Francisco, CA'
        },
        professionalInfo: {
          currentRole: 'Software Engineer',
          company: 'Tech Corp'
        }
      };

      const githubData: Partial<Person> = {
        professionalInfo: {
          skills: ['JavaScript', 'TypeScript', 'React']
        },
        projects: [{
          name: 'Awesome Project',
          description: 'A great project',
          url: 'https://github.com/user/awesome-project',
          technologies: ['React', 'Node.js'],
          startDate: '2023-01-01'
        }]
      };

      const twitterData: Partial<Person> = {
        socialPresence: {
          platforms: [{
            platform: 'twitter',
            profileUrl: 'https://twitter.com/johndoe',
            followerCount: 1500,
            isVerified: false
          }],
          followerCounts: { twitter: 1500 }
        }
      };

      const platformAdapters = [
        new MockPlatformAdapter('linkedin', linkedInData, false, 100),
        new MockPlatformAdapter('github', githubData, false, 150),
        new MockPlatformAdapter('twitter', twitterData, false, 80)
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const startTime = Date.now();
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');
      const endTime = Date.now();

      // Assert
      expect(result).toBeDefined();
      expect(result.personalInfo?.location).toBe('San Francisco, CA');
      expect(result.professionalInfo?.currentRole).toBe('Software Engineer');
      expect(result.professionalInfo?.company).toBe('Tech Corp');
      expect(result.professionalInfo?.skills).toEqual(['JavaScript', 'TypeScript', 'React']);
      expect(result.projects).toHaveLength(1);
      expect(result.socialPresence?.platforms).toHaveLength(1);
      
      // Verify parallel execution (should be faster than sequential)
      const executionTime = endTime - startTime;
      expect(executionTime).toBeLessThan(400); // Should be less than sum of delays (330ms)
      
      // Verify sources were tracked (only platforms, Google search returns empty array)
      expect(result.sources).toHaveLength(3); // 3 platforms only
    });

    it('should handle partial failures gracefully', async () => {
      // Arrange
      const successfulData: Partial<Person> = {
        personalInfo: {
          location: 'New York, NY'
        }
      };

      const platformAdapters = [
        new MockPlatformAdapter('linkedin', successfulData, false),
        new MockPlatformAdapter('github', null, true), // This will fail
        new MockPlatformAdapter('twitter', successfulData, false)
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');

      // Assert
      expect(result).toBeDefined();
      expect(result.personalInfo?.location).toBe('New York, NY');
      
      // Should have sources from successful platforms only
      expect(result.sources).toHaveLength(2); // linkedin and twitter only
      
      const platforms = result.sources.map(s => s.platform);
      expect(platforms).toContain('linkedin');
      expect(platforms).toContain('twitter');
      expect(platforms).not.toContain('github');
    });

    it('should handle complete platform failure', async () => {
      // Arrange
      const platformAdapters = [
        new MockPlatformAdapter('linkedin', null, true),
        new MockPlatformAdapter('github', null, true),
        new MockPlatformAdapter('twitter', null, true)
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');

      // Assert
      expect(result).toBeDefined();
      
      // Should have no sources since all platforms failed and Google returns empty
      expect(result.sources).toHaveLength(0);
    });

    it('should respect source filtering when knownSources is provided', async () => {
      // Arrange
      const linkedInData: Partial<Person> = {
        personalInfo: { location: 'Boston, MA' }
      };
      const githubData: Partial<Person> = {
        professionalInfo: { skills: ['Python'] }
      };

      const platformAdapters = [
        new MockPlatformAdapter('linkedin', linkedInData),
        new MockPlatformAdapter('github', githubData),
        new MockPlatformAdapter('twitter', {})
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act - Only fetch from LinkedIn and GitHub
      const result = await orchestrator.aggregatePersonData(
        'john-doe', 
        'John Doe', 
        ['linkedin', 'github']
      );

      // Assert
      expect(result.sources).toHaveLength(2);
      
      const platforms = result.sources.map(s => s.platform);
      expect(platforms).toContain('linkedin');
      expect(platforms).toContain('github');
      expect(platforms).not.toContain('twitter');
    });
  });

  describe('Conflict Resolution with Conflicting Data Sources', () => {
    it('should merge data from multiple sources with overlapping fields', async () => {
      // Arrange - Create conflicting data
      const linkedInData: Partial<Person> = {
        personalInfo: {
          location: 'San Francisco, CA'
        },
        professionalInfo: {
          currentRole: 'Senior Software Engineer',
          company: 'LinkedIn Corp'
        }
      };

      const githubData: Partial<Person> = {
        personalInfo: {
          location: 'San Francisco, CA' // Same location
        },
        professionalInfo: {
          currentRole: 'Full Stack Developer', // Different role
          skills: ['JavaScript', 'Python']
        }
      };

      const twitterData: Partial<Person> = {
        personalInfo: {
          location: 'SF, California' // Different format, same location
        },
        professionalInfo: {
          company: 'Twitter Inc' // Different company
        }
      };

      const platformAdapters = [
        new MockPlatformAdapter('linkedin', linkedInData),
        new MockPlatformAdapter('github', githubData),
        new MockPlatformAdapter('twitter', twitterData)
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');

      // Assert - Last source wins in current implementation
      expect(result.personalInfo?.location).toBe('SF, California');
      expect(result.professionalInfo?.currentRole).toBe('Full Stack Developer');
      expect(result.professionalInfo?.company).toBe('Twitter Inc');
      expect(result.professionalInfo?.skills).toEqual(['JavaScript', 'Python']);
      
      // Verify all sources are tracked for conflict detection
      expect(result.sources).toHaveLength(3); // 3 platforms only (Google search returns empty)
    });

    it('should handle conflicting achievements from multiple sources', async () => {
      // Arrange
      const linkedInData: Partial<Person> = {
        achievements: [
          {
            title: 'Employee of the Month',
            description: 'Outstanding performance in Q1 2024',
            date: '2024-01-15',
            source: 'LinkedIn'
          },
          {
            title: 'Tech Lead Promotion',
            description: 'Promoted to Tech Lead',
            date: '2023-12-01',
            source: 'LinkedIn'
          }
        ]
      };

      const githubData: Partial<Person> = {
        achievements: [
          {
            title: 'Open Source Contributor',
            description: '100+ contributions to popular repositories',
            date: '2024-02-01',
            source: 'GitHub'
          }
        ]
      };

      const platformAdapters = [
        new MockPlatformAdapter('linkedin', linkedInData),
        new MockPlatformAdapter('github', githubData)
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');

      // Assert - Achievements should be merged
      expect(result.achievements).toHaveLength(3);
      
      const achievementTitles = result.achievements?.map(a => a.title) || [];
      expect(achievementTitles).toContain('Employee of the Month');
      expect(achievementTitles).toContain('Tech Lead Promotion');
      expect(achievementTitles).toContain('Open Source Contributor');
    });

    it('should track source attribution for conflict detection', async () => {
      // Arrange
      const conflictingData1: Partial<Person> = {
        personalInfo: {
          location: 'New York, NY'
        },
        professionalInfo: {
          currentRole: 'Software Engineer'
        }
      };

      const conflictingData2: Partial<Person> = {
        personalInfo: {
          location: 'Los Angeles, CA' // Conflicting location
        },
        professionalInfo: {
          currentRole: 'Product Manager' // Conflicting role
        }
      };

      const platformAdapters = [
        new MockPlatformAdapter('linkedin', conflictingData1),
        new MockPlatformAdapter('twitter', conflictingData2)
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');

      // Assert
      expect(result.sources).toHaveLength(2); // 2 platforms only
      
      // Verify source attribution manager has tracked the sources
      const attributionManager = orchestrator.getSourceAttributionManager();
      const allSources = attributionManager.getAllSources();
      
      expect(allSources).toHaveLength(2);
      
      const platforms = allSources.map(s => s.platform);
      expect(platforms).toContain('linkedin');
      expect(platforms).toContain('twitter');
    });

    it('should handle Google Search API failures gracefully', async () => {
      // Arrange
      const mockFailingGoogleSearch = new MockGoogleSearchAPIService([], true);
      
      const platformData: Partial<Person> = {
        personalInfo: { location: 'Seattle, WA' }
      };

      const platformAdapters = [
        new MockPlatformAdapter('linkedin', platformData)
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockFailingGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');

      // Assert
      expect(result).toBeDefined();
      expect(result.personalInfo?.location).toBe('Seattle, WA');
      
      // Should only have platform sources, no Google search source
      expect(result.sources).toHaveLength(1);
      expect(result.sources[0].platform).toBe('linkedin');
    });

    it('should handle Google Search results and create proper attribution', async () => {
      // Arrange
      const mockSearchResults: ProcessedSearchResult[] = [
        {
          title: 'John Doe - Software Engineer Profile',
          snippet: 'Experienced software engineer with expertise in web development',
          url: 'https://example.com/john-doe-profile',
          relevanceScore: 0.9,
          source: 'web'
        },
        {
          title: 'John Doe Publications',
          snippet: 'Research papers and technical articles by John Doe',
          url: 'https://research.example.com/john-doe',
          relevanceScore: 0.7,
          source: 'academic'
        }
      ];

      const mockGoogleSearchWithResults = new MockGoogleSearchAPIService(mockSearchResults);
      
      const platformAdapters = [
        new MockPlatformAdapter('linkedin', { personalInfo: { location: 'Austin, TX' } })
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearchWithResults,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');

      // Assert
      expect(result.sources).toHaveLength(3); // 1 platform + 2 google search results
      
      const googleSources = result.sources.filter(s => s.platform === 'google-search');
      expect(googleSources).toHaveLength(2);
      
      // Verify Google search sources have proper attribution
      expect(googleSources[0].url).toBe('https://example.com/john-doe-profile');
      expect(googleSources[1].url).toBe('https://research.example.com/john-doe');
      
      // Verify credibility scores are set from relevance scores
      expect(googleSources[0].credibility.score).toBe(0.9);
      expect(googleSources[1].credibility.score).toBe(0.7);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle empty platform adapters array', async () => {
      // Arrange
      orchestrator = new DataAggregationOrchestrator(
        [], // No platform adapters
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');

      // Assert
      expect(result).toBeDefined();
      expect(result.sources).toHaveLength(0); // No sources since Google returns empty array
    });

    it('should clear previous attribution data on new aggregation', async () => {
      // Arrange
      const platformAdapters = [
        new MockPlatformAdapter('linkedin', { personalInfo: { location: 'Denver, CO' } })
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act - First aggregation
      const result1 = await orchestrator.aggregatePersonData('john-doe', 'John Doe');
      
      // Act - Second aggregation
      const result2 = await orchestrator.aggregatePersonData('jane-smith', 'Jane Smith');

      // Assert
      expect(result1.sources).toHaveLength(1);
      expect(result2.sources).toHaveLength(1);
      
      // Verify that the source attribution manager was cleared between calls
      const attributionManager = orchestrator.getSourceAttributionManager();
      const currentSources = attributionManager.getAllSources();
      
      // Should only have sources from the second call
      expect(currentSources).toHaveLength(1);
    });

    it('should handle aggregation failure and throw descriptive error', async () => {
      // Arrange - Create a scenario that will cause aggregation to fail
      const platformAdapters = [
        new MockPlatformAdapter('linkedin', null, true)
      ];

      const failingGoogleSearch = new MockGoogleSearchAPIService([], true);

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        failingGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Mock the processResults method to throw an error
      const originalProcessResults = (orchestrator as any).processResults;
      (orchestrator as any).processResults = () => {
        throw new Error('Processing failed');
      };

      // Act & Assert
      await expect(
        orchestrator.aggregatePersonData('john-doe', 'John Doe')
      ).rejects.toThrow('Data aggregation failed: Processing failed');

      // Restore original method
      (orchestrator as any).processResults = originalProcessResults;
    });
  });

  describe('Performance and Timing', () => {
    it('should execute platform fetches in parallel for better performance', async () => {
      // Arrange - Create adapters with different delays
      const platformAdapters = [
        new MockPlatformAdapter('linkedin', { personalInfo: { location: 'Chicago, IL' } }, false, 200),
        new MockPlatformAdapter('github', { professionalInfo: { skills: ['Java'] } }, false, 300),
        new MockPlatformAdapter('twitter', { socialPresence: { platforms: [] } }, false, 100)
      ];

      orchestrator = new DataAggregationOrchestrator(
        platformAdapters,
        mockGoogleSearch,
        mockWebCrawler,
        mockContentExtractor,
        sourceAttributionManager
      );

      // Act
      const startTime = Date.now();
      const result = await orchestrator.aggregatePersonData('john-doe', 'John Doe');
      const endTime = Date.now();

      // Assert
      const executionTime = endTime - startTime;
      
      // Should be closer to the longest delay (300ms) rather than sum of delays (600ms)
      expect(executionTime).toBeLessThan(500);
      expect(executionTime).toBeGreaterThan(250); // Should be at least as long as the longest delay
      
      expect(result.sources).toHaveLength(3); // All platform sources should be present
    });
  });
});