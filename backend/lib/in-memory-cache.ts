/**
 * In-Memory Cache System
 * 
 * Provides Redis-like caching functionality with TTL-based expiration
 * for search results, person data, and other cached content.
 */

export interface CacheEntry<T = any> {
  value: T;
  expiresAt: number;
  createdAt: number;
  accessCount: number;
  lastAccessed: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  evictions: number;
  totalKeys: number;
  memoryUsage: number;
}

export interface CacheConfig {
  maxSize?: number;
  defaultTTL?: number;
  cleanupInterval?: number;
  enableStats?: boolean;
}

export class InMemoryCache {
  private cache = new Map<string, CacheEntry>();
  private stats: CacheStats = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    evictions: 0,
    totalKeys: 0,
    memoryUsage: 0
  };
  private cleanupTimer?: NodeJS.Timeout;
  private config: Required<CacheConfig>;

  constructor(config: CacheConfig = {}) {
    this.config = {
      maxSize: config.maxSize ?? 1000,
      defaultTTL: config.defaultTTL ?? 3600000, // 1 hour in ms
      cleanupInterval: config.cleanupInterval ?? 300000, // 5 minutes in ms
      enableStats: config.enableStats ?? true
    };

    // Start cleanup timer
    this.startCleanupTimer();
  }

  /**
   * Set a value in the cache with optional TTL
   */
  set<T>(key: string, value: T, ttlMs?: number): void {
    const now = Date.now();
    const ttl = ttlMs ?? this.config.defaultTTL;
    
    // Check if we need to evict entries due to size limit
    while (this.cache.size >= this.config.maxSize && !this.cache.has(key)) {
      this.evictLRU();
    }

    const entry: CacheEntry<T> = {
      value,
      expiresAt: now + ttl,
      createdAt: now,
      accessCount: 0,
      lastAccessed: now
    };

    this.cache.set(key, entry);
    
    if (this.config.enableStats) {
      this.stats.sets++;
      this.stats.totalKeys = this.cache.size;
      this.updateMemoryUsage();
    }
  }

  /**
   * Get a value from the cache
   */
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      if (this.config.enableStats) {
        this.stats.misses++;
      }
      return null;
    }

    const now = Date.now();
    
    // Check if entry has expired
    if (now > entry.expiresAt) {
      this.cache.delete(key);
      if (this.config.enableStats) {
        this.stats.misses++;
        this.stats.evictions++;
        this.stats.totalKeys = this.cache.size;
        this.updateMemoryUsage();
      }
      return null;
    }

    // Update access statistics
    entry.accessCount++;
    entry.lastAccessed = now;
    
    if (this.config.enableStats) {
      this.stats.hits++;
    }

    return entry.value as T;
  }

  /**
   * Check if a key exists and is not expired
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    const now = Date.now();
    if (now > entry.expiresAt) {
      this.cache.delete(key);
      if (this.config.enableStats) {
        this.stats.evictions++;
        this.stats.totalKeys = this.cache.size;
        this.updateMemoryUsage();
      }
      return false;
    }
    
    return true;
  }

  /**
   * Delete a key from the cache
   */
  delete(key: string): boolean {
    const deleted = this.cache.delete(key);
    
    if (deleted && this.config.enableStats) {
      this.stats.deletes++;
      this.stats.totalKeys = this.cache.size;
      this.updateMemoryUsage();
    }
    
    return deleted;
  }

  /**
   * Clear all entries from the cache
   */
  clear(): void {
    this.cache.clear();
    
    if (this.config.enableStats) {
      this.stats.totalKeys = 0;
      this.stats.memoryUsage = 0;
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * Get cache hit ratio
   */
  getHitRatio(): number {
    const total = this.stats.hits + this.stats.misses;
    return total === 0 ? 0 : this.stats.hits / total;
  }

  /**
   * Get all keys in the cache
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Get the number of entries in the cache
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Get TTL for a key in milliseconds
   */
  getTTL(key: string): number {
    const entry = this.cache.get(key);
    if (!entry) return -1;
    
    const now = Date.now();
    const ttl = entry.expiresAt - now;
    return ttl > 0 ? ttl : -1;
  }

  /**
   * Extend TTL for a key
   */
  extend(key: string, additionalTtlMs: number): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    entry.expiresAt += additionalTtlMs;
    return true;
  }

  /**
   * Cleanup expired entries
   */
  cleanup(): number {
    const now = Date.now();
    let evicted = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        evicted++;
      }
    }
    
    if (this.config.enableStats && evicted > 0) {
      this.stats.evictions += evicted;
      this.stats.totalKeys = this.cache.size;
      this.updateMemoryUsage();
    }
    
    return evicted;
  }

  /**
   * Destroy the cache and cleanup resources
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
    this.clear();
  }

  /**
   * Start the cleanup timer
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  /**
   * Evict least recently used entry
   */
  private evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }
    
    if (oldestKey) {
      this.cache.delete(oldestKey);
      if (this.config.enableStats) {
        this.stats.evictions++;
        this.stats.totalKeys = this.cache.size;
        this.updateMemoryUsage();
      }
    }
  }

  /**
   * Update memory usage estimation
   */
  private updateMemoryUsage(): void {
    // Rough estimation of memory usage
    let size = 0;
    for (const [key, entry] of this.cache.entries()) {
      size += key.length * 2; // UTF-16 characters
      size += JSON.stringify(entry.value).length * 2;
      size += 64; // Overhead for entry metadata
    }
    this.stats.memoryUsage = size;
  }
}

// Singleton instance for global use
export const globalCache = new InMemoryCache({
  maxSize: 1000,
  defaultTTL: 3600000, // 1 hour
  cleanupInterval: 300000, // 5 minutes
  enableStats: true
});