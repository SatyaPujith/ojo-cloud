/**
 * Cache Manager
 * 
 * High-level cache management with type-safe operations
 * and automatic TTL handling for different data types.
 */

import { InMemoryCache } from './in-memory-cache';
import { CacheKeyManager, CacheNamespace, CacheTTL } from './cache-keys';
import type { 
  PersonSearchResult, 
  AggregatedPersonData,
  ExtractedContent
} from './person-search-types';
import type { ProcessedSearchResult } from './google-search-api';

export interface CacheManagerConfig {
  maxSize?: number;
  enableStats?: boolean;
  cleanupInterval?: number;
}

export class CacheManager {
  private cache: InMemoryCache;

  constructor(config: CacheManagerConfig = {}) {
    this.cache = new InMemoryCache({
      maxSize: config.maxSize ?? 2000,
      enableStats: config.enableStats ?? true,
      cleanupInterval: config.cleanupInterval ?? 300000 // 5 minutes
    });
  }

  // Person Search Results
  async setSearchResults(query: string, results: PersonSearchResult[], filters?: Record<string, any>): Promise<void> {
    const key = CacheKeyManager.personSearchKey(query, filters);
    this.cache.set(key, results, CacheTTL.SEARCH_RESULTS);
  }

  async getSearchResults(query: string, filters?: Record<string, any>): Promise<PersonSearchResult[] | null> {
    const key = CacheKeyManager.personSearchKey(query, filters);
    return this.cache.get<PersonSearchResult[]>(key);
  }

  // Person Data
  async setPersonData(personId: string, data: AggregatedPersonData, sources?: string[]): Promise<void> {
    const key = CacheKeyManager.personDataKey(personId, sources);
    this.cache.set(key, data, CacheTTL.PERSON_DATA);
  }

  async getPersonData(personId: string, sources?: string[]): Promise<AggregatedPersonData | null> {
    const key = CacheKeyManager.personDataKey(personId, sources);
    return this.cache.get<AggregatedPersonData>(key);
  }

  // Scraped Content
  async setScrapedContent(url: string, content: ExtractedContent, selectors?: string[]): Promise<void> {
    const key = CacheKeyManager.scrapedContentKey(url, selectors);
    this.cache.set(key, content, CacheTTL.SCRAPED_CONTENT);
  }

  async getScrapedContent(url: string, selectors?: string[]): Promise<ExtractedContent | null> {
    const key = CacheKeyManager.scrapedContentKey(url, selectors);
    return this.cache.get<ExtractedContent>(key);
  }

  // Google Search Results
  async setGoogleSearchResults(query: string, results: ProcessedSearchResult[], options?: Record<string, any>): Promise<void> {
    const key = CacheKeyManager.googleSearchKey(query, options);
    this.cache.set(key, results, CacheTTL.GOOGLE_SEARCH);
  }

  async getGoogleSearchResults(query: string, options?: Record<string, any>): Promise<ProcessedSearchResult[] | null> {
    const key = CacheKeyManager.googleSearchKey(query, options);
    return this.cache.get<ProcessedSearchResult[]>(key);
  }

  // Platform Data
  async setPlatformData(platform: string, identifier: string, data: any): Promise<void> {
    const key = CacheKeyManager.platformDataKey(platform, identifier);
    this.cache.set(key, data, CacheTTL.PLATFORM_DATA);
  }

  async getPlatformData<T = any>(platform: string, identifier: string): Promise<T | null> {
    const key = CacheKeyManager.platformDataKey(platform, identifier);
    return this.cache.get<T>(key);
  }

  // Disambiguation Results
  async setDisambiguationResults(query: string, results: PersonSearchResult[], context?: Record<string, any>): Promise<void> {
    const key = CacheKeyManager.disambiguationKey(query, context);
    this.cache.set(key, results, CacheTTL.DISAMBIGUATION);
  }

  async getDisambiguationResults(query: string, context?: Record<string, any>): Promise<PersonSearchResult[] | null> {
    const key = CacheKeyManager.disambiguationKey(query, context);
    return this.cache.get<PersonSearchResult[]>(key);
  }

