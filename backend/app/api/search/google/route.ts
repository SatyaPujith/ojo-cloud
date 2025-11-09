import { NextRequest, NextResponse } from 'next/server';
import { createGoogleSearchService } from '@/lib/google-search-api';
import { createSearchResultProcessor } from '@/lib/search-result-processor';

// ============================================================================
// Google Search API Endpoint
// ============================================================================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { personName, context, maxResults = 20 } = body;

    if (!personName || typeof personName !== 'string') {
      return NextResponse.json(
        { 
          success: false, 
          error: { 
            code: 'INVALID_INPUT', 
            message: 'Person name is required and must be a string' 
          } 
        },
        { status: 400 }
      );
    }

    // Check if Google Search API is configured
    if (!process.env.GOOGLE_SEARCH_API_KEY || !process.env.GOOGLE_SEARCH_ENGINE_ID) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Google Search API is not configured'
          }
        },
        { status: 503 }
      );
    }

    // Create services
    const searchService = createGoogleSearchService();
    const processor = createSearchResultProcessor();

    // Perform search
    const searchResults = await searchService.searchPerson(personName, context);

    // Process results for enhanced metadata and validation
    const processedResults = await processor.processBatch(searchResults, personName, context);

    // Filter and limit results
    const filteredResults = processor.filterResults(processedResults, 0.3, maxResults);

    // Get processing statistics
    const stats = processor.getProcessingStats(processedResults);

    // Get service status
    const serviceStatus = searchService.getStatus();

    return NextResponse.json({
      success: true,
      data: {
        results: filteredResults.map(result => ({
          url: result.originalResult.url,
          title: result.originalResult.title,
          snippet: result.originalResult.snippet,
          domain: result.originalResult.domain,
          platform: result.originalResult.platform,
          relevanceScore: result.originalResult.relevanceScore,
          credibilityScore: result.originalResult.credibilityScore,
          finalScore: result.finalScore,
          metadata: result.extractedMetadata,
          urlValidation: result.urlValidation,
          relevanceFactors: result.relevanceFactors,
        })),
        stats: {
          totalFound: searchResults.length,
          totalProcessed: stats.totalProcessed,
          totalReturned: filteredResults.length,
          averageScore: stats.averageScore,
          accessibleCount: stats.accessibleCount,
          errorCount: stats.errorCount,
          topDomains: stats.topDomains,
        },
        serviceStatus: {
          isHealthy: serviceStatus.isHealthy,
          rateLimit: serviceStatus.rateLimit,
          circuitBreaker: serviceStatus.circuitBreaker,
        },
      },
    });

  } catch (error) {
    console.error('Google Search API error:', error);

    // Handle specific error types
    if (error instanceof Error) {
      // Check if it's a rate limit or circuit breaker error
      if (error.message.includes('Rate limit exceeded')) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'RATE_LIMIT_EXCEEDED',
              message: 'Too many requests. Please try again later.',
              retryable: true,
            }
          },
          { status: 429 }
        );
      }

      if (error.message.includes('Circuit breaker is open')) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'SERVICE_TEMPORARILY_UNAVAILABLE',
              message: 'Service is temporarily unavailable. Please try again later.',
              retryable: true,
            }
          },
          { status: 503 }
        );
      }

      // Handle API configuration errors
      if (error.message.includes('Google Search API configuration is missing')) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'SERVICE_MISCONFIGURED',
              message: 'Search service is not properly configured',
              retryable: false,
            }
          },
          { status: 503 }
        );
      }
    }

    // Generic error response
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred while processing the search request',
          retryable: true,
        }
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    // Health check endpoint
    const searchParams = request.nextUrl.searchParams;
    const action = searchParams.get('action');

    if (action === 'status') {
      // Check if Google Search API is configured
      const isConfigured = !!(process.env.GOOGLE_SEARCH_API_KEY && process.env.GOOGLE_SEARCH_ENGINE_ID);
      
      if (!isConfigured) {
        return NextResponse.json({
          success: true,
          data: {
            configured: false,
            status: 'not_configured',
            message: 'Google Search API credentials are not configured'
          }
        });
      }

      // Get service status
      const searchService = createGoogleSearchService();
      const serviceStatus = searchService.getStatus();

      return NextResponse.json({
        success: true,
        data: {
          configured: true,
          status: serviceStatus.isHealthy ? 'healthy' : 'degraded',
          serviceStatus,
        }
      });
    }

    // Default response for GET requests
    return NextResponse.json({
      success: true,
      data: {
        message: 'Google Search API endpoint is available',
        endpoints: {
          search: 'POST /api/search/google',
          status: 'GET /api/search/google?action=status',
        },
        requiredEnvVars: [
          'GOOGLE_SEARCH_API_KEY',
          'GOOGLE_SEARCH_ENGINE_ID',
        ],
      }
    });

  } catch (error) {
    console.error('Google Search API status error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'STATUS_CHECK_FAILED',
          message: 'Failed to check service status',
        }
      },
      { status: 500 }
    );
  }
}