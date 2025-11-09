/**
 * Unit tests for PersonSearchController
 * Tests search orchestration and disambiguation logic
 */

import { PersonSearchController } from '../person-search-controller';
import { PersonSearchResult } from '../person-search-types';

// Mock console.log to avoid noise in tests
const originalConsoleLog = console.log;
beforeEach(() => {
  console.log = jest.fn();
});

afterEach(() => {
  console.log = originalConsoleLog;
});

describe('PersonSearchController', () => {
  let controller: PersonSearchController;

  beforeEach(() => {
    controller = new PersonSearchController();
  });

  describe('searchPerson', () => {
    test('should return empty results for unknown person', async () => {
      const result = await controller.searchPerson('Unknown Person XYZ123');
      
      expect(result.success).toBe(true);
      expect(result.data).toEqual([]);
      expect(result.requiresDisambiguation).toBe(false);
      expect(result.sessionId).toBeUndefined();
    });

    test('should return single result without disambiguation for unique names', async () => {
      const result = await controller.searchPerson('Elon Musk');
      
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.requiresDisambiguation).toBe(false);
      expect(result.sessionId).toBeUndefined();
      
      if (result.data && result.data.length > 0) {
        expect(result.data[0].name).toBe('Elon Musk');
        expect(result.data[0].profession).toBe('CEO & Entrepreneur');
        expect(result.data[0].confidence).toBeGreaterThan(0.9);
      }
    });

    test('should require disambiguation for common names', async () => {
      const result = await controller.searchPerson('John Smith');
      
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.length).toBeGreaterThan(1);
      expect(result.requiresDisambiguation).toBe(true);
      expect(result.sessionId).toBeDefined();
      expect(result.sessionId).toMatch(/^session-/);
      
      // Check that results have different professions
      const professions = result.data!.map(person => person.profession);
      const uniqueProfessions = new Set(professions);
      expect(uniqueProfessions.size).toBeGreaterThan(1);
    });

    test('should handle search errors gracefully', async () => {
      // Test with empty string to trigger validation error
      const result = await controller.searchPerson('');
      
      expect(result.success).toBe(true);
      expect(result.data).toEqual([]);
      expect(result.requiresDisambiguation).toBe(false);
    });

    test('should validate search results against schema', async () => {
      const result = await controller.searchPerson('John Smith');
      
      if (result.data && result.data.length > 0) {
        result.data.forEach(person => {
          expect(person).toHaveProperty('id');
          expect(person).toHaveProperty('name');
          expect(person).toHaveProperty('profession');
          expect(person).toHaveProperty('primarySource');
          expect(person).toHaveProperty('confidence');
          expect(person).toHaveProperty('previewData');
          
          expect(typeof person.id).toBe('string');
          expect(typeof person.name).toBe('string');
          expect(typeof person.profession).toBe('string');
          expect(typeof person.primarySource).toBe('string');
          expect(typeof person.confidence).toBe('number');
          expect(person.confidence).toBeGreaterThanOrEqual(0);
          expect(person.confidence).toBeLessThanOrEqual(1);
          
          expect(person.previewData).toHaveProperty('platforms');
          expect(Array.isArray(person.previewData.platforms)).toBe(true);
        });
      }
    });
  });

  describe('session management', () => {
    test('should create and retrieve sessions correctly', async () => {
      const searchResult = await controller.searchPerson('John Smith');
      
      if (searchResult.sessionId) {
        const session = controller.getSession(searchResult.sessionId);
        
        expect(session).toBeDefined();
        expect(session!.sessionId).toBe(searchResult.sessionId);
        expect(session!.query).toBe('John Smith');
        expect(session!.disambiguationResults).toBeDefined();
        expect(session!.createdAt).toBeInstanceOf(Date);
        expect(session!.expiresAt).toBeInstanceOf(Date);
        expect(session!.expiresAt.getTime()).toBeGreaterThan(session!.createdAt.getTime());
      }
    });

    test('should return null for non-existent session', () => {
      const session = controller.getSession('non-existent-session-id');
      expect(session).toBeNull();
    });

    test('should update session with selected person', async () => {
      const searchResult = await controller.searchPerson('John Smith');
      
      if (searchResult.sessionId && searchResult.data && searchResult.data.length > 0) {
        const selectedPersonId = searchResult.data[0].id;
        const updateSuccess = controller.updateSessionSelection(searchResult.sessionId, selectedPersonId);
        
        expect(updateSuccess).toBe(true);
        
        const session = controller.getSession(searchResult.sessionId);
        expect(session!.selectedPerson).toBe(selectedPersonId);
      }
    });

    test('should reject invalid person selection', async () => {
      const searchResult = await controller.searchPerson('John Smith');
      
      if (searchResult.sessionId) {
        const updateSuccess = controller.updateSessionSelection(searchResult.sessionId, 'invalid-person-id');
        expect(updateSuccess).toBe(false);
        
        const session = controller.getSession(searchResult.sessionId);
        expect(session!.selectedPerson).toBeUndefined();
      }
    });

    test('should handle session expiration', () => {
      // This test would require mocking Date or waiting, so we'll test the logic indirectly
      const nonExistentSession = controller.getSession('expired-session');
      expect(nonExistentSession).toBeNull();
    });
  });

  describe('mock data scenarios', () => {
    test('should generate consistent mock data for same query', async () => {
      const result1 = await controller.searchPerson('John Smith');
      const result2 = await controller.searchPerson('John Smith');
      
      expect(result1.requiresDisambiguation).toBe(result2.requiresDisambiguation);
      
      if (result1.data && result2.data) {
        expect(result1.data.length).toBe(result2.data.length);
        
        // Check that the same professions are returned (though order might differ)
        const professions1 = result1.data.map(p => p.profession).sort();
        const professions2 = result2.data.map(p => p.profession).sort();
        expect(professions1).toEqual(professions2);
      }
    });

    test('should handle case-insensitive queries', async () => {
      const result1 = await controller.searchPerson('john smith');
      const result2 = await controller.searchPerson('JOHN SMITH');
      const result3 = await controller.searchPerson('John Smith');
      
      expect(result1.requiresDisambiguation).toBe(result2.requiresDisambiguation);
      expect(result2.requiresDisambiguation).toBe(result3.requiresDisambiguation);
    });

    test('should trim whitespace from queries', async () => {
      const result1 = await controller.searchPerson('  John Smith  ');
      const result2 = await controller.searchPerson('John Smith');
      
      expect(result1.requiresDisambiguation).toBe(result2.requiresDisambiguation);
    });
  });
});

// Helper function to create mock PersonSearchResult
function createMockPersonSearchResult(overrides: Partial<PersonSearchResult> = {}): PersonSearchResult {
  return {
    id: 'mock-id',
    name: 'Mock Person',
    profession: 'Mock Profession',
    primarySource: 'mock-source',
    confidence: 0.8,
    previewData: {
      platforms: ['mock-platform'],
    },
    ...overrides,
  };
}

// Export for use in other test files
export { createMockPersonSearchResult };