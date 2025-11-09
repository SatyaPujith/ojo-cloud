import {
  PersonSchema,
  PersonSearchResultSchema,
  AggregatedPersonDataSchema,
  DataSourceSchema,
  PersonSearchResult,
  AggregatedPersonData,
  DataSource,
} from '../person-search-types';

import {
  normalizeName,
  generatePersonId,
  normalizeUrl,
  calculateConfidenceScore,
  mergePersonSearchResults,
  validateAndNormalizeSearchResult,
  createCredibilityScore,
  generateSessionId,
} from '../person-search-utils';

describe('Person Search Data Models', () => {
  describe('Schema Validation', () => {
    test('PersonSearchResultSchema validates correct data', () => {
      const validResult = {
        id: 'test-id',
        name: 'John Doe',
        profession: 'Software Engineer',
        primarySource: 'linkedin',
        confidence: 0.85,
        previewData: {
          profileImage: 'https://example.com/image.jpg',
          location: 'San Francisco, CA',
          company: 'Tech Corp',
          title: 'Senior Developer',
          platforms: ['linkedin', 'github'],
        },
      };

      expect(() => PersonSearchResultSchema.parse(validResult)).not.toThrow();
    });

    test('DataSourceSchema validates correct data', () => {
      const validSource = {
        platform: 'linkedin',
        url: 'https://linkedin.com/in/johndoe',
        credibility: {
          score: 0.9,
          factors: ['verified-account', 'detailed-profile'],
          verificationStatus: 'verified' as const,
        },
        lastUpdated: new Date(),
        dataPoints: ['name', 'title', 'company'],
      };

      expect(() => DataSourceSchema.parse(validSource)).not.toThrow();
    });

    test('AggregatedPersonDataSchema validates correct data', () => {
      const validData = {
        personalInfo: {
          location: 'San Francisco, CA',
          education: [{
            institution: 'Stanford University',
            degree: 'BS',
            field: 'Computer Science',
          }],
        },
        professionalInfo: {
          currentRole: 'Software Engineer',
          company: 'Tech Corp',
          skills: ['JavaScript', 'TypeScript', 'React'],
        },
        sources: [{
          platform: 'linkedin',
          url: 'https://linkedin.com/in/johndoe',
          credibility: {
            score: 0.9,
            factors: ['verified-account'],
            verificationStatus: 'verified' as const,
          },
          lastUpdated: new Date(),
          dataPoints: ['name', 'title'],
        }],
      };

      expect(() => AggregatedPersonDataSchema.parse(validData)).not.toThrow();
    });
  });

  describe('Utility Functions', () => {
    test('normalizeName formats names correctly', () => {
      expect(normalizeName('  john   doe  ')).toBe('John Doe');
      expect(normalizeName('JANE SMITH')).toBe('Jane Smith');
      expect(normalizeName('bob-johnson')).toBe('Bob-johnson');
    });

    test('generatePersonId creates unique identifiers', () => {
      const id1 = generatePersonId('John Doe', 'linkedin', 'engineer');
      const id2 = generatePersonId('John Doe', 'linkedin', 'engineer');
      
      expect(id1).toMatch(/^lin-john-doe-engineer-/);
      expect(id1).not.toBe(id2); // Should be unique due to timestamp
    });

    test('normalizeUrl removes tracking parameters', () => {
      const urlWithTracking = 'https://example.com/page?utm_source=google&utm_medium=cpc&content=test';
      const normalized = normalizeUrl(urlWithTracking);
      
      expect(normalized).toBe('https://example.com/page?content=test');
    });

    test('calculateConfidenceScore computes weighted scores', () => {
      const factors = {
        nameMatch: 1.0,
        professionMatch: 0.8,
        locationMatch: 0.6,
        sourceCredibility: 0.9,
        dataCompleteness: 0.7,
      };

      const score = calculateConfidenceScore(factors);
      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
      expect(score).toBeCloseTo(0.83, 1); // Approximate expected value
    });

    test('mergePersonSearchResults combines multiple results', () => {
      const results: PersonSearchResult[] = [
        {
          id: 'id1',
          name: 'John Doe',
          profession: 'Engineer',
          primarySource: 'linkedin',
          confidence: 0.8,
          previewData: {
            company: 'Tech Corp',
            platforms: ['linkedin'],
          },
        },
        {
          id: 'id2',
          name: 'John Doe',
          profession: 'Engineer',
          primarySource: 'github',
          confidence: 0.9,
          previewData: {
            location: 'SF',
            platforms: ['github'],
          },
        },
      ];

      const merged = mergePersonSearchResults(results);
      
      expect(merged.confidence).toBe(0.9); // Should use highest confidence
      expect(merged.previewData.platforms).toContain('linkedin');
      expect(merged.previewData.platforms).toContain('github');
      expect(merged.previewData.company).toBe('Tech Corp');
      expect(merged.previewData.location).toBe('SF');
    });

    test('createCredibilityScore generates appropriate scores', () => {
      const score = createCredibilityScore('linkedin', {
        isVerified: true,
        hasProfileImage: true,
        hasDetailedInfo: true,
        recentActivity: true,
        followerCount: 5000,
      });

      expect(score.score).toBeGreaterThan(0.9);
      expect(score.verificationStatus).toBe('verified');
      expect(score.factors).toContain('verified-account');
      expect(score.factors).toContain('high-followers');
    });

    test('generateSessionId creates unique session identifiers', () => {
      const id1 = generateSessionId();
      const id2 = generateSessionId();
      
      expect(id1).toMatch(/^session-\d+-[a-z0-9]+$/);
      expect(id1).not.toBe(id2);
    });

    test('validateAndNormalizeSearchResult processes data correctly', () => {
      const rawData = {
        id: 'test',
        name: '  john DOE  ',
        profession: 'Engineer',
        primarySource: 'linkedin',
        confidence: 1.5, // Out of range
        previewData: {
          platforms: ['linkedin'],
        },
      };

      const normalized = validateAndNormalizeSearchResult(rawData);
      
      expect(normalized.name).toBe('John Doe');
      expect(normalized.confidence).toBe(1); // Clamped to max
    });
  });
});