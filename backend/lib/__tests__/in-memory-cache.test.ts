/**
 * Tests for InMemoryCache
 */

import { InMemoryCache } from '../in-memory-cache';

describe('InMemoryCache', () => {
  let cache: InMemoryCache;

  beforeEach(() => {
    cache = new InMemoryCache({
      maxSize: 5,
      defaultTTL: 1000, // 1 second for testing
      cleanupInterval: 100, // 100ms for testing
      enableStats: true
    });
  });

  afterEach(() => {
    cache.destroy();
  });

  describe('Basic Operations', () => {
    test('should set and get values', () => {
      cache.set('key1', 'value1');
      expect(cache.get('key1')).toBe('value1');
    });

    test('should return null for non-existent keys', () => {
      expect(cache.get('nonexistent')).toBeNull();
    });

    test('should check if key exists', () => {
      cache.set('key1', 'value1');
      expect(cache.has('key1')).toBe(true);
      expect(cache.has('nonexistent')).toBe(false);
    });

    test('should delete keys', () => {
      cache.set('key1', 'value1');
      expect(cache.delete('key1')).toBe(true);
      expect(cache.get('key1')).toBeNull();
      expect(cache.delete('nonexistent')).toBe(false);
    });

    test('should clear all entries', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.clear();
      expect(cache.size()).toBe(0);
      expect(cache.get('key1')).toBeNull();
    });
  });

  describe('TTL Functionality', () => {
    test('should expire entries after TTL', async () => {
      cache.set('key1', 'value1', 50); // 50ms TTL
      expect(cache.get('key1')).toBe('value1');
      
      await new Promise(resolve => setTimeout(resolve, 60));
      expect(cache.get('key1')).toBeNull();
    });

    test('should return correct TTL', () => {
      cache.set('key1', 'value1', 1000);
      const ttl = cache.getTTL('key1');
      expect(ttl).toBeGreaterThan(900);
      expect(ttl).toBeLessThanOrEqual(1000);
    });

    test('should extend TTL', () => {
      cache.set('key1', 'value1', 1000);
      const initialTTL = cache.getTTL('key1');
      
      cache.extend('key1', 500);
      const extendedTTL = cache.getTTL('key1');
      
      expect(extendedTTL).toBeGreaterThan(initialTTL);
    });

    test('should return -1 TTL for non-existent keys', () => {
      expect(cache.getTTL('nonexistent')).toBe(-1);
    });
  });

  describe('Size Management', () => {
    test('should respect max size limit', () => {
      // Add more entries than max size
      for (let i = 0; i < 10; i++) {
        cache.set(`key${i}`, `value${i}`);
      }
      
      expect(cache.size()).toBeLessThanOrEqual(5);
    });

    test('should evict LRU entries when at capacity', () => {
      // Fill cache to capacity
      for (let i = 0; i < 5; i++) {
        cache.set(`key${i}`, `value${i}`);
      }
      
      // Access some entries to update LRU
      cache.get('key1');
      cache.get('key2');
      
      // Add new entry, should evict key0 (least recently used)
      cache.set('key5', 'value5');
      
      expect(cache.get('key0')).toBeNull();
      expect(cache.get('key1')).toBe('value1');
    });
  });

  describe('Statistics', () => {
    test('should track cache hits and misses', () => {
      cache.set('key1', 'value1');
      
      cache.get('key1'); // hit
      cache.get('nonexistent'); // miss
      
      const stats = cache.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
    });

    test('should calculate hit ratio', () => {
      cache.set('key1', 'value1');
      
      cache.get('key1'); // hit
      cache.get('nonexistent'); // miss
      
      expect(cache.getHitRatio()).toBe(0.5);
    });

    test('should track sets and deletes', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.delete('key1');
      
      const stats = cache.getStats();
      expect(stats.sets).toBe(2);
      expect(stats.deletes).toBe(1);
    });
  });

  describe('Cleanup', () => {
    test('should cleanup expired entries', async () => {
      cache.set('key1', 'value1', 50); // 50ms TTL
      cache.set('key2', 'value2', 1000); // 1s TTL
      
      await new Promise(resolve => setTimeout(resolve, 60));
      
      const evicted = cache.cleanup();
      expect(evicted).toBe(1);
      expect(cache.get('key1')).toBeNull();
      expect(cache.get('key2')).toBe('value2');
    });

    test('should automatically cleanup expired entries', async () => {
      cache.set('key1', 'value1', 50); // 50ms TTL
      
      // Wait for automatic cleanup
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(cache.get('key1')).toBeNull();
    });
  });

  describe('Data Types', () => {
    test('should handle different data types', () => {
      const obj = { name: 'test', value: 123 };
      const arr = [1, 2, 3];
      const bool = true;
      const num = 42;
      
      cache.set('obj', obj);
      cache.set('arr', arr);
      cache.set('bool', bool);
      cache.set('num', num);
      
      expect(cache.get('obj')).toEqual(obj);
      expect(cache.get('arr')).toEqual(arr);
      expect(cache.get('bool')).toBe(bool);
      expect(cache.get('num')).toBe(num);
    });
  });

  describe('Keys Management', () => {
    test('should return all keys', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      
      const keys = cache.keys();
      expect(keys).toContain('key1');
      expect(keys).toContain('key2');
      expect(keys.length).toBe(2);
    });
  });
});