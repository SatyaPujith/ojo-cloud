/**
 * Tests for PerformanceMonitor
 */

import { PerformanceMonitor } from '../performance-monitor';

describe('PerformanceMonitor', () => {
  let monitor: PerformanceMonitor;

  beforeEach(() => {
    monitor = new PerformanceMonitor(100); // Small history for testing
  });

  afterEach(() => {
    monitor.clearMetrics();
  });

  describe('Cache Performance Tracking', () => {
    test('should record cache hits', () => {
      monitor.recordCacheHit('search', 5);
      monitor.recordCacheHit('search', 3);
      
      const metrics = monitor.getMetrics('cache.get.duration');
      expect(metrics).toHaveLength(2);
      expect(metrics[0].tags?.namespace).toBe('search');
      expect(metrics[0].tags?.hit).toBe('true');
    });

    test('should record cache misses', () => {
      monitor.recordCacheMiss('person', 8);
      
      const metrics = monitor.getMetrics('cache.get.duration');
      expect(metrics).toHaveLength(1);
      expect(metrics[0].tags?.namespace).toBe('person');
      expect(metrics[0].tags?.hit).toBe('false');
    });

    test('should record cache operations', () => {
      monitor.recordCacheSet('search', 2);
      monitor.recordCacheDelete('person', 1);
      
      const setMetrics = monitor.getMetrics('cache.set.duration');
      const deleteMetrics = monitor.getMetrics('cache.delete.duration');
      
      expect(setMetrics).toHaveLength(1);
      expect(deleteMetrics).toHaveLength(1);
      expect(setMetrics[0].tags?.namespace).toBe('search');
      expect(deleteMetrics[0].tags?.namespace).toBe('person');
    });

    test('should generate cache metrics', () => {
      monitor.recordCacheHit('search', 5);
      monitor.recordCacheMiss('search', 8);
      monitor.recordCacheSet('search', 2);
      
      const cacheStats = {
        hits: 10,
        misses: 5,
        sets: 8,
        deletes: 2,
        evictions: 1,
        totalKeys: 50,
        memoryUsage: 1024
      };
      
      const metrics = monitor.getCacheMetrics(cacheStats, ['search', 'person']);
      
      expect(metrics.hitRatio).toBe(10 / 15); // 10 hits / (10 hits + 5 misses)
      expect(metrics.totalHits).toBe(10);
      expect(metrics.totalMisses).toBe(5);
      expect(metrics.memoryUsage).toBe(1024);
      expect(metrics.namespaceMetrics).toHaveProperty('search');
      expect(metrics.namespaceMetrics).toHaveProperty('person');
    });
  });

  describe('Data Fetch Performance Tracking', () => {
    test('should record data fetch operations', () => {
      const requestId = 'req123';
      
      monitor.recordDataFetchStart('linkedin', requestId);
      
      // Simulate some delay
      setTimeout(() => {
        monitor.recordDataFetchEnd('linkedin', requestId, true);
      }, 10);
      
      const startMetrics = monitor.getMetrics('data_fetch.start');
      expect(startMetrics).toHaveLength(1);
      expect(startMetrics[0].tags?.source).toBe('linkedin');
      expect(startMetrics[0].tags?.requestId).toBe(requestId);
    });

    test('should record fetch errors', () => {
      const requestId = 'req456';
      
      monitor.recordDataFetchStart('github', requestId);
      monitor.recordDataFetchEnd('github', requestId, false, 'Rate limited');
      
      const errorMetrics = monitor.getMetrics('data_fetch.error');
      expect(errorMetrics).toHaveLength(1);
      expect(errorMetrics[0].tags?.source).toBe('github');
      expect(errorMetrics[0].tags?.error).toBe('Rate limited');
    });

    test('should generate data fetch metrics', () => {
      // Simulate some fetch operations
      monitor.recordDataFetchStart('linkedin', 'req1');
      monitor.recordDataFetchEnd('linkedin', 'req1', true);
      
      monitor.recordDataFetchStart('linkedin', 'req2');
      monitor.recordDataFetchEnd('linkedin', 'req2', false, 'Timeout');
      
      monitor.recordDataFetchStart('github', 'req3');
      monitor.recordDataFetchEnd('github', 'req3', true);
      
      const metrics = monitor.getDataFetchMetrics(['linkedin', 'github']);
      
      expect(metrics.sourceMetrics.linkedin.totalRequests).toBe(2);
      expect(metrics.sourceMetrics.linkedin.successfulRequests).toBe(1);
      expect(metrics.sourceMetrics.linkedin.failedRequests).toBe(1);
      expect(metrics.sourceMetrics.linkedin.errorRate).toBe(0.5);
      
      expect(metrics.sourceMetrics.github.totalRequests).toBe(1);
      expect(metrics.sourceMetrics.github.successfulRequests).toBe(1);
      expect(metrics.sourceMetrics.github.failedRequests).toBe(0);
      expect(metrics.sourceMetrics.github.errorRate).toBe(0);
    });
  });

  describe('System Performance Tracking', () => {
    test('should track requests', () => {
      monitor.recordRequest();
      monitor.recordRequest();
      
      const systemMetrics = monitor.getSystemMetrics();
      expect(systemMetrics.activeConnections).toBe(2);
      expect(systemMetrics.requestsPerMinute).toBe(2);
      
      monitor.recordRequestEnd();
      monitor.recordRequestEnd();
      
      const updatedMetrics = monitor.getSystemMetrics();
      expect(updatedMetrics.activeConnections).toBe(0);
    });

    test('should calculate uptime', async () => {
      // Wait a bit to ensure uptime is greater than 0
      await new Promise(resolve => setTimeout(resolve, 10));
      
      const systemMetrics = monitor.getSystemMetrics();
      expect(systemMetrics.uptime).toBeGreaterThan(0);
      expect(systemMetrics.memoryUsage).toBeDefined();
      expect(systemMetrics.memoryUsage.heapUsed).toBeGreaterThan(0);
    });
  });

  describe('Performance Report Generation', () => {
    test('should generate comprehensive performance report', () => {
      // Add some test data
      monitor.recordCacheHit('search', 5);
      monitor.recordCacheMiss('search', 8);
      monitor.recordDataFetchStart('linkedin', 'req1');
      monitor.recordDataFetchEnd('linkedin', 'req1', true);
      monitor.recordRequest();
      
      const cacheStats = {
        hits: 10,
        misses: 5,
        sets: 8,
        deletes: 2,
        evictions: 1,
        totalKeys: 50,
        memoryUsage: 1024
      };
      
      const report = monitor.generateReport(
        cacheStats,
        ['linkedin', 'github'],
        ['search', 'person']
      );
      
      expect(report.timestamp).toBeDefined();
      expect(report.cache).toBeDefined();
      expect(report.dataFetch).toBeDefined();
      expect(report.system).toBeDefined();
      expect(report.recommendations).toBeInstanceOf(Array);
      
      expect(report.cache.hitRatio).toBe(10 / 15);
      expect(report.system.activeConnections).toBe(1);
    });

    test('should generate performance recommendations', () => {
      // Simulate poor performance
      monitor.recordCacheMiss('search', 15); // High response time
      monitor.recordCacheMiss('search', 20);
      
      const cacheStats = {
        hits: 1,
        misses: 10, // Low hit ratio
        sets: 8,
        deletes: 2,
        evictions: 1,
        totalKeys: 50,
        memoryUsage: 200 * 1024 * 1024 // High memory usage
      };
      
      const report = monitor.generateReport(
        cacheStats,
        ['linkedin'],
        ['search']
      );
      
      expect(report.recommendations.length).toBeGreaterThan(0);
      expect(report.recommendations.some(r => r.includes('hit ratio'))).toBe(true);
      expect(report.recommendations.some(r => r.includes('memory usage'))).toBe(true);
    });
  });

  describe('Metric Management', () => {
    test('should limit metric history', () => {
      // Add more metrics than the limit
      for (let i = 0; i < 150; i++) {
        monitor.recordCacheHit('search', i);
      }
      
      const metrics = monitor.getMetrics('cache.get.duration');
      expect(metrics.length).toBeLessThanOrEqual(100);
    });

    test('should export metrics', () => {
      monitor.recordCacheHit('search', 5);
      monitor.recordCacheMiss('person', 8);
      
      const exported = monitor.exportMetrics();
      expect(Object.keys(exported)).toContain('cache.get.duration');
      expect(exported['cache.get.duration']).toBeInstanceOf(Array);
      expect(exported['cache.get.duration'].length).toBe(2);
    });

    test('should clear all metrics', () => {
      monitor.recordCacheHit('search', 5);
      monitor.recordRequest();
      
      expect(monitor.getAllMetrics().size).toBeGreaterThan(0);
      
      monitor.clearMetrics();
      
      expect(monitor.getAllMetrics().size).toBe(0);
    });
  });
});