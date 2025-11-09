import { NextRequest, NextResponse } from 'next/server';
import { ScrapingErrorHandler } from '@/lib/scraping-error-handler';
import { ScrapingError, ScrapingErrorType } from '@/lib/web-scraping-types';

/**
 * API endpoint for comprehensive error handling and debugging
 * GET /api/scraping/error-handling - Get error handling status and configuration
 * POST /api/scraping/error-handling - Test error handling scenarios
 */

export async function GET() {
  try {
    const errorHandler = new ScrapingErrorHandler();
    const errorStats = errorHandler.getErrorStats();
    
    return NextResponse.json({
      success: true,
      data: {
        errorHandling: {
          enabled: true,
          errorStats,
          strategies: ['retry', 'degrade', 'fallback', 'skip']
        },
        configuration: {
          maxRetries: 3,
          retryDelay: 2000,
          enableFallbacks: true,
          enableGracefulDegradation: true
        }
      }
    });
  } catch (error) {
    console.error('Error handling status check failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'STATUS_CHECK_ERROR',
          message: error instanceof Error ? error.message : 'Failed to check error handling status'
        }
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, errorType, testScenario, url } = body;

    if (!action) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'MISSING_ACTION',
            message: 'Action parameter is required'
          }
        },
        { status: 400 }
      );
    }

    const errorHandler = new ScrapingErrorHandler();

    switch (action) {
      case 'test':
        // Test error handling with a simulated error
        const testError = ScrapingError.withRecovery(
          ScrapingErrorType.ANTI_SCRAPING_BLOCK,
          testScenario || 'Simulated test error',
          url || 'https://example.com'
        );
        
        const testResult = await errorHandler.handleError(testError);
        
        return NextResponse.json({
          success: true,
          data: {
            action: 'test',
            testScenario,
            result: testResult,
            handled: testResult.success,
            actionTaken: testResult.action
          }
        });

      case 'simulate':
        // Simulate specific error types
        let simulatedErrorType: ScrapingErrorType;
        let errorMessage: string;
        
        switch (errorType) {
          case 'rate_limit':
            simulatedErrorType = ScrapingErrorType.RATE_LIMITED;
            errorMessage = 'Rate limit exceeded';
            break;
          case 'timeout':
            simulatedErrorType = ScrapingErrorType.TIMEOUT;
            errorMessage = 'Request timeout';
            break;
          case 'network':
            simulatedErrorType = ScrapingErrorType.NETWORK_ERROR;
            errorMessage = 'Network error';
            break;
          case 'parsing':
            simulatedErrorType = ScrapingErrorType.PARSING_ERROR;
            errorMessage = 'Content parsing failed';
            break;
          case 'captcha':
            simulatedErrorType = ScrapingErrorType.CAPTCHA_DETECTED;
            errorMessage = 'CAPTCHA detected';
            break;
          case 'cloudflare':
            simulatedErrorType = ScrapingErrorType.CLOUDFLARE_PROTECTION;
            errorMessage = 'Cloudflare protection detected';
            break;
          default:
            simulatedErrorType = ScrapingErrorType.ANTI_SCRAPING_BLOCK;
            errorMessage = 'Unknown anti-scraping error';
        }

        const simulateError = ScrapingError.withRecovery(simulatedErrorType, errorMessage, url || 'https://example.com');
        const simulateResult = await errorHandler.handleError(simulateError);

        return NextResponse.json({
          success: true,
          data: {
            action: 'simulate',
            errorType,
            result: simulateResult,
            handled: simulateResult.success,
            actionTaken: simulateResult.action
          }
        });

      case 'reset':
        // Reset error statistics
        errorHandler.resetErrorStats();
        
        return NextResponse.json({
          success: true,
          data: {
            action: 'reset',
            message: 'Error statistics reset successfully'
          }
        });

      case 'analyze':
        // Analyze HTML content for anti-scraping measures
        const { html, responseStatus, responseHeaders } = body;
        
        if (!html) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: 'MISSING_HTML',
                message: 'HTML content is required for analysis'
              }
            },
            { status: 400 }
          );
        }

        const analysisResult = errorHandler.analyzeResponse(
          html,
          url || 'https://example.com',
          responseStatus,
          responseHeaders
        );

        return NextResponse.json({
          success: true,
          data: {
            action: 'analyze',
            hasAntiScraping: analysisResult !== null,
            detectedIssue: analysisResult ? {
              type: analysisResult.type,
              message: analysisResult.message,
              url: analysisResult.url
            } : null
          }
        });

      default:
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'INVALID_ACTION',
              message: `Action '${action}' is not supported. Use 'test', 'simulate', 'reset', or 'analyze'`
            }
          },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error('Error handling endpoint error:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'ENDPOINT_ERROR',
          message: error instanceof Error ? error.message : 'Error handling endpoint failed',
          retryable: true
        }
      },
      { status: 500 }
    );
  }
}