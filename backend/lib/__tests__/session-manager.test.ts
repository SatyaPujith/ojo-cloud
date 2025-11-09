/**
 * Tests for SessionManager
 */

import { SessionManager, SessionStatus, FetchStatus } from '../session-manager';
import { CacheManager } from '../cache-manager';
import type { PersonSearchResult } from '../person-search-types';

describe('SessionManager', () => {
  let sessionManager: SessionManager;
  let cacheManager: CacheManager;

  beforeEach(() => {
    cacheManager = new CacheManager({ maxSize: 100, enableStats: true });
    sessionManager = new SessionManager(cacheManager, {
      defaultSessionTTL: 60000, // 1 minute for testing
      defaultFetchTTL: 120000, // 2 minutes for testing
      cleanupInterval: 10000, // 10 seconds for testing
      maxSessions: 50
    });
  });

  afterEach(() => {
    sessionManager.destroy();
    cacheManager.destroy();
  });

  describe('Search Session Management', () => {
    test('should create search session', async () => {
      const session = await sessionManager.createSearchSession('John Doe', { test: true });
      
      expect(session.sessionId).toBeDefined();
      expect(session.query).toBe('john doe'); // normalized
      expect(session.status).toBe(SessionStatus.ACTIVE);
      expect(session.metadata).toEqual({ test: true });
    });

    test('should retrieve search session', async () => {
      const created = await sessionManager.createSearchSession('Jane Smith');
      const retrieved = await sessionManager.getSearchSession(created.sessionId);
      
      expect(retrieved).toEqual(created);
    });

    test('should update search session', async () => {
      const session = await sessionManager.createSearchSession('John Doe');
      const updated = await sessionManager.updateSearchSession(session.sessionId, {
        status: SessionStatus.COMPLETED
      });
      
      expect(updated?.status).toBe(SessionStatus.COMPLETED);
      expect(updated?.lastActivity).toBeGreaterThan(session.lastActivity);
    });

    test('should set disambiguation results', async () => {
      const session = await sessionManager.createSearchSession('John Smith');
      const results: PersonSearchResult[] = [
        {
          id: 'person1',
          name: 'John Smith',
          profession: 'Developer',
          primarySource: 'linkedin',
          confidence: 0.9,
          previewData: {
            profileImage: 'image.jpg',
            location: 'New York',
            company: 'Tech Corp',
            title: 'Software Engineer',
            platforms: ['linkedin', 'github']
          }
        }
      ];
      
      const success = await sessionManager.setDisambiguationResults(session.sessionId, results);
      expect(success).toBe(true);
      
      const updated = await sessionManager.getSearchSession(session.sessionId);
      expect(updated?.disambiguationResults).toEqual(results);
    });

    test('should select person from disambiguation results', async () => {
      const session = await sessionManager.createSearchSession('John Smith');
      const results: PersonSearchResult[] = [
        {
          id: 'person1',
          name: 'John Smith',
          profession: 'Developer',
          primarySource: 'linkedin',
          confidence: 0.9,
          previewData: {
            profileImage: 'image.jpg',
            location: 'New York',
            company: 'Tech Corp',
            title: 'Software Engineer',
            platforms: ['linkedin', 'github']
          }
        }
      ];
      
      await sessionManager.setDisambiguationResults(session.sessionId, results);
      const success = await sessionManager.selectPerson(session.sessionId, 'person1');
      
      expect(success).toBe(true);
      
      const updated = await sessionManager.getSearchSession(session.sessionId);
      expect(updated?.selectedPersonId).toBe('person1');
      expect(updated?.selectedPerson).toEqual(results[0]);
      expect(updated?.status).toBe(SessionStatus.COMPLETED);
    });

    test('should return null for expired session', async () => {
      const session = await sessionManager.createSearchSession('John Doe');
      
      // Manually expire the session
      await sessionManager.updateSearchSession(session.sessionId, {
        expiresAt: Date.now() - 1000
      });
      
      const retrieved = await sessionManager.getSearchSession(session.sessionId);
      expect(retrieved).toBeNull();
    });
  });

  describe('Data Fetch Session Management', () => {
    test('should create data fetch session', async () => {
      const session = await sessionManager.createDataFetchSession(
        'person123',
        'John Doe',
        ['linkedin', 'github', 'twitter']
      );
      
      expect(session.sessionId).toBeDefined();
      expect(session.personId).toBe('person123');
      expect(session.personName).toBe('John Doe');
      expect(session.sources).toEqual(['linkedin', 'github', 'twitter']);
      expect(session.progress.totalSources).toBe(3);
      expect(session.progress.completedSources).toBe(0);
      expect(session.progress.percentage).toBe(0);
      expect(session.status).toBe(FetchStatus.PENDING);
    });

    test('should update fetch progress', async () => {
      const session = await sessionManager.createDataFetchSession(
        'person123',
        'John Doe',
        ['linkedin', 'github', 'twitter']
      );
      
      const success = await sessionManager.updateFetchProgress(
        session.sessionId,
        1,
        'github',
        30000
      );
      
      expect(success).toBe(true);
      
      const updated = await sessionManager.getDataFetchSession(session.sessionId);
      expect(updated?.progress.completedSources).toBe(1);
      expect(updated?.progress.currentSource).toBe('github');
      expect(updated?.progress.percentage).toBe(33); // 1/3 * 100, rounded
      expect(updated?.progress.estimatedTimeRemaining).toBe(30000);
      expect(updated?.status).toBe(FetchStatus.IN_PROGRESS);
    });

    test('should add fetch errors', async () => {
      const session = await sessionManager.createDataFetchSession(
        'person123',
        'John Doe',
        ['linkedin', 'github']
      );
      
      const success = await sessionManager.addFetchError(session.sessionId, {
        source: 'linkedin',
        error: 'Rate limited',
        timestamp: Date.now(),
        retryable: true
      });
      
      expect(success).toBe(true);
      
      const updated = await sessionManager.getDataFetchSession(session.sessionId);
      expect(updated?.errors).toHaveLength(1);
      expect(updated?.errors[0].source).toBe('linkedin');
      expect(updated?.errors[0].retryable).toBe(true);
    });

    test('should update fetch results', async () => {
      const session = await sessionManager.createDataFetchSession(
        'person123',
        'John Doe',
        ['linkedin', 'github']
      );
      
      const sourceData = {
        personalInfo: { name: 'John Doe', location: 'New York' },
        sources: [{ platform: 'linkedin', url: 'linkedin.com/in/johndoe' }]
      };
      
      const success = await sessionManager.updateFetchResults(session.sessionId, sourceData);
      expect(success).toBe(true);
      
      const updated = await sessionManager.getDataFetchSession(session.sessionId);
      expect(updated?.results.personalInfo).toEqual(sourceData.personalInfo);
      expect(updated?.results.sources).toEqual(sourceData.sources);
    });

    test('should complete fetch session', async () => {
      const session = await sessionManager.createDataFetchSession(
        'person123',
        'John Doe',
        ['linkedin', 'github']
      );
      
      const finalResults = {
        personalInfo: { name: 'John Doe', location: 'New York' },
        professionalInfo: { company: 'Tech Corp', title: 'Engineer' },
        socialPresence: { platforms: [] },
        achievements: [],
        sources: []
      };
      
      const success = await sessionManager.completeFetchSession(session.sessionId, finalResults);
      expect(success).toBe(true);
      
      const updated = await sessionManager.getDataFetchSession(session.sessionId);
      expect(updated?.status).toBe(FetchStatus.COMPLETED);
      expect(updated?.progress.percentage).toBe(100);
      expect(updated?.results).toEqual(finalResults);
    });

    test('should cancel fetch session', async () => {
      const session = await sessionManager.createDataFetchSession(
        'person123',
        'John Doe',
        ['linkedin', 'github']
      );
      
      const success = await sessionManager.cancelFetchSession(session.sessionId);
      expect(success).toBe(true);
      
      const updated = await sessionManager.getDataFetchSession(session.sessionId);
      expect(updated?.status).toBe(FetchStatus.CANCELLED);
    });
  });

  describe('Session Cleanup', () => {
    test('should cleanup expired sessions', async () => {
      // Create sessions with short TTL
      const searchSession = await sessionManager.createSearchSession('John Doe');
      const fetchSession = await sessionManager.createDataFetchSession('person123', 'Jane Doe', ['linkedin']);
      
      // Manually expire sessions
      await sessionManager.updateSearchSession(searchSession.sessionId, {
        expiresAt: Date.now() - 1000
      });
      
      const { searchSessions, fetchSessions } = await sessionManager.cleanupExpiredSessions();
      
      expect(searchSessions).toBeGreaterThanOrEqual(1);
    });

    test('should get active sessions', async () => {
      await sessionManager.createSearchSession('John Doe');
      await sessionManager.createDataFetchSession('person123', 'Jane Doe', ['linkedin']);
      
      const { searchSessions, fetchSessions } = await sessionManager.getActiveSessions();
      
      expect(searchSessions.length).toBeGreaterThanOrEqual(1);
      expect(fetchSessions.length).toBeGreaterThanOrEqual(1);
    });

    test('should get session statistics', async () => {
      await sessionManager.createSearchSession('John Doe');
      await sessionManager.createDataFetchSession('person123', 'Jane Doe', ['linkedin']);
      
      const stats = await sessionManager.getSessionStats();
      
      expect(stats.totalSessions).toBeGreaterThanOrEqual(2);
      expect(stats.activeSessions).toBeGreaterThanOrEqual(2);
      expect(stats.searchSessions).toBeGreaterThanOrEqual(1);
      expect(stats.fetchSessions).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Data Merging', () => {
    test('should merge person data correctly', async () => {
      const session = await sessionManager.createDataFetchSession(
        'person123',
        'John Doe',
        ['linkedin', 'github']
      );
      
      // Add first source data
      await sessionManager.updateFetchResults(session.sessionId, {
        personalInfo: { name: 'John Doe', location: 'New York' },
        achievements: [{ title: 'Award 1', year: 2020 }],
        sources: [{ platform: 'linkedin', url: 'linkedin.com/in/johndoe' }]
      });
      
      // Add second source data
      await sessionManager.updateFetchResults(session.sessionId, {
        professionalInfo: { company: 'Tech Corp', title: 'Engineer' },
        achievements: [{ title: 'Award 2', year: 2021 }],
        sources: [{ platform: 'github', url: 'github.com/johndoe' }]
      });
      
      const updated = await sessionManager.getDataFetchSession(session.sessionId);
      
      expect(updated?.results.personalInfo?.name).toBe('John Doe');
      expect(updated?.results.professionalInfo?.company).toBe('Tech Corp');
      expect(updated?.results.achievements).toHaveLength(2);
      expect(updated?.results.sources).toHaveLength(2);
    });
  });
});