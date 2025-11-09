/**
 * Performance Monitoring System
 * 
 * Tracks cache performance, data fetching metrics, and system performance
 * for optimization and monitoring purposes.
 */

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  timestamp: number;
  tags?: Record<string, string>;
}

export interface CacheMetrics {
  hitRatio: number;
  totalHits: number;
  totalMisses: number;
  totalSets: number;
  totalDeletes: number;
  totalEvictions: number;
  memoryUsage: number;
  keyCount: number;
  averageResponseTime: number;
  namespaceMetrics: Record<string, NamespaceMetrics>;
}

export interface NamespaceMetrics {
  namespace: string;
  hitRatio: number;
  keyCount: number;
  memoryUsage: number;
  averageResponseTime: number;
}

export interface DataFetchMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  sourceMetrics: Record<string, SourceMetrics>;
  errorRates: Record<string, number>;
}

export interface SourceMetrics {
  source: string;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  errorRate: number;
  lastError?: string;
  lastErrorTime?: number;
}

export interface SystemMetrics {
  uptime: number;
  memoryUsage: NodeJS.MemoryUsage;
  cpuUsage?: number;
  activeConnections: number;
  requestsPerMinute: number;
}

export interface PerformanceReport {
  timestamp: number;
  cache: CacheMetrics;
  dataFetch: DataFetchMetrics;
  system: SystemMetrics;
  recommendations: string[];
}

