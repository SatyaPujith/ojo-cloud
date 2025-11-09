import { 
  ScrapingError, 
  ScrapingErrorType, 
  ErrorRecoveryResult,
  DegradedResponse 
} from './web-scraping-types';
import { ScrapingErrorHandler } from './scraping-error-handler';

/**
 * Comprehensive error handler that provides unified error handling
 * across all scraping operations with advanced recovery strategies
 */
export class ComprehensiveErrorHandler {
  private scrapingErrorHandler: ScrapingErrorHandler;
  private circuitBreakers: Map<string, CircuitBreaker> = new Map();
  private errorMetrics: Map<string, ErrorMetrics> = new Map();

  constructor() {
    this.scrapingErrorHandler = new ScrapingErrorHandler({
      enableGracefulDegradation: true,
      enableFallbacks: true,
      logErrors: true
    });
  }

  /**
   * Handle any scraping-related error with comprehensive recovery
   */
  async handleScrapingError(error: ScrapingError): Promise<ErrorRecoveryResult> {
    const domain = this.extractDomain(error.url || '');
    
    // Check circuit breaker status
    const circuitBreaker = this.getCircuitBreaker(domain);
    if (circuitBreaker.isOpen()) {
      return {
        success: true,
        action: 'skipped',
        data: {
          success: false,
          reason: 'Circuit breaker is open for this domain',
          fallbackAvailable: true,
          alternativeSources: this.getAlternativeSources(error.url || ''),
          retryAfter: circuitBreaker.getRetryAfter()
        }
      };
    }

    // Record error for metrics
    this.recordError(domain, error.type);

    // Handle with scraping error handler
    const result = await this.scrapingErrorHandler.handleError(error);

    // Update circuit breaker based on result
    if (result.success && (result.action === 'degraded' || result.action === 'skipped')) {
      circuitBreaker.recordSuccess();
    } else {
      circuitBreaker.recordFailure();
    }

    return result;
  }

  /**
   * Handle CAPTCHA scenarios with specific strategies
   */
  async handleCaptchaError(error: ScrapingError): Promise<ErrorRecoveryResult> {
    const degradedResponse: DegradedResponse = {
      success: false,
      reason: 'CAPTCHA protection detected - human verification required',
      fallbackAvailable: true,
      partialData: this.extractPartialDataFromError(error),
      alternativeSources: this.getCaptchaAlternatives(error.url || ''),
      retryAfter: 3600000 // 1 hour
    };

    return {
      success: true,
      action: 'degraded',
      data: degradedResponse
    };
  }

  /**
   * Handle anti-scraping blocks with adaptive strategies
   */
  async handleAntiScrapingBlock(error: ScrapingError): Promise<ErrorRecoveryResult> {
    const domain = this.extractDomain(error.url || '');
    const metrics = this.getErrorMetrics(domain);

    // If we've seen many anti-scraping blocks, suggest longer delays
    const retryAfter = metrics.antiScrapingBlocks > 3 ? 7200000 : 1800000; // 2 hours vs 30 minutes

    const degradedResponse: DegradedResponse = {
      success: false,
      reason: 'Anti-scraping protection detected',
      fallbackAvailable: true,
      alternativeSources: this.getAntiScrapingAlternatives(error.url || ''),
      retryAfter
    };

    return {
      success: true,
      action: 'degraded',
      data: degradedResponse
    };
  }

  /**
   * Handle rate limiting with intelligent backoff
   */
  async handleRateLimit(error: ScrapingError): Promise<ErrorRecoveryResult> {
    const domain = this.extractDomain(error.url || '');
    const metrics = this.getErrorMetrics(domain);
    
    // Exponential backoff based on rate limit frequency
    const baseDelay = 60000; // 1 minute
    const backoffMultiplier = Math.min(Math.pow(2, metrics.rateLimits), 32); // Max 32x
    const retryAfter = baseDelay * backoffMultiplier;

    const degradedResponse: DegradedResponse = {
      success: false,
      reason: `Rate limited - retry after ${Math.round(retryAfter / 60000)} minutes`,
      fallbackAvailable: true,
      alternativeSources: this.getAlternativeSources(error.url || ''),
      retryAfter
    };

    return {
      success: true,
      action: 'degraded',
      data: degradedResponse
    };
  }

