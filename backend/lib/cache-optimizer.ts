/**
 * Cache Optimization System
 * 
 * Provides intelligent cache optimization strategies based on usage patterns
 * and performance metrics.
 */

import { CacheManager } from './cache-manager';
import { PerformanceMonitor, CacheMetrics } from './performance-monitor';
import { CacheNamespace, CacheTTL } from './cache-keys';

export interface OptimizationStrategy {
  name: string;
  description: string;
  condition: (metrics: CacheMetrics) => boolean;
  action: (cacheManager: CacheManager) => Promise<OptimizationResult>;
}

export interface OptimizationResult {
  strategy: string;
  applied: boolean;
  impact: string;
  metrics?: Record<string, number>;
}

export interface CacheOptimizationConfig {
  enableAutoOptimization?: boolean;
  optimizationInterval?: number;
  minHitRatioThreshold?: number;
  maxMemoryThreshold?: number;
  maxResponseTimeThreshold?: number;
}

export class CacheOptimizer {
  private strategies: OptimizationStrategy[] = [];
  private optimizationTimer?: NodeJS.Timeout;
  private config: Required<CacheOptimizationConfig>;
  private lastOptimization: number = 0;

  constructor(
    private cacheManager: CacheManager,
    private performanceMonitor: PerformanceMonitor,
    config: CacheOptimizationConfig = {}
  ) {
    this.config = {
      enableAutoOptimization: config.enableAutoOptimization ?? true,
      optimizationInterval: config.optimizationInterval ?? 300000, // 5 minutes
      minHitRatioThreshold: config.minHitRatioThreshold ?? 0.7,
      maxMemoryThreshold: config.maxMemoryThreshold ?? 100 * 1024 * 1024, // 100MB
      maxResponseTimeThreshold: config.maxResponseTimeThreshold ?? 10 // 10ms
    };

    this.initializeStrategies();
    
    if (this.config.enableAutoOptimization) {
      this.startOptimizationTimer();
    }
  }

