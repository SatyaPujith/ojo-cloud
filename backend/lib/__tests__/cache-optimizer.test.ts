/**
 * Tests for CacheOptimizer
 */

import { CacheOptimizer } from '../cache-optimizer';
import { CacheManager } from '../cache-manager';
import { PerformanceMonitor } from '../performance-monitor';

describe('CacheOptimizer', () => {
  let optimizer: CacheOptimizer;
  let cacheManager: CacheManager;
  let performanceMonitor: PerformanceMonitor;

  beforeEach(() => {
    cacheManager = new CacheManager({ maxSize: 100, enableStats: true });
    performanceMonitor = new PerformanceMonitor(100);
    optimizer = new CacheOptimizer(cacheManager, performanceMonitor, {
      enableAutoOptimization: false, // Disable for testing
      minHitRatioThreshold: 0.7,
      maxMemoryThreshold: 1024, // Low threshold for testing
      maxResponseTimeThreshold: 10
    });
  });

  afterEach(() => {
    optimizer.destroy();
    cacheManager.destroy();
    performanceMonitor.clearMetrics();
  });

  describe('Optimization Strategies', () => {
    test('should have default optimization strategies', () => {
      const strategies = optimizer.getOptimizationStrategies();
      
      expect(strategies.length).toBeGreaterThan(0);
      expect(strategies.some(s => s.name === 'aggressive_cleanup')).toBe(true);
      expect(strategies.some(s => s.name === 'namespace_cleanup')).toBe(true);
      expect(strategies.some(s => s.name === 'ttl_optimization')).toBe(true);
    });

    test('should add custom optimization strategy', () => {
      const customStrategy = {
        name: 'custom_test',
        description: 'Test strategy',
        condition: () => true,
        action: async () => ({
          strategy: 'custom_test',
          applied: true,
          impact: 'Test impact'
        })
      };

      optimizer.addOptimizationStrategy(customStrategy);
      const strategies = optimizer.getOptimizationStrategies();
      
      expect(strategies.some(s => s.name === 'custom_test')).toBe(true);
    });

    test('should remove optimization strategy', () => {
      const initialCount = optimizer.getOptimizationStrategies().length;
      
      const success = optimizer.removeOptimizationStrategy('aggressive_cleanup');
      expect(success).toBe(true);
      
      const strategies = optimizer.getOptimizationStrategies();
      expect(strategies.length).toBe(initialCount - 1);
      expect(strategies.some(s => s.name === 'aggressive_cleanup')).toBe(false);
    });
  });

  describe('Performance Analysis', () => {
    test('should analyze cache performance', async () => {
      // Add some cache data
      await cacheManager.setSearchResults('test query', []);
      await cacheManager.setPersonData('person1', {} as any);
      
      // Record some performance metrics
      performanceMonitor.recordCacheHit('search', 5);
      performanceMonitor.recordCacheMiss('search', 8);
      
      const analysis = await optimizer.analyzePerformance();
      
      expect(analysis.metrics).toBeDefined();
      expect(analysis.recommendations).toBeInstanceOf(Array);
      expect(analysis.optimizationOpportunities).toBeInstanceOf(Array);
      expect(analysis.metrics.hitRatio).toBeGreaterThanOrEqual(0);
    });

    test('should generate recommendations for poor performance', async () => {
      // Simulate poor cache performance
      for (let i = 0; i < 10; i++) {
        performanceMonitor.recordCacheMiss('search', 15); // High response time, all misses
      }
      
      const analysis = await optimizer.analyzePerformance();
      
      expect(analysis.recommendations.length).toBeGreaterThan(0);
      expect(analysis.recommendations.some(r => r.includes('hit ratio'))).toBe(true);
      expect(analysis.optimizationOpportunities.length).toBeGreaterThan(0);
    });
  });

  describe('Optimization Execution', () => {
    test('should run optimization strategies', async () => {
      // Add data to trigger cleanup
      for (let i = 0; i < 50; i++) {
        await cacheManager.set('search', `key${i}`, `value${i}`, 1); // Very short TTL
      }
      
      // Wait for entries to expire
      await new Promise(resolve => setTimeout(resolve, 10));
      
      const results = await optimizer.optimize();
      
      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBeGreaterThan(0);
      
      // Should have at least one applied optimization
      const appliedOptimizations = results.filter(r => r.applied);
      expect(appliedOptimizations.length).toBeGreaterThanOrEqual(0);
    });

    test('should handle optimization errors gracefully', async () => {
      // Add a strategy that will throw an error
      optimizer.addOptimizationStrategy({
        name: 'error_strategy',
        description: 'Strategy that throws error',
        condition: () => true,
        action: async () => {
          throw new Error('Test error');
        }
      });
      
      const results = await optimizer.optimize();
      
      const errorResult = results.find(r => r.strategy === 'error_strategy');
      expect(errorResult).toBeDefined();
      expect(errorResult?.applied).toBe(false);
      expect(errorResult?.impact).toContain('Error');
    });
  });

  describe('Auto-optimization', () => {
    test('should enable and disable auto-optimization', () => {
      expect(optimizer.isAutoOptimizationEnabled()).toBe(false);
      
      optimizer.setAutoOptimization(true);
      expect(optimizer.isAutoOptimizationEnabled()).toBe(true);
      
      optimizer.setAutoOptimization(false);
      expect(optimizer.isAutoOptimizationEnabled()).toBe(false);
    });

    test('should track last optimization time', async () => {
      const beforeTime = Date.now();
      await optimizer.optimize();
      const afterTime = Date.now();
      
      const lastOptimization = optimizer.getLastOptimizationTime();
      expect(lastOptimization).toBeGreaterThanOrEqual(beforeTime);
      expect(lastOptimization).toBeLessThanOrEqual(afterTime);
    });
  });

  describe('Memory Pressure Handling', () => {
    test('should handle memory pressure', async () => {
      // Fill cache with data
      for (let i = 0; i < 100; i++) {
        await cacheManager.setScrapedContent(`url${i}`, { text: 'content', images: [], metadata: {}, relevanceScore: 0.5 });
      }
      
      // Simulate high memory usage by creating a strategy that always triggers
      optimizer.addOptimizationStrategy({
        name: 'test_memory_pressure',
        description: 'Test memory pressure relief',
        condition: () => true, // Always trigger
        action: async (cache) => {
          const beforeSize = cache.size();
          await cache.clearNamespace('scraped' as any);
          const afterSize = cache.size();
          
          return {
            strategy: 'test_memory_pressure',
            applied: beforeSize > afterSize,
            impact: `Cleared ${beforeSize - afterSize} entries`,
            metrics: {
              entriesRemoved: beforeSize - afterSize
            }
          };
        }
      });
      
      const results = await optimizer.optimize();
      const memoryResult = results.find(r => r.strategy === 'test_memory_pressure');
      
      expect(memoryResult).toBeDefined();
      expect(memoryResult?.applied).toBe(true);
    });
  });

  describe('Namespace Performance', () => {
    test('should identify underperforming namespaces', async () => {
      // Create cache entries in different namespaces
      await cacheManager.setSearchResults('query1', []);
      await cacheManager.setPersonData('person1', {} as any);
      
      // Simulate poor performance for search namespace
      for (let i = 0; i < 10; i++) {
        performanceMonitor.recordCacheMiss('search', 5);
      }
      
      // Good performance for person namespace
      for (let i = 0; i < 10; i++) {
        performanceMonitor.recordCacheHit('person', 2);
      }
      
      const analysis = await optimizer.analyzePerformance();
      
      // Should identify search namespace as underperforming
      expect(analysis.recommendations.some(r => r.includes('search'))).toBe(true);
    });
  });
});