  /**
   * Handle network errors with retry logic
   */
  async handleNetworkError(error: ScrapingError): Promise<ErrorRecoveryResult> {
    const attempt = error.context?.attempt || 1;
    const maxAttempts = 3;

    if (attempt < maxAttempts) {
      // Calculate exponential backoff delay
      const baseDelay = 2000; // 2 seconds
      const delay = baseDelay * Math.pow(2, attempt - 1);

      return {
        success: false,
        action: 'retried',
        error,
        nextAttemptDelay: Math.min(delay, 30000) // Cap at 30 seconds
      };
    }

    // Max retries reached, provide degraded response
    const degradedResponse: DegradedResponse = {
      success: false,
      reason: 'Network connectivity issues - max retries exceeded',
      fallbackAvailable: true,
      alternativeSources: this.getAlternativeSources(error.url || ''),
      retryAfter: 300000 // 5 minutes
    };

    return {
      success: true,
      action: 'degraded',
      data: degradedResponse
    };
  }

  /**
   * Get circuit breaker for domain
   */
  private getCircuitBreaker(domain: string): CircuitBreaker {
    if (!this.circuitBreakers.has(domain)) {
      this.circuitBreakers.set(domain, new CircuitBreaker({
        failureThreshold: 5,
        recoveryTimeout: 300000, // 5 minutes
        monitoringPeriod: 60000 // 1 minute
      }));
    }
    return this.circuitBreakers.get(domain)!;
  }

  /**
   * Get error metrics for domain
   */
  private getErrorMetrics(domain: string): ErrorMetrics {
    if (!this.errorMetrics.has(domain)) {
      this.errorMetrics.set(domain, {
        totalErrors: 0,
        captchaDetections: 0,
        antiScrapingBlocks: 0,
        rateLimits: 0,
        networkErrors: 0,
        lastErrorTime: new Date()
      });
    }
    return this.errorMetrics.get(domain)!;
  }

  /**
   * Record error for metrics tracking
   */
  private recordError(domain: string, errorType: ScrapingErrorType): void {
    const metrics = this.getErrorMetrics(domain);
    metrics.totalErrors++;
    metrics.lastErrorTime = new Date();

    switch (errorType) {
      case ScrapingErrorType.CAPTCHA_DETECTED:
        metrics.captchaDetections++;
        break;
      case ScrapingErrorType.ANTI_SCRAPING_BLOCK:
      case ScrapingErrorType.CLOUDFLARE_PROTECTION:
      case ScrapingErrorType.IP_BLOCKED:
        metrics.antiScrapingBlocks++;
        break;
      case ScrapingErrorType.RATE_LIMITED:
        metrics.rateLimits++;
        break;
      case ScrapingErrorType.NETWORK_ERROR:
      case ScrapingErrorType.TIMEOUT:
        metrics.networkErrors++;
        break;
    }
  }

  /**
   * Extract partial data from error context
   */
  private extractPartialDataFromError(error: ScrapingError): any {
    return this.scrapingErrorHandler['extractPartialData'](error);
  }

  /**
   * Get CAPTCHA-specific alternatives
   */
  private getCaptchaAlternatives(url: string): string[] {
    const alternatives = this.getAlternativeSources(url);
    
    // Add CAPTCHA-specific alternatives
    if (url.includes('linkedin.com')) {
      alternatives.unshift('LinkedIn public directory search', 'Professional network alternatives');
    } else if (url.includes('github.com')) {
      alternatives.unshift('GitHub API (no CAPTCHA)', 'Public repository search');
    }
    
    return alternatives;
  }

