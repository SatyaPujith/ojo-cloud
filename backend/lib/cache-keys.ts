/**
 * Cache Key Generation and Management Utilities
 * 
 * Provides standardized cache key generation for different data types
 * and cache management utilities.
 */

import { createHash } from 'crypto';

export enum CacheNamespace {
  SEARCH_RESULTS = 'search',
  PERSON_DATA = 'person',
  SCRAPED_CONTENT = 'scraped',
  GOOGLE_SEARCH = 'google',
  PLATFORM_DATA = 'platform',
  SESSION_DATA = 'session',
  DISAMBIGUATION = 'disambig'
}

export interface CacheKeyOptions {
  namespace: CacheNamespace;
  identifier: string;
  version?: string;
  metadata?: Record<string, any>;
}

export class CacheKeyManager {
  private static readonly SEPARATOR = ':';
  private static readonly VERSION_PREFIX = 'v';

  /**
   * Generate a standardized cache key
   */
  static generateKey(options: CacheKeyOptions): string {
    const { namespace, identifier, version = '1', metadata } = options;
    
    let key = `${namespace}${this.SEPARATOR}${this.VERSION_PREFIX}${version}${this.SEPARATOR}`;
    
    // Hash the identifier for consistent key length
    const hashedId = this.hashString(identifier);
    key += hashedId;
    
    // Add metadata hash if provided
    if (metadata && Object.keys(metadata).length > 0) {
      const metadataHash = this.hashObject(metadata);
      key += `${this.SEPARATOR}${metadataHash}`;
    }
    
    return key;
  }

  /**
   * Generate cache key for person search results
   */
  static personSearchKey(query: string, filters?: Record<string, any>): string {
    return this.generateKey({
      namespace: CacheNamespace.SEARCH_RESULTS,
      identifier: query.toLowerCase().trim(),
      metadata: filters
    });
  }

  /**
   * Generate cache key for person data
   */
  static personDataKey(personId: string, sources?: string[]): string {
    return this.generateKey({
      namespace: CacheNamespace.PERSON_DATA,
      identifier: personId,
      metadata: sources ? { sources: sources.sort() } : undefined
    });
  }

  /**
   * Generate cache key for scraped content
   */
  static scrapedContentKey(url: string, selectors?: string[]): string {
    return this.generateKey({
      namespace: CacheNamespace.SCRAPED_CONTENT,
      identifier: url,
      metadata: selectors ? { selectors } : undefined
    });
  }

  /**
   * Generate cache key for Google search results
   */
  static googleSearchKey(query: string, options?: Record<string, any>): string {
    return this.generateKey({
      namespace: CacheNamespace.GOOGLE_SEARCH,
      identifier: query,
      metadata: options
    });
  }

  /**
   * Generate cache key for platform-specific data
   */
  static platformDataKey(platform: string, identifier: string): string {
    return this.generateKey({
      namespace: CacheNamespace.PLATFORM_DATA,
      identifier: `${platform}:${identifier}`
    });
  }

  /**
   * Generate cache key for session data
   */
  static sessionDataKey(sessionId: string, dataType: string): string {
    return this.generateKey({
      namespace: CacheNamespace.SESSION_DATA,
      identifier: `${sessionId}:${dataType}`
    });
  }

  /**
   * Generate cache key for disambiguation results
   */
  static disambiguationKey(query: string, context?: Record<string, any>): string {
    return this.generateKey({
      namespace: CacheNamespace.DISAMBIGUATION,
      identifier: query,
      metadata: context
    });
  }

  /**
   * Parse a cache key to extract components
   */
  static parseKey(key: string): {
    namespace: string;
    version: string;
    hashedId: string;
    metadataHash?: string;
  } | null {
    const parts = key.split(this.SEPARATOR);
    
    if (parts.length < 3) return null;
    
    const namespace = parts[0];
    const versionPart = parts[1];
    const hashedId = parts[2];
    const metadataHash = parts[3];
    
    if (!versionPart.startsWith(this.VERSION_PREFIX)) return null;
    
    const version = versionPart.substring(this.VERSION_PREFIX.length);
    
    return {
      namespace,
      version,
      hashedId,
      metadataHash
    };
  }

  /**
   * Get all keys matching a namespace pattern
   */
  static getKeysByNamespace(allKeys: string[], namespace: CacheNamespace): string[] {
    const prefix = `${namespace}${this.SEPARATOR}`;
    return allKeys.filter(key => key.startsWith(prefix));
  }

  /**
   * Check if a key belongs to a specific namespace
   */
  static isKeyInNamespace(key: string, namespace: CacheNamespace): boolean {
    return key.startsWith(`${namespace}${this.SEPARATOR}`);
  }

  /**
   * Generate a wildcard pattern for namespace matching
   */
  static namespacePattern(namespace: CacheNamespace): string {
    return `${namespace}${this.SEPARATOR}*`;
  }

  /**
   * Hash a string using SHA-256
   */
  private static hashString(input: string): string {
    return createHash('sha256')
      .update(input, 'utf8')
      .digest('hex')
      .substring(0, 16); // Use first 16 characters for shorter keys
  }

  /**
   * Hash an object using SHA-256
   */
  private static hashObject(obj: Record<string, any>): string {
    const sortedKeys = Object.keys(obj).sort();
    const normalizedObj: Record<string, any> = {};
    
    for (const key of sortedKeys) {
      normalizedObj[key] = obj[key];
    }
    
    const jsonString = JSON.stringify(normalizedObj);
    return this.hashString(jsonString);
  }
}

/**
 * Cache TTL configurations for different data types
 */
export const CacheTTL = {
  // Search results - 1 hour
  SEARCH_RESULTS: 60 * 60 * 1000,
  
  // Person data - 24 hours
  PERSON_DATA: 24 * 60 * 60 * 1000,
  
  // Scraped content - 12 hours
  SCRAPED_CONTENT: 12 * 60 * 60 * 1000,
  
  // Google search results - 6 hours
  GOOGLE_SEARCH: 6 * 60 * 60 * 1000,
  
  // Platform data - 8 hours
  PLATFORM_DATA: 8 * 60 * 60 * 1000,
  
  // Session data - 2 hours
  SESSION_DATA: 2 * 60 * 60 * 1000,
  
  // Disambiguation results - 30 minutes
  DISAMBIGUATION: 30 * 60 * 1000
} as const;

/**
 * Cache size limits for different data types
 */
export const CacheLimits = {
  MAX_SEARCH_RESULTS: 500,
  MAX_PERSON_DATA: 200,
  MAX_SCRAPED_CONTENT: 1000,
  MAX_GOOGLE_SEARCH: 300,
  MAX_PLATFORM_DATA: 400,
  MAX_SESSION_DATA: 100,
  MAX_DISAMBIGUATION: 200
} as const;