  private initializeStrategies(): void {
    this.strategies = [
      {
        name: 'aggressive_cleanup',
        description: 'Perform aggressive cleanup of expired entries when memory usage is high',
        condition: (metrics) => metrics.memoryUsage > this.config.maxMemoryThreshold,
        action: async (cacheManager) => {
          const beforeSize = cacheManager.size();
          const beforeMemory = cacheManager.getMemoryUsage();
          
          const cleaned = cacheManager.cleanup();
          
          const afterSize = cacheManager.size();
          const afterMemory = cacheManager.getMemoryUsage();
          
          return {
            strategy: 'aggressive_cleanup',
            applied: cleaned > 0,
            impact: `Cleaned ${cleaned} expired entries, reduced size from ${beforeSize} to ${afterSize}`,
            metrics: {
              entriesRemoved: cleaned,
              memorySaved: beforeMemory - afterMemory,
              sizeBefore: beforeSize,
              sizeAfter: afterSize
            }
          };
        }
      },

      {
        name: 'namespace_cleanup',
        description: 'Clear underperforming namespaces with low hit ratios',
        condition: (metrics) => {
          return Object.values(metrics.namespaceMetrics).some(ns => ns.hitRatio < 0.3);
        },
        action: async (cacheManager) => {
          const results: string[] = [];
          let totalCleared = 0;
          
          const cacheMetrics = this.performanceMonitor.getCacheMetrics(
            cacheManager.getStats(),
            Object.values(CacheNamespace)
          );
          
          for (const [namespace, nsMetrics] of Object.entries(cacheMetrics.namespaceMetrics)) {
            if (nsMetrics.hitRatio < 0.3 && nsMetrics.keyCount > 10) {
              const cleared = await cacheManager.clearNamespace(namespace as CacheNamespace);
              totalCleared += cleared;
              results.push(`Cleared ${cleared} entries from ${namespace} (hit ratio: ${nsMetrics.hitRatio.toFixed(2)})`);
            }
          }
          
          return {
            strategy: 'namespace_cleanup',
            applied: totalCleared > 0,
            impact: results.join('; '),
            metrics: {
              namespacesCleared: results.length,
              totalEntriesRemoved: totalCleared
            }
          };
        }
      },

      {
        name: 'ttl_optimization',
        description: 'Adjust TTL values based on access patterns',
        condition: (metrics) => metrics.hitRatio < this.config.minHitRatioThreshold,
        action: async (cacheManager) => {
          // This is a conceptual optimization - in practice, you'd need to track
          // access patterns and adjust TTL values accordingly
          const suggestions: string[] = [];
          
          const cacheMetrics = this.performanceMonitor.getCacheMetrics(
            cacheManager.getStats(),
            Object.values(CacheNamespace)
          );
          
          for (const [namespace, nsMetrics] of Object.entries(cacheMetrics.namespaceMetrics)) {
            if (nsMetrics.hitRatio < 0.5) {
              suggestions.push(`Consider increasing TTL for ${namespace} namespace`);
            } else if (nsMetrics.hitRatio > 0.9 && nsMetrics.averageResponseTime > 5) {
              suggestions.push(`Consider decreasing TTL for ${namespace} namespace to reduce memory usage`);
            }
          }
          
          return {
            strategy: 'ttl_optimization',
            applied: suggestions.length > 0,
            impact: suggestions.join('; '),
            metrics: {
              suggestionsGenerated: suggestions.length
            }
          };
        }
      },

      {
        name: 'preemptive_warming',
        description: 'Identify frequently accessed keys that could benefit from preemptive cache warming',
        condition: (metrics) => metrics.hitRatio > 0.8 && metrics.averageResponseTime < 5,
        action: async (cacheManager) => {
          // This would analyze access patterns and suggest cache warming strategies
          const stats = cacheManager.getStats();
          
          if (stats.hits > 1000 && cacheManager.getHitRatio() > 0.8) {
            return {
              strategy: 'preemptive_warming',
              applied: true,
              impact: 'Cache is performing well - consider implementing preemptive warming for critical data',
              metrics: {
                currentHitRatio: cacheManager.getHitRatio(),
                totalHits: stats.hits
              }
            };
          }
          
          return {
            strategy: 'preemptive_warming',
            applied: false,
            impact: 'Cache performance does not warrant preemptive warming at this time'
          };
        }
      },

      {
        name: 'memory_pressure_relief',
        description: 'Reduce cache size when under memory pressure',
        condition: (metrics) => {
          const memoryUsage = process.memoryUsage();
          return memoryUsage.heapUsed > 400 * 1024 * 1024; // 400MB
        },
        action: async (cacheManager) => {
          const beforeSize = cacheManager.size();
          const beforeMemory = cacheManager.getMemoryUsage();
          
          // Clear least important namespaces first
          const lowPriorityNamespaces = [
            CacheNamespace.SCRAPED_CONTENT,
            CacheNamespace.GOOGLE_SEARCH,
            CacheNamespace.DISAMBIGUATION
          ];
          
          let totalCleared = 0;
          for (const namespace of lowPriorityNamespaces) {
            const cleared = await cacheManager.clearNamespace(namespace);
            totalCleared += cleared;
            
            // Check if we've freed enough memory
            if (cacheManager.getMemoryUsage() < beforeMemory * 0.7) {
              break;
            }
          }
          
          const afterSize = cacheManager.size();
          const afterMemory = cacheManager.getMemoryUsage();
          
          return {
            strategy: 'memory_pressure_relief',
            applied: totalCleared > 0,
            impact: `Cleared ${totalCleared} entries to relieve memory pressure`,
            metrics: {
              entriesRemoved: totalCleared,
              memorySaved: beforeMemory - afterMemory,
              sizeBefore: beforeSize,
              sizeAfter: afterSize
            }
          };
        }
      }
    ];
  }

  async optimize(): Promise<OptimizationResult[]> {
    const cacheStats = this.cacheManager.getStats();
    const cacheMetrics = this.performanceMonitor.getCacheMetrics(
      cacheStats,
      Object.values(CacheNamespace)
    );

    const results: OptimizationResult[] = [];

    for (const strategy of this.strategies) {
      try {
        if (strategy.condition(cacheMetrics)) {
          const result = await strategy.action(this.cacheManager);
          results.push(result);
          
          // Log optimization action
          console.log(`Cache optimization applied: ${strategy.name} - ${result.impact}`);
        }
      } catch (error) {
        console.error(`Error applying optimization strategy ${strategy.name}:`, error);
        results.push({
          strategy: strategy.name,
          applied: false,
          impact: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
        });
      }
    }

    this.lastOptimization = Date.now();
    return results;
  }