  // Generic cache operations
  async set<T>(namespace: CacheNamespace, identifier: string, value: T, ttlMs?: number, metadata?: Record<string, any>): Promise<void> {
    const key = CacheKeyManager.generateKey({ namespace, identifier, metadata });
    this.cache.set(key, value, ttlMs);
  }

  async get<T>(namespace: CacheNamespace, identifier: string, metadata?: Record<string, any>): Promise<T | null> {
    const key = CacheKeyManager.generateKey({ namespace, identifier, metadata });
    return this.cache.get<T>(key);
  }

  async has(namespace: CacheNamespace, identifier: string, metadata?: Record<string, any>): Promise<boolean> {
    const key = CacheKeyManager.generateKey({ namespace, identifier, metadata });
    return this.cache.has(key);
  }

  async delete(namespace: CacheNamespace, identifier: string, metadata?: Record<string, any>): Promise<boolean> {
    const key = CacheKeyManager.generateKey({ namespace, identifier, metadata });
    return this.cache.delete(key);
  }

  // Bulk operations
  async clearNamespace(namespace: CacheNamespace): Promise<number> {
    const allKeys = this.cache.keys();
    const namespaceKeys = CacheKeyManager.getKeysByNamespace(allKeys, namespace);
    
    let cleared = 0;
    for (const key of namespaceKeys) {
      if (this.cache.delete(key)) {
        cleared++;
      }
    }
    
    return cleared;
  }

  async getKeysByNamespace(namespace: CacheNamespace): Promise<string[]> {
    const allKeys = this.cache.keys();
    return CacheKeyManager.getKeysByNamespace(allKeys, namespace);
  }

  // Cache statistics and monitoring
  getStats() {
    return this.cache.getStats();
  }

  getHitRatio(): number {
    return this.cache.getHitRatio();
  }

  size(): number {
    return this.cache.size();
  }

  // Cache maintenance
  cleanup(): number {
    return this.cache.cleanup();
  }

  clear(): void {
    this.cache.clear();
  }

  destroy(): void {
    this.cache.destroy();
  }

  // TTL operations
  getTTL(namespace: CacheNamespace, identifier: string, metadata?: Record<string, any>): number {
    const key = CacheKeyManager.generateKey({ namespace, identifier, metadata });
    return this.cache.getTTL(key);
  }

  extend(namespace: CacheNamespace, identifier: string, additionalTtlMs: number, metadata?: Record<string, any>): boolean {
    const key = CacheKeyManager.generateKey({ namespace, identifier, metadata });
    return this.cache.extend(key, additionalTtlMs);
  }

  // Batch operations for performance
  async batchGet<T>(requests: Array<{ namespace: CacheNamespace; identifier: string; metadata?: Record<string, any> }>): Promise<Array<T | null>> {
    return requests.map(req => {
      const key = CacheKeyManager.generateKey(req);
      return this.cache.get<T>(key);
    });
  }

  async batchSet<T>(operations: Array<{ 
    namespace: CacheNamespace; 
    identifier: string; 
    value: T; 
    ttlMs?: number; 
    metadata?: Record<string, any> 
  }>): Promise<void> {
    for (const op of operations) {
      const key = CacheKeyManager.generateKey(op);
      this.cache.set(key, op.value, op.ttlMs);
    }
  }

  // Cache warming utilities
  async warmCache(warmingFunctions: Array<() => Promise<void>>): Promise<void> {
    await Promise.allSettled(warmingFunctions.map(fn => fn()));
  }

  // Memory management
  getMemoryUsage(): number {
    return this.getStats().memoryUsage;
  }

  // Export cache data for debugging
  exportData(): Record<string, any> {
    const data: Record<string, any> = {};
    const keys = this.cache.keys();
    
    for (const key of keys) {
      const value = this.cache.get(key);
      if (value !== null) {
        data[key] = value;
      }
    }
    
    return data;
  }
}

// Global cache manager instance
export const cacheManager = new CacheManager({
  maxSize: 2000,
  enableStats: true,
  cleanupInterval: 300000 // 5 minutes
});