  /**
   * Get anti-scraping specific alternatives
   */
  private getAntiScrapingAlternatives(url: string): string[] {
    const alternatives = this.getAlternativeSources(url);
    
    // Add anti-scraping specific alternatives
    alternatives.unshift('Cached version search', 'Alternative data sources');
    
    return alternatives;
  }

  /**
   * Get general alternative sources
   */
  private getAlternativeSources(url: string): string[] {
    const domain = this.extractDomain(url);
    const alternatives: string[] = [];
    
    // Add search engines
    alternatives.push(`https://www.google.com/search?q=site:${domain}`);
    alternatives.push(`https://web.archive.org/web/*/${url}`);
    
    // Add platform-specific alternatives
    if (url.includes('linkedin.com')) {
      alternatives.push('Alternative professional networks', 'Company directory search');
    } else if (url.includes('github.com')) {
      alternatives.push('GitLab search', 'SourceForge search', 'Bitbucket search');
    } else if (url.includes('scholar.google.com')) {
      alternatives.push('ResearchGate', 'ORCID', 'Academia.edu', 'PubMed');
    }
    
    return alternatives;
  }

  /**
   * Extract domain from URL
   */
  private extractDomain(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return 'unknown';
    }
  }

  /**
   * Get comprehensive error statistics
   */
  getErrorStatistics(): Record<string, ErrorMetrics> {
    return Object.fromEntries(this.errorMetrics);
  }

  /**
   * Reset all error tracking
   */
  resetErrorTracking(): void {
    this.errorMetrics.clear();
    this.circuitBreakers.clear();
  }

  /**
   * Get circuit breaker status for domain
   */
  getCircuitBreakerStatus(domain: string): { isOpen: boolean; failureCount: number; lastFailureTime?: Date } {
    const circuitBreaker = this.circuitBreakers.get(domain);
    if (!circuitBreaker) {
      return { isOpen: false, failureCount: 0 };
    }
    
    return {
      isOpen: circuitBreaker.isOpen(),
      failureCount: circuitBreaker.getFailureCount(),
      lastFailureTime: circuitBreaker.getLastFailureTime()
    };
  }
}

/**
 * Circuit breaker implementation for domain-level failure management
 */
class CircuitBreaker {
  private failureCount = 0;
  private lastFailureTime?: Date;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  private config: CircuitBreakerConfig;

  constructor(config: CircuitBreakerConfig) {
    this.config = config;
  }

  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = new Date();
    
    if (this.failureCount >= this.config.failureThreshold) {
      this.state = 'OPEN';
    }
  }

  recordSuccess(): void {
    this.failureCount = 0;
    this.state = 'CLOSED';
    this.lastFailureTime = undefined;
  }

  isOpen(): boolean {
    if (this.state === 'CLOSED') {
      return false;
    }
    
    if (this.state === 'OPEN') {
      // Check if recovery timeout has passed
      if (this.lastFailureTime) {
        const timeSinceLastFailure = Date.now() - this.lastFailureTime.getTime();
        if (timeSinceLastFailure >= this.config.recoveryTimeout) {
          this.state = 'HALF_OPEN';
          return false;
        }
      }
      return true;
    }
    
    // HALF_OPEN state - allow one request to test
    return false;
  }

  getFailureCount(): number {
    return this.failureCount;
  }

  getLastFailureTime(): Date | undefined {
    return this.lastFailureTime;
  }

  getRetryAfter(): number {
    if (this.state === 'OPEN' && this.lastFailureTime) {
      const timeSinceLastFailure = Date.now() - this.lastFailureTime.getTime();
      return Math.max(0, this.config.recoveryTimeout - timeSinceLastFailure);
    }
    return 0;
  }
}

interface CircuitBreakerConfig {
  failureThreshold: number;
  recoveryTimeout: number;
  monitoringPeriod: number;
}

interface ErrorMetrics {
  totalErrors: number;
  captchaDetections: number;
  antiScrapingBlocks: number;
  rateLimits: number;
  networkErrors: number;
  lastErrorTime: Date;
}