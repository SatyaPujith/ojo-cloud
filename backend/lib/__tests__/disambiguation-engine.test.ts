/**
 * Unit tests for DisambiguationEngine
 * Tests disambiguation logic and result processing
 */

import { DisambiguationEngine } from '../disambiguation-engine';
import { PersonSearchResult } from '../person-search-types';

describe('DisambiguationEngine', () => {
  let engine: DisambiguationEngine;

  beforeEach(() => {
    engine = new DisambiguationEngine();
  });

  describe('requiresDisambiguation', () => {
    test('should return false for empty results', () => {
      const results: PersonSearchResult[] = [];
      expect(engine.requiresDisambiguation(results)).toBe(false);
    });

    test('should return false for single result', () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'single-result',
          name: 'John Doe',
          profession: 'Engineer',
          confidence: 0.9,
        }),
      ];
      expect(engine.requiresDisambiguation(results)).toBe(false);
    });

    test('should return true for multiple high-confidence results with same name', () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'result-1',
          name: 'John Smith',
          profession: 'Actor',
          confidence: 0.85,
        }),
        createMockResult({
          id: 'result-2',
          name: 'John Smith',
          profession: 'Engineer',
          confidence: 0.82,
        }),
      ];
      expect(engine.requiresDisambiguation(results)).toBe(true);
    });

    test('should return true for results with different professions', () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'result-1',
          name: 'Jane Doe',
          profession: 'Doctor',
          confidence: 0.8,
        }),
        createMockResult({
          id: 'result-2',
          name: 'Jane Doe',
          profession: 'Lawyer',
          confidence: 0.75,
        }),
      ];
      expect(engine.requiresDisambiguation(results)).toBe(true);
    });

    test('should return false for multiple low-confidence results', () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'result-1',
          name: 'John Smith',
          profession: 'Unknown',
          confidence: 0.3,
        }),
        createMockResult({
          id: 'result-2',
          name: 'John Smith',
          profession: 'Unknown',
          confidence: 0.2,
        }),
      ];
      expect(engine.requiresDisambiguation(results)).toBe(false);
    });

    test('should handle mixed confidence levels correctly', () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'result-1',
          name: 'John Smith',
          profession: 'Engineer',
          confidence: 0.9, // High confidence
        }),
        createMockResult({
          id: 'result-2',
          name: 'John Smith',
          profession: 'Doctor',
          confidence: 0.4, // Low confidence
        }),
      ];
      // Should not require disambiguation since only one high-confidence result
      expect(engine.requiresDisambiguation(results)).toBe(false);
    });
  });

  describe('processForDisambiguation', () => {
    test('should enhance profession identification', async () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'result-1',
          name: 'John Smith',
          profession: 'Engineer',
          primarySource: 'GitHub',
          previewData: {
            company: 'Google',
            title: 'Senior Software Engineer',
            platforms: ['github'],
          },
        }),
      ];

      const processed = await engine.processForDisambiguation(results);
      
      expect(processed).toHaveLength(1);
      expect(processed[0].profession).toBe('Senior Software Engineer'); // Should use more specific title
    });

    test('should calculate and adjust confidence scores', async () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'result-1',
          name: 'John Smith',
          profession: 'Engineer',
          primarySource: 'LinkedIn', // High reliability source
          confidence: 0.7,
          previewData: {
            profileImage: 'https://example.com/image.jpg',
            company: 'Tech Corp',
            title: 'Senior Engineer',
            location: 'San Francisco',
            platforms: ['linkedin', 'github'],
          },
        }),
        createMockResult({
          id: 'result-2',
          name: 'John Smith',
          profession: 'Doctor',
          primarySource: 'Facebook', // Lower reliability source
          confidence: 0.7,
          previewData: {
            platforms: ['facebook'],
          },
        }),
      ];

      const processed = await engine.processForDisambiguation(results);
      
      expect(processed).toHaveLength(2);
      expect(processed[0].confidence).toBeGreaterThan(processed[1].confidence);
      expect(processed[0].primarySource).toBe('LinkedIn');
    });

    test('should sort results by confidence and completeness', async () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'low-confidence',
          name: 'John Smith',
          profession: 'Unknown',
          confidence: 0.5,
          previewData: {
            platforms: ['unknown'],
          },
        }),
        createMockResult({
          id: 'high-confidence',
          name: 'John Smith',
          profession: 'Engineer',
          confidence: 0.9,
          previewData: {
            profileImage: 'https://example.com/image.jpg',
            company: 'Tech Corp',
            title: 'Senior Engineer',
            location: 'San Francisco',
            platforms: ['linkedin', 'github'],
          },
        }),
        createMockResult({
          id: 'medium-confidence',
          name: 'John Smith',
          profession: 'Designer',
          confidence: 0.7,
          previewData: {
            company: 'Design Studio',
            platforms: ['behance'],
          },
        }),
      ];

      const processed = await engine.processForDisambiguation(results);
      
      expect(processed).toHaveLength(3);
      expect(processed[0].id).toBe('high-confidence');
      expect(processed[1].id).toBe('medium-confidence');
      expect(processed[2].id).toBe('low-confidence');
    });

    test('should limit results to maximum of 8', async () => {
      const results: PersonSearchResult[] = Array.from({ length: 12 }, (_, i) =>
        createMockResult({
          id: `result-${i}`,
          name: 'John Smith',
          profession: `Profession ${i}`,
          confidence: 0.8 - (i * 0.05), // Decreasing confidence
        })
      );

      const processed = await engine.processForDisambiguation(results);
      
      expect(processed).toHaveLength(8);
      // Should keep the highest confidence results
      expect(processed[0].confidence).toBeGreaterThan(processed[7].confidence);
    });

    test('should enhance profession based on company information', async () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'tech-company',
          name: 'Jane Doe',
          profession: 'Employee',
          previewData: {
            company: 'Google',
            platforms: ['linkedin'],
          },
        }),
        createMockResult({
          id: 'medical-company',
          name: 'Jane Doe',
          profession: 'Staff',
          previewData: {
            company: 'General Hospital',
            platforms: ['linkedin'],
          },
        }),
        createMockResult({
          id: 'academic-company',
          name: 'Jane Doe',
          profession: 'Faculty',
          previewData: {
            company: 'Stanford University',
            platforms: ['linkedin'],
          },
        }),
      ];

      const processed = await engine.processForDisambiguation(results);
      
      expect(processed[0].profession).toBe('Software Engineer');
      expect(processed[1].profession).toBe('Medical Professional');
      expect(processed[2].profession).toBe('Academic/Researcher');
    });

    test('should enhance profession based on primary source', async () => {
      const results: PersonSearchResult[] = [
        createMockResult({
          id: 'github-user',
          name: 'Bob Smith',
          profession: 'User',
          primarySource: 'GitHub',
          previewData: {
            platforms: ['github'],
          },
        }),
        createMockResult({
          id: 'scholar-user',
          name: 'Bob Smith',
          profession: 'Author',
          primarySource: 'Google Scholar',
          previewData: {
            platforms: ['google-scholar'],
          },
        }),
      ];

      const processed = await engine.processForDisambiguation(results);
      
      expect(processed.find(p => p.id === 'github-user')?.profession).toBe('Software Developer');
      expect(processed.find(p => p.id === 'scholar-user')?.profession).toBe('Researcher/Academic');
    });
  });

  describe('confidence score adjustments', () => {
    test('should boost confidence for complete preview data', async () => {
      const completeResult = createMockResult({
        id: 'complete',
        confidence: 0.7,
        previewData: {
          profileImage: 'https://example.com/image.jpg',
          location: 'San Francisco',
          company: 'Tech Corp',
          title: 'Engineer',
          platforms: ['linkedin', 'github'],
        },
      });

      const incompleteResult = createMockResult({
        id: 'incomplete',
        confidence: 0.7,
        previewData: {
          platforms: ['unknown'],
        },
      });

      const processed = await engine.processForDisambiguation([completeResult, incompleteResult]);
      
      expect(processed[0].confidence).toBeGreaterThan(processed[1].confidence);
    });

    test('should boost confidence for reliable sources', async () => {
      const linkedinResult = createMockResult({
        id: 'linkedin',
        confidence: 0.7,
        primarySource: 'LinkedIn',
      });

      const facebookResult = createMockResult({
        id: 'facebook',
        confidence: 0.7,
        primarySource: 'Facebook',
      });

      const processed = await engine.processForDisambiguation([linkedinResult, facebookResult]);
      
      const linkedinProcessed = processed.find(p => p.id === 'linkedin');
      const facebookProcessed = processed.find(p => p.id === 'facebook');
      
      expect(linkedinProcessed!.confidence).toBeGreaterThan(facebookProcessed!.confidence);
    });
  });
});

// Helper function to create mock PersonSearchResult
function createMockResult(overrides: Partial<PersonSearchResult> = {}): PersonSearchResult {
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