  async analyzePerformance(): Promise<{
    metrics: CacheMetrics;
    recommendations: string[];
    optimizationOpportunities: string[];
  }> {
    const cacheStats = this.cacheManager.getStats();
    const metrics = this.performanceMonitor.getCacheMetrics(
      cacheStats,
      Object.values(CacheNamespace)
    );

    const recommendations: string[] = [];
    const optimizationOpportunities: string[] = [];

    // Analyze hit ratio
    if (metrics.hitRatio < 0.5) {
      recommendations.push('Cache hit ratio is very low. Consider reviewing cache key strategies and TTL values.');
      optimizationOpportunities.push('Implement cache warming for frequently accessed data');
    } else if (metrics.hitRatio < 0.7) {
      recommendations.push('Cache hit ratio could be improved. Consider increasing TTL for stable data.');
    }

    // Analyze memory usage
    if (metrics.memoryUsage > this.config.maxMemoryThreshold) {
      recommendations.push('Cache memory usage is high. Consider implementing more aggressive eviction policies.');
      optimizationOpportunities.push('Clear underperforming cache namespaces');
    }

    // Analyze response time
    if (metrics.averageResponseTime > this.config.maxResponseTimeThreshold) {
      recommendations.push('Cache response time is high. Consider optimizing cache operations or reducing cache size.');
      optimizationOpportunities.push('Implement cache partitioning or sharding');
    }

    // Analyze namespace performance
    for (const [namespace, nsMetrics] of Object.entries(metrics.namespaceMetrics)) {
      if (nsMetrics.hitRatio < 0.3) {
        recommendations.push(`Namespace ${namespace} has very low hit ratio (${nsMetrics.hitRatio.toFixed(2)}). Consider reviewing its usage.`);
        optimizationOpportunities.push(`Clear or optimize ${namespace} namespace`);
      }
    }

    // Analyze eviction rate
    if (metrics.totalEvictions > metrics.totalSets * 0.1) {
      recommendations.push('High eviction rate detected. Consider increasing cache size or optimizing TTL values.');
      optimizationOpportunities.push('Implement LRU optimization or increase cache capacity');
    }

    return {
      metrics,
      recommendations,
      optimizationOpportunities
    };
  }

  getOptimizationStrategies(): OptimizationStrategy[] {
    return [...this.strategies];
  }

  addOptimizationStrategy(strategy: OptimizationStrategy): void {
    this.strategies.push(strategy);
  }

  removeOptimizationStrategy(name: string): boolean {
    const index = this.strategies.findIndex(s => s.name === name);
    if (index >= 0) {
      this.strategies.splice(index, 1);
      return true;
    }
    return false;
  }

  private startOptimizationTimer(): void {
    this.optimizationTimer = setInterval(async () => {
      try {
        await this.optimize();
      } catch (error) {
        console.error('Error during automatic cache optimization:', error);
      }
    }, this.config.optimizationInterval);
  }

  destroy(): void {
    if (this.optimizationTimer) {
      clearInterval(this.optimizationTimer);
      this.optimizationTimer = undefined;
    }
  }

  getLastOptimizationTime(): number {
    return this.lastOptimization;
  }

  isAutoOptimizationEnabled(): boolean {
    return this.config.enableAutoOptimization;
  }

  setAutoOptimization(enabled: boolean): void {
    this.config.enableAutoOptimization = enabled;
    
    if (enabled && !this.optimizationTimer) {
      this.startOptimizationTimer();
    } else if (!enabled && this.optimizationTimer) {
      clearInterval(this.optimizationTimer);
      this.optimizationTimer = undefined;
    }
  }
}

// Global cache optimizer instance
export const cacheOptimizer = new CacheOptimizer(
  new CacheManager(),
  new PerformanceMonitor(),
  {
    enableAutoOptimization: true,
    optimizationInterval: 300000, // 5 minutes
    minHitRatioThreshold: 0.7,
    maxMemoryThreshold: 100 * 1024 * 1024, // 100MB
    maxResponseTimeThreshold: 10 // 10ms
  }
);