export class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetric[]> = new Map();
  private cacheOperationTimes: Map<string, number[]> = new Map();
  private dataFetchTimes: Map<string, number[]> = new Map();
  private requestCounts: Map<string, number> = new Map();
  private errorCounts: Map<string, number> = new Map();
  private startTime: number = Date.now();
  private activeConnections: number = 0;
  private requestTimestamps: number[] = [];

  constructor(private maxMetricHistory: number = 1000) {}

  // Cache Performance Tracking
  recordCacheOperation(operation: string, namespace: string, duration: number, hit: boolean): void {
    const key = `cache_${operation}_${namespace}`;
    
    // Record operation time
    if (!this.cacheOperationTimes.has(key)) {
      this.cacheOperationTimes.set(key, []);
    }
    const times = this.cacheOperationTimes.get(key)!;
    times.push(duration);
    
    // Keep only recent measurements
    if (times.length > this.maxMetricHistory) {
      times.shift();
    }

    // Record metric
    this.recordMetric({
      name: `cache.${operation}.duration`,
      value: duration,
      unit: 'ms',
      timestamp: Date.now(),
      tags: { namespace, hit: hit.toString() }
    });
  }

  recordCacheHit(namespace: string, duration: number): void {
    this.recordCacheOperation('get', namespace, duration, true);
    this.incrementCounter(`cache_hits_${namespace}`);
  }

  recordCacheMiss(namespace: string, duration: number): void {
    this.recordCacheOperation('get', namespace, duration, false);
    this.incrementCounter(`cache_misses_${namespace}`);
  }

  recordCacheSet(namespace: string, duration: number): void {
    this.recordCacheOperation('set', namespace, duration, false);
    this.incrementCounter(`cache_sets_${namespace}`);
  }

  recordCacheDelete(namespace: string, duration: number): void {
    this.recordCacheOperation('delete', namespace, duration, false);
    this.incrementCounter(`cache_deletes_${namespace}`);
  }

  recordCacheEviction(namespace: string): void {
    this.incrementCounter(`cache_evictions_${namespace}`);
  }

  // Data Fetch Performance Tracking
  recordDataFetchStart(source: string, requestId: string): void {
    const key = `fetch_start_${source}_${requestId}`;
    this.recordMetric({
      name: 'data_fetch.start',
      value: Date.now(),
      unit: 'timestamp',
      timestamp: Date.now(),
      tags: { source, requestId }
    });
  }

  recordDataFetchEnd(source: string, requestId: string, success: boolean, error?: string): void {
    const startMetrics = this.getMetrics('data_fetch.start')
      .filter(m => m.tags?.source === source && m.tags?.requestId === requestId);
    
    if (startMetrics.length > 0) {
      const startTime = startMetrics[startMetrics.length - 1].value;
      const duration = Date.now() - startTime;
      
      // Record duration
      const key = `fetch_${source}`;
      if (!this.dataFetchTimes.has(key)) {
        this.dataFetchTimes.set(key, []);
      }
      const times = this.dataFetchTimes.get(key)!;
      times.push(duration);
      
      if (times.length > this.maxMetricHistory) {
        times.shift();
      }

      // Record metrics
      this.recordMetric({
        name: 'data_fetch.duration',
        value: duration,
        unit: 'ms',
        timestamp: Date.now(),
        tags: { source, success: success.toString(), requestId }
      });

      if (success) {
        this.incrementCounter(`fetch_success_${source}`);
      } else {
        this.incrementCounter(`fetch_error_${source}`);
        if (error) {
          this.recordMetric({
            name: 'data_fetch.error',
            value: 1,
            unit: 'count',
            timestamp: Date.now(),
            tags: { source, error, requestId }
          });
        }
      }
    }
  }

  // System Performance Tracking
  recordRequest(): void {
    this.activeConnections++;
    this.requestTimestamps.push(Date.now());
    
    // Keep only last minute of requests
    const oneMinuteAgo = Date.now() - 60000;
    this.requestTimestamps = this.requestTimestamps.filter(ts => ts > oneMinuteAgo);
  }

  recordRequestEnd(): void {
    this.activeConnections = Math.max(0, this.activeConnections - 1);
  }

  // Metric Recording and Retrieval
  recordMetric(metric: PerformanceMetric): void {
    if (!this.metrics.has(metric.name)) {
      this.metrics.set(metric.name, []);
    }
    
    const metricArray = this.metrics.get(metric.name)!;
    metricArray.push(metric);
    
    // Keep only recent metrics
    if (metricArray.length > this.maxMetricHistory) {
      metricArray.shift();
    }
  }

  getMetrics(name: string): PerformanceMetric[] {
    return this.metrics.get(name) || [];
  }

  getAllMetrics(): Map<string, PerformanceMetric[]> {
    return new Map(this.metrics);
  }

  // Counter Management
  private incrementCounter(key: string): void {
    this.requestCounts.set(key, (this.requestCounts.get(key) || 0) + 1);
  }

  private getCounter(key: string): number {
    return this.requestCounts.get(key) || 0;
  }

  // Cache Metrics Calculation
  getCacheMetrics(cacheStats: any, namespaces: string[]): CacheMetrics {
    const namespaceMetrics: Record<string, NamespaceMetrics> = {};
    
    for (const namespace of namespaces) {
      const hits = this.getCounter(`cache_hits_${namespace}`);
      const misses = this.getCounter(`cache_misses_${namespace}`);
      const total = hits + misses;
      const hitRatio = total > 0 ? hits / total : 0;
      
      const times = this.cacheOperationTimes.get(`cache_get_${namespace}`) || [];
      const avgResponseTime = times.length > 0 
        ? times.reduce((sum, time) => sum + time, 0) / times.length 
        : 0;

      namespaceMetrics[namespace] = {
        namespace,
        hitRatio,
        keyCount: 0, // Would need to be calculated from cache
        memoryUsage: 0, // Would need to be calculated from cache
        averageResponseTime: avgResponseTime
      };
    }

    const allTimes = Array.from(this.cacheOperationTimes.values()).flat();
    const averageResponseTime = allTimes.length > 0 
      ? allTimes.reduce((sum, time) => sum + time, 0) / allTimes.length 
      : 0;

    return {
      hitRatio: cacheStats.hits + cacheStats.misses > 0 
        ? cacheStats.hits / (cacheStats.hits + cacheStats.misses) 
        : 0,
      totalHits: cacheStats.hits,
      totalMisses: cacheStats.misses,
      totalSets: cacheStats.sets,
      totalDeletes: cacheStats.deletes,
      totalEvictions: cacheStats.evictions,
      memoryUsage: cacheStats.memoryUsage,
      keyCount: cacheStats.totalKeys,
      averageResponseTime,
      namespaceMetrics
    };
  }

  // Data Fetch Metrics Calculation
  getDataFetchMetrics(sources: string[]): DataFetchMetrics {
    const sourceMetrics: Record<string, SourceMetrics> = {};
    let totalRequests = 0;
    let successfulRequests = 0;
    let failedRequests = 0;
    let totalResponseTime = 0;
    let totalResponseCount = 0;

    for (const source of sources) {
      const success = this.getCounter(`fetch_success_${source}`);
      const failed = this.getCounter(`fetch_error_${source}`);
      const total = success + failed;
      
      const times = this.dataFetchTimes.get(`fetch_${source}`) || [];
      const avgResponseTime = times.length > 0 
        ? times.reduce((sum, time) => sum + time, 0) / times.length 
        : 0;

      const errorRate = total > 0 ? failed / total : 0;

      // Get last error
      const errorMetrics = this.getMetrics('data_fetch.error')
        .filter(m => m.tags?.source === source)
        .sort((a, b) => b.timestamp - a.timestamp);
      
      const lastError = errorMetrics.length > 0 ? errorMetrics[0] : null;

      sourceMetrics[source] = {
        source,
        totalRequests: total,
        successfulRequests: success,
        failedRequests: failed,
        averageResponseTime: avgResponseTime,
        errorRate,
        lastError: lastError?.tags?.error,
        lastErrorTime: lastError?.timestamp
      };

      totalRequests += total;
      successfulRequests += success;
      failedRequests += failed;
      totalResponseTime += avgResponseTime * times.length;
      totalResponseCount += times.length;
    }

    const averageResponseTime = totalResponseCount > 0 
      ? totalResponseTime / totalResponseCount 
      : 0;

    const errorRates: Record<string, number> = {};
    for (const source of sources) {
      const total = this.getCounter(`fetch_success_${source}`) + this.getCounter(`fetch_error_${source}`);
      const failed = this.getCounter(`fetch_error_${source}`);
      errorRates[source] = total > 0 ? failed / total : 0;
    }

    return {
      totalRequests,
      successfulRequests,
      failedRequests,
      averageResponseTime,
      sourceMetrics,
      errorRates
    };
  }

  // System Metrics Calculation
  getSystemMetrics(): SystemMetrics {
    return {
      uptime: Date.now() - this.startTime,
      memoryUsage: process.memoryUsage(),
      activeConnections: this.activeConnections,
      requestsPerMinute: this.requestTimestamps.length
    };
  }

  // Performance Report Generation
  generateReport(cacheStats: any, sources: string[], namespaces: string[]): PerformanceReport {
    const cache = this.getCacheMetrics(cacheStats, namespaces);
    const dataFetch = this.getDataFetchMetrics(sources);
    const system = this.getSystemMetrics();
    const recommendations = this.generateRecommendations(cache, dataFetch, system);

    return {
      timestamp: Date.now(),
      cache,
      dataFetch,
      system,
      recommendations
    };
  }

  // Performance Recommendations
  private generateRecommendations(
    cache: CacheMetrics, 
    dataFetch: DataFetchMetrics, 
    system: SystemMetrics
  ): string[] {
    const recommendations: string[] = [];

    // Cache recommendations
    if (cache.hitRatio < 0.7) {
      recommendations.push('Cache hit ratio is low. Consider increasing cache TTL or improving cache key strategies.');
    }

    if (cache.memoryUsage > 100 * 1024 * 1024) { // 100MB
      recommendations.push('Cache memory usage is high. Consider reducing cache size or implementing more aggressive eviction.');
    }

    if (cache.averageResponseTime > 10) { // 10ms
      recommendations.push('Cache response time is high. Consider optimizing cache operations or reducing cache size.');
    }

    // Data fetch recommendations
    if (dataFetch.averageResponseTime > 5000) { // 5 seconds
      recommendations.push('Data fetch response time is high. Consider implementing parallel fetching or caching strategies.');
    }

    const overallErrorRate = dataFetch.totalRequests > 0 
      ? dataFetch.failedRequests / dataFetch.totalRequests 
      : 0;
    
    if (overallErrorRate > 0.1) { // 10% error rate
      recommendations.push('Data fetch error rate is high. Consider implementing better error handling and retry mechanisms.');
    }

    // System recommendations
    if (system.memoryUsage.heapUsed > 500 * 1024 * 1024) { // 500MB
      recommendations.push('System memory usage is high. Consider optimizing memory usage or increasing available memory.');
    }

    if (system.requestsPerMinute > 1000) {
      recommendations.push('High request volume detected. Consider implementing rate limiting or load balancing.');
    }

    return recommendations;
  }

  // Cleanup and Reset
  clearMetrics(): void {
    this.metrics.clear();
    this.cacheOperationTimes.clear();
    this.dataFetchTimes.clear();
    this.requestCounts.clear();
    this.errorCounts.clear();
    this.requestTimestamps = [];
  }

  // Export metrics for external monitoring
  exportMetrics(): Record<string, any> {
    const exported: Record<string, any> = {};
    
    for (const [name, metrics] of this.metrics.entries()) {
      exported[name] = metrics.map(m => ({
        value: m.value,
        unit: m.unit,
        timestamp: m.timestamp,
        tags: m.tags
      }));
    }

    return exported;
  }
}

// Global performance monitor instance
export const performanceMonitor = new PerformanceMonitor(1000);