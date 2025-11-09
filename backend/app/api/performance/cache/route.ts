/**
 * Cache Performance Monitoring API
 * 
 * Provides endpoints for monitoring cache performance and triggering optimizations.
 */

import { NextRequest, NextResponse } from 'next/server';
import { cacheManager } from '@/lib/cache-manager';
import { performanceMonitor } from '@/lib/performance-monitor';
import { cacheOptimizer } from '@/lib/cache-optimizer';
import { CacheNamespace } from '@/lib/cache-keys';

// GET /api/performance/cache - Get cache performance metrics
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || 'metrics';

    switch (action) {
      case 'metrics': {
        const cacheStats = cacheManager.getStats();
        const namespaces = Object.values(CacheNamespace);
        const sources = ['linkedin', 'github', 'google', 'twitter', 'instagram'];
        
        const report = performanceMonitor.generateReport(cacheStats, sources, namespaces);
        
        return NextResponse.json({
          success: true,
          data: report
        });
      }

      case 'analysis': {
        const analysis = await cacheOptimizer.analyzePerformance();
        
        return NextResponse.json({
          success: true,
          data: analysis
        });
      }

      case 'strategies': {
        const strategies = cacheOptimizer.getOptimizationStrategies().map(s => ({
          name: s.name,
          description: s.description
        }));
        
        return NextResponse.json({
          success: true,
          data: {
            strategies,
            autoOptimizationEnabled: cacheOptimizer.isAutoOptimizationEnabled(),
            lastOptimization: cacheOptimizer.getLastOptimizationTime()
          }
        });
      }

      case 'stats': {
        const stats = cacheManager.getStats();
        const hitRatio = cacheManager.getHitRatio();
        const memoryUsage = cacheManager.getMemoryUsage();
        const size = cacheManager.size();
        
        return NextResponse.json({
          success: true,
          data: {
            ...stats,
            hitRatio,
            memoryUsage,
            size,
            timestamp: Date.now()
          }
        });
      }

      default:
        return NextResponse.json({
          success: false,
          error: {
            code: 'INVALID_ACTION',
            message: 'Invalid action specified'
          }
        }, { status: 400 });
    }
  } catch (error) {
    console.error('Error retrieving cache performance data:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to retrieve cache performance data'
      }
    }, { status: 500 });
  }
}

// POST /api/performance/cache - Trigger cache operations
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    if (!action) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'MISSING_PARAMETER',
          message: 'Action parameter is required'
        }
      }, { status: 400 });
    }

    switch (action) {
      case 'optimize': {
        const results = await cacheOptimizer.optimize();
        
        return NextResponse.json({
          success: true,
          data: {
            optimizationsApplied: results.filter(r => r.applied).length,
            totalOptimizations: results.length,
            results
          }
        });
      }

      case 'cleanup': {
        const cleaned = cacheManager.cleanup();
        
        return NextResponse.json({
          success: true,
          data: {
            entriesRemoved: cleaned,
            message: `Cleaned up ${cleaned} expired entries`
          }
        });
      }

      case 'clear': {
        const body = await request.json().catch(() => ({}));
        const { namespace } = body;
        
        if (namespace) {
          if (!Object.values(CacheNamespace).includes(namespace)) {
            return NextResponse.json({
              success: false,
              error: {
                code: 'INVALID_NAMESPACE',
                message: 'Invalid cache namespace'
              }
            }, { status: 400 });
          }
          
          const cleared = await cacheManager.clearNamespace(namespace);
          
          return NextResponse.json({
            success: true,
            data: {
              entriesRemoved: cleared,
              namespace,
              message: `Cleared ${cleared} entries from ${namespace} namespace`
            }
          });
        } else {
          cacheManager.clear();
          
          return NextResponse.json({
            success: true,
            data: {
              message: 'All cache entries cleared'
            }
          });
        }
      }

      case 'record_hit': {
        const body = await request.json();
        const { namespace, duration } = body;
        
        if (!namespace || typeof duration !== 'number') {
          return NextResponse.json({
            success: false,
            error: {
              code: 'INVALID_PARAMETERS',
              message: 'Namespace and duration are required'
            }
          }, { status: 400 });
        }
        
        performanceMonitor.recordCacheHit(namespace, duration);
        
        return NextResponse.json({
          success: true,
          data: {
            message: 'Cache hit recorded'
          }
        });
      }

      case 'record_miss': {
        const body = await request.json();
        const { namespace, duration } = body;
        
        if (!namespace || typeof duration !== 'number') {
          return NextResponse.json({
            success: false,
            error: {
              code: 'INVALID_PARAMETERS',
              message: 'Namespace and duration are required'
            }
          }, { status: 400 });
        }
        
        performanceMonitor.recordCacheMiss(namespace, duration);
        
        return NextResponse.json({
          success: true,
          data: {
            message: 'Cache miss recorded'
          }
        });
      }

      default:
        return NextResponse.json({
          success: false,
          error: {
            code: 'INVALID_ACTION',
            message: 'Invalid action specified'
          }
        }, { status: 400 });
    }
  } catch (error) {
    console.error('Error performing cache operation:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to perform cache operation'
      }
    }, { status: 500 });
  }
}

// PUT /api/performance/cache - Update cache configuration
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { autoOptimization } = body;

    if (typeof autoOptimization === 'boolean') {
      cacheOptimizer.setAutoOptimization(autoOptimization);
      
      return NextResponse.json({
        success: true,
        data: {
          autoOptimizationEnabled: autoOptimization,
          message: `Auto-optimization ${autoOptimization ? 'enabled' : 'disabled'}`
        }
      });
    }

    return NextResponse.json({
      success: false,
      error: {
        code: 'INVALID_PARAMETERS',
        message: 'Invalid configuration parameters'
      }
    }, { status: 400 });
  } catch (error) {
    console.error('Error updating cache configuration:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to update cache configuration'
      }
    }, { status: 500 });
  }
}