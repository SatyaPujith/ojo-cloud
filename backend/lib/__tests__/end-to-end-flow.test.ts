import { PersonSearchController } from '../person-search-controller';
import { DataAggregationOrchestrator } from '../data-aggregation-orchestrator';
import { SessionManager } from '../session-manager';
import { APIRateLimiters } from '../rate-limiter';
import { RequestValidator } from '../input-validator';

/**
 * End-to-end integration tests for complete user flows
 * Tests the entire journey from search input to final results
 */
describe('End-to-End User Flow Tests', () => {
  let searchController: PersonSearchController;
  let orchestrator: DataAggregationOrchestrator;
  let sessionManager: SessionManager;

  beforeEach(() => {
    searchController = new PersonSearchController();
    orchestrator = new DataAggregationOrchestrator();
    sessionManager = new SessionManager();
  });

  afterEach(async () => {
    // Clean up any sessions created during tests
    await sessionManager.cleanupExpiredSessions();
  });

  describe('Complete Search-to-Results Flow', () => {
    it('should complete full disambiguation flow with multiple person matches', async () => {
      // Step 1: Initial search with ambiguous name
      const searchQuery = 'John Smith';
      const searchResult = await searchController.searchPerson(searchQuery);

      expect(searchResult.success).toBe(true);
      expect(searchResult.requiresDisambiguation).toBe(true);
      expect(searchResult.candidates).toBeDefined();
      expect(searchResult.candidates!.length).toBeGreaterThan(1);
      expect(searchResult.sessionId).toBeDefined();

      // Step 2: User selects first candidate
      const selectedCandidate = searchResult.candidates![0];
      expect(selectedCandidate.id).toBeDefined();
      expect(selectedCandidate.name).toBeDefined();
      expect(selectedCandidate.confidence).toBeGreaterThan(0);

      // Step 3: Create data fetch session
      const session = await sessionManager.createDataFetchSession(
        selectedCandidate.id,
        selectedCandidate.name,
        searchResult.knownSources || []
      );

      expect(session.sessionId).toBeDefined();
      expect(session.status).toBe('pending');
      expect(session.personId).toBe(selectedCandidate.id);

      // Step 4: Comprehensive data aggregation
      const aggregatedData = await orchestrator.aggregatePersonData(
        selectedCandidate.name,
        searchResult.knownSources || [],
        true // Skip AI to avoid rate limits in tests
      );

      expect(aggregatedData).toBeDefined();
      expect(aggregatedData.sources).toBeDefined();
      expect(aggregatedData.sources.length).toBeGreaterThan(0);

      // Step 5: Complete session with results
      await sessionManager.completeDataFetchSession(session.sessionId, aggregatedData);

      // Step 6: Verify final session state
      const finalSession = await sessionManager.getDataFetchSession(session.sessionId);
      expect(finalSession?.status).toBe('completed');
      expect(finalSession?.results).toBeDefined();
      expect(finalSession?.progress.percentage).toBe(100);
    }, 30000); // 30 second timeout for comprehensive test

    it('should handle single person match without disambiguation', async () => {
      // Use a more specific search that should return fewer results
      const searchQuery = 'Elon Musk Tesla';
      const searchResult = await searchController.searchPerson(searchQuery);

      expect(searchResult.success).toBe(true);
      
      if (searchResult.requiresDisambiguation) {
        // If disambiguation is required, select first candidate
        const selectedCandidate = searchResult.candidates![0];
        
        const session = await sessionManager.createDataFetchSession(
          selectedCandidate.id,
          selectedCandidate.name,
          searchResult.knownSources || []
        );

        const aggregatedData = await orchestrator.aggregatePersonData(
          selectedCandidate.name,
          searchResult.knownSources || [],
          true // Skip AI
        );

        await sessionManager.completeDataFetchSession(session.sessionId, aggregatedData);
        
        const finalSession = await sessionManager.getDataFetchSession(session.sessionId);
        expect(finalSession?.status).toBe('completed');
      } else {
        // Direct result without disambiguation
        expect(searchResult.data).toBeDefined();
      }
    }, 25000);

    it('should handle error scenarios and recovery mechanisms', async () => {
      // Test with invalid search query
      const invalidQuery = '';
      
      try {
        await searchController.searchPerson(invalidQuery);
        fail('Should have thrown an error for empty query');
      } catch (error) {
        expect(error).toBeDefined();
      }

      // Test with session that doesn't exist
      const nonExistentSession = await sessionManager.getDataFetchSession('invalid_session_id');
      expect(nonExistentSession).toBeNull();

      // Test data aggregation with empty sources
      const emptyAggregation = await orchestrator.aggregatePersonData(
        'Test Person',
        [],
        true // Skip AI
      );
      
      expect(emptyAggregation).toBeDefined();
      expect(emptyAggregation.sources).toBeDefined();
    }, 15000);
  });

  describe('Data Aggregation with Various Source Combinations', () => {
    it('should aggregate data from Wikipedia and Google sources', async () => {
      const personName = 'Albert Einstein';
      const knownSources = [
        {
          name: 'Albert Einstein',
          descriptor: 'Theoretical physicist',
          source_url: 'https://en.wikipedia.org/wiki/Albert_Einstein',
          snippet: 'German-born theoretical physicist',
          similarity_score: 1.0,
          source_type: 'wikipedia',
          verified: true,
          confidence: 0.95
        }
      ];

      const aggregatedData = await orchestrator.aggregatePersonData(
        personName,
        knownSources,
        true // Skip AI
      );

      expect(aggregatedData.sources.length).toBeGreaterThan(0);
      
      // Check for Wikipedia source
      const wikipediaSource = aggregatedData.sources.find(s => s.platform === 'wikipedia');
      expect(wikipediaSource).toBeDefined();
      
      if (wikipediaSource) {
        expect(wikipediaSource.credibility.score).toBeGreaterThan(0.8);
        expect(wikipediaSource.credibility.verificationStatus).toBe('verified');
      }
    }, 20000);

    it('should handle conflicting data from multiple sources', async () => {
      const personName = 'Test Person';
      const conflictingSources = [
        {
          name: 'Test Person',
          descriptor: 'Software Engineer',
          source_url: 'https://linkedin.com/in/testperson',
          snippet: 'Software Engineer at Company A',
          similarity_score: 0.9,
          source_type: 'linkedin',
          verified: true,
          confidence: 0.8
        },
        {
          name: 'Test Person',
          descriptor: 'Data Scientist',
          source_url: 'https://github.com/testperson',
          snippet: 'Data Scientist and ML Engineer',
          similarity_score: 0.85,
          source_type: 'github',
          verified: true,
          confidence: 0.75
        }
      ];

      const aggregatedData = await orchestrator.aggregatePersonData(
        personName,
        conflictingSources,
        true // Skip AI
      );

      expect(aggregatedData.sources.length).toBe(2);
      
      // Should have attribution for both sources
      const linkedInSource = aggregatedData.sources.find(s => s.platform === 'linkedin');
      const githubSource = aggregatedData.sources.find(s => s.platform === 'github');
      
      expect(linkedInSource).toBeDefined();
      expect(githubSource).toBeDefined();
    }, 15000);
  });

  describe('Error Handling and Fallback Mechanisms', () => {
    it('should gracefully handle API failures and provide fallback responses', async () => {
      // Test with a query that might cause API issues
      const problematicQuery = 'Very Rare Name That Probably Does Not Exist';
      
      const searchResult = await searchController.searchPerson(problematicQuery);
      
      // Should still return a valid response structure even if no results found
      expect(searchResult.success).toBeDefined();
      expect(searchResult.requiresDisambiguation).toBeDefined();
      
      if (!searchResult.success) {
        expect(searchResult.error).toBeDefined();
        expect(searchResult.error!.retryable).toBeDefined();
      }
    }, 10000);

    it('should handle session cleanup and expiration', async () => {
      // Create a session
      const session = await sessionManager.createDataFetchSession(
        'test_person_id',
        'Test Person',
        []
      );

      expect(session.sessionId).toBeDefined();

      // Verify session exists
      const retrievedSession = await sessionManager.getDataFetchSession(session.sessionId);
      expect(retrievedSession).toBeDefined();

      // Test session statistics
      const stats = await sessionManager.getSessionStatistics();
      expect(stats.totalSessions).toBeGreaterThanOrEqual(1);
      expect(stats.activeSessions).toBeGreaterThanOrEqual(1);
    }, 5000);
  });

  describe('Security and Rate Limiting', () => {
    it('should validate input parameters correctly', async () => {
      // Test search query validation
      const validQuery = { query: 'John Doe', options: {} };
      const validationResult = RequestValidator.validateSearchRequest(validQuery);
      
      expect(validationResult.success).toBe(true);
      expect(validationResult.data).toBeDefined();

      // Test invalid query
      const invalidQuery = { query: '', options: {} };
      const invalidResult = RequestValidator.validateSearchRequest(invalidQuery);
      
      expect(invalidResult.success).toBe(false);
      expect(invalidResult.errors).toBeDefined();
      expect(invalidResult.errors!.length).toBeGreaterThan(0);
    });

    it('should handle rate limiting correctly', async () => {
      const testIdentifier = 'test-user-123';
      
      // First request should be allowed
      const firstRequest = await APIRateLimiters.search.checkLimit(testIdentifier);
      expect(firstRequest.allowed).toBe(true);
      expect(firstRequest.remaining).toBeLessThan(APIRateLimiters.search['config'].maxRequests);

      // Get current status
      const status = await APIRateLimiters.search.getStatus(testIdentifier);
      expect(status).toBeDefined();
      expect(status!.totalHits).toBeGreaterThan(0);

      // Reset rate limit
      await APIRateLimiters.search.reset(testIdentifier);
      
      // After reset, should be back to full limit
      const afterReset = await APIRateLimiters.search.checkLimit(testIdentifier);
      expect(afterReset.totalHits).toBe(1);
    });

    it('should validate session IDs correctly', async () => {
      const validSessionId = 'session_1234567890_abcdef123';
      const invalidSessionId = 'invalid-session-format';

      expect(RequestValidator.validateSessionId(validSessionId)).toBe(true);
      expect(RequestValidator.validateSessionId(invalidSessionId)).toBe(false);
    });
  });

  describe('Performance and Timing', () => {
    it('should complete search operations within reasonable time limits', async () => {
      const startTime = Date.now();
      
      const searchResult = await searchController.searchPerson('Test Query');
      
      const searchDuration = Date.now() - startTime;
      
      // Search should complete within 10 seconds
      expect(searchDuration).toBeLessThan(10000);
      expect(searchResult).toBeDefined();
    }, 12000);

    it('should handle concurrent search requests efficiently', async () => {
      const queries = ['Person A', 'Person B', 'Person C'];
      const startTime = Date.now();
      
      const searchPromises = queries.map(query => 
        searchController.searchPerson(query)
      );
      
      const results = await Promise.all(searchPromises);
      
      const totalDuration = Date.now() - startTime;
      
      // All searches should complete and not take too long
      expect(results.length).toBe(3);
      results.forEach(result => {
        expect(result).toBeDefined();
        expect(result.success).toBeDefined();
      });
      
      // Should be faster than sequential execution
      expect(totalDuration).toBeLessThan(15000);
    }, 20000);
  });
});