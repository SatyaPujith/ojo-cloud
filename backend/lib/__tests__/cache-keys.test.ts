/**
 * Tests for CacheKeyManager
 */

import { CacheKeyManager, CacheNamespace } from '../cache-keys';

describe('CacheKeyManager', () => {
  describe('Key Generation', () => {
    test('should generate basic cache key', () => {
      const key = CacheKeyManager.generateKey({
        namespace: CacheNamespace.SEARCH_RESULTS,
        identifier: 'john doe'
      });
      
      expect(key).toMatch(/^search:v1:[a-f0-9]{16}$/);
    });

    test('should generate key with metadata', () => {
      const key = CacheKeyManager.generateKey({
        namespace: CacheNamespace.PERSON_DATA,
        identifier: 'person123',
        metadata: { sources: ['linkedin', 'github'] }
      });
      
      expect(key).toMatch(/^person:v1:[a-f0-9]{16}:[a-f0-9]{16}$/);
    });

    test('should generate consistent keys for same input', () => {
      const options = {
        namespace: CacheNamespace.SEARCH_RESULTS,
        identifier: 'john doe',
        metadata: { filter: 'active' }
      };
      
      const key1 = CacheKeyManager.generateKey(options);
      const key2 = CacheKeyManager.generateKey(options);
      
      expect(key1).toBe(key2);
    });

    test('should generate different keys for different inputs', () => {
      const key1 = CacheKeyManager.generateKey({
        namespace: CacheNamespace.SEARCH_RESULTS,
        identifier: 'john doe'
      });
      
      const key2 = CacheKeyManager.generateKey({
        namespace: CacheNamespace.SEARCH_RESULTS,
        identifier: 'jane doe'
      });
      
      expect(key1).not.toBe(key2);
    });
  });

  describe('Specialized Key Generators', () => {
    test('should generate person search key', () => {
      const key = CacheKeyManager.personSearchKey('John Doe', { active: true });
      expect(key).toMatch(/^search:v1:[a-f0-9]{16}:[a-f0-9]{16}$/);
    });

    test('should generate person data key', () => {
      const key = CacheKeyManager.personDataKey('person123', ['linkedin', 'github']);
      expect(key).toMatch(/^person:v1:[a-f0-9]{16}:[a-f0-9]{16}$/);
    });

    test('should generate scraped content key', () => {
      const key = CacheKeyManager.scrapedContentKey('https://example.com', ['.profile']);
      expect(key).toMatch(/^scraped:v1:[a-f0-9]{16}:[a-f0-9]{16}$/);
    });

    test('should generate Google search key', () => {
      const key = CacheKeyManager.googleSearchKey('John Doe developer', { limit: 10 });
      expect(key).toMatch(/^google:v1:[a-f0-9]{16}:[a-f0-9]{16}$/);
    });

    test('should generate platform data key', () => {
      const key = CacheKeyManager.platformDataKey('linkedin', 'user123');
      expect(key).toMatch(/^platform:v1:[a-f0-9]{16}$/);
    });

    test('should generate session data key', () => {
      const key = CacheKeyManager.sessionDataKey('session123', 'search_state');
      expect(key).toMatch(/^session:v1:[a-f0-9]{16}$/);
    });

    test('should generate disambiguation key', () => {
      const key = CacheKeyManager.disambiguationKey('John Smith', { profession: 'developer' });
      expect(key).toMatch(/^disambig:v1:[a-f0-9]{16}:[a-f0-9]{16}$/);
    });
  });

  describe('Key Parsing', () => {
    test('should parse valid cache key', () => {
      const key = 'search:v1:abcd1234efgh5678:meta9876';
      const parsed = CacheKeyManager.parseKey(key);
      
      expect(parsed).toEqual({
        namespace: 'search',
        version: '1',
        hashedId: 'abcd1234efgh5678',
        metadataHash: 'meta9876'
      });
    });

    test('should parse key without metadata', () => {
      const key = 'person:v2:abcd1234efgh5678';
      const parsed = CacheKeyManager.parseKey(key);
      
      expect(parsed).toEqual({
        namespace: 'person',
        version: '2',
        hashedId: 'abcd1234efgh5678',
        metadataHash: undefined
      });
    });

    test('should return null for invalid key', () => {
      expect(CacheKeyManager.parseKey('invalid')).toBeNull();
      expect(CacheKeyManager.parseKey('search:invalid:hash')).toBeNull();
      expect(CacheKeyManager.parseKey('')).toBeNull();
    });
  });

  describe('Namespace Operations', () => {
    test('should filter keys by namespace', () => {
      const keys = [
        'search:v1:hash1',
        'person:v1:hash2',
        'search:v1:hash3',
        'scraped:v1:hash4'
      ];
      
      const searchKeys = CacheKeyManager.getKeysByNamespace(keys, CacheNamespace.SEARCH_RESULTS);
      expect(searchKeys).toEqual(['search:v1:hash1', 'search:v1:hash3']);
    });

    test('should check if key belongs to namespace', () => {
      expect(CacheKeyManager.isKeyInNamespace('search:v1:hash', CacheNamespace.SEARCH_RESULTS)).toBe(true);
      expect(CacheKeyManager.isKeyInNamespace('person:v1:hash', CacheNamespace.SEARCH_RESULTS)).toBe(false);
    });

    test('should generate namespace pattern', () => {
      const pattern = CacheKeyManager.namespacePattern(CacheNamespace.SEARCH_RESULTS);
      expect(pattern).toBe('search:*');
    });
  });

  describe('Case Sensitivity and Normalization', () => {
    test('should normalize search queries to lowercase', () => {
      const key1 = CacheKeyManager.personSearchKey('John Doe');
      const key2 = CacheKeyManager.personSearchKey('JOHN DOE');
      const key3 = CacheKeyManager.personSearchKey('john doe');
      
      expect(key1).toBe(key2);
      expect(key2).toBe(key3);
    });

    test('should trim whitespace from queries', () => {
      const key1 = CacheKeyManager.personSearchKey('  John Doe  ');
      const key2 = CacheKeyManager.personSearchKey('John Doe');
      
      expect(key1).toBe(key2);
    });
  });

  describe('Metadata Handling', () => {
    test('should handle empty metadata', () => {
      const key1 = CacheKeyManager.generateKey({
        namespace: CacheNamespace.SEARCH_RESULTS,
        identifier: 'test',
        metadata: {}
      });
      
      const key2 = CacheKeyManager.generateKey({
        namespace: CacheNamespace.SEARCH_RESULTS,
        identifier: 'test'
      });
      
      expect(key1).toBe(key2);
    });

    test('should sort metadata keys for consistency', () => {
      const key1 = CacheKeyManager.generateKey({
        namespace: CacheNamespace.SEARCH_RESULTS,
        identifier: 'test',
        metadata: { b: 2, a: 1 }
      });
      
      const key2 = CacheKeyManager.generateKey({
        namespace: CacheNamespace.SEARCH_RESULTS,
        identifier: 'test',
        metadata: { a: 1, b: 2 }
      });
      
      expect(key1).toBe(key2);
    });
  });
});