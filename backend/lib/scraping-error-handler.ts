import { 
  ScrapingError, 
  ScrapingErrorType, 
  ScrapingErrorContext,
  ErrorRecoveryStrategy,
  ErrorRecoveryResult,
  DegradedResponse,
  ErrorHandlingConfig,
  AntiScrapingPatterns,
  DEFAULT_ANTI_SCRAPING_PATTERNS
} from './web-scraping-types';

/**
 * Comprehensive error handler for web scraping failures
 * Handles anti-scraping blocks, CAPTCHA scenarios, and implements graceful degradation
 */
export class ScrapingErrorHandler {
  private config: ErrorHandlingConfig;
  private patterns: AntiScrapingPatterns;
  private errorStats: Map<string, { count: number; lastSeen: Date }> = new Map();

  constructor(
    config?: Partial<ErrorHandlingConfig>,
    customPatterns?: Partial<AntiScrapingPatterns>
  ) {
    this.config = {
      maxRetries: 3,
      retryDelay: 2000,
      enableFallbacks: true,
      enableGracefulDegradation: true,
      logErrors: true,
      notifyOnCriticalErrors: false,
      ...config
    };

    this.patterns = {
      ...DEFAULT_ANTI_SCRAPING_PATTERNS,
      ...customPatterns
    };
  }

  /**
   * Analyze response content and detect anti-scraping measures
   */
  analyzeResponse(
    html: string, 
    url: string, 
    responseStatus?: number, 
    responseHeaders?: Record<string, string>
  ): ScrapingError | null {
    const lowerHtml = html.toLowerCase();
    const context: ScrapingErrorContext = {
      url,
      attempt: 1,
      timestamp: new Date(),
      responseStatus,
      responseHeaders,
      htmlSnippet: html.substring(0, 500)
    };

    // Check for CAPTCHA
    for (const indicator of this.patterns.captchaIndicators) {
      if (lowerHtml.includes(indicator.toLowerCase())) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.CAPTCHA_DETECTED,
          `CAPTCHA detected: ${indicator}`,
          url,
          context
        );
      }
    }

    // Check for Cloudflare protection
    for (const indicator of this.patterns.cloudflareIndicators) {
      if (lowerHtml.includes(indicator.toLowerCase())) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.CLOUDFLARE_PROTECTION,
          `Cloudflare protection detected: ${indicator}`,
          url,
          context
        );
      }
    }

    // Check for IP blocking
    for (const indicator of this.patterns.ipBlockIndicators) {
      if (lowerHtml.includes(indicator.toLowerCase())) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.IP_BLOCKED,
          `IP blocked: ${indicator}`,
          url,
          context
        );
      }
    }

    // Check for JavaScript requirements
    for (const indicator of this.patterns.jsRequiredIndicators) {
      if (lowerHtml.includes(indicator.toLowerCase())) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.JAVASCRIPT_REQUIRED,
          `JavaScript required: ${indicator}`,
          url,
          context
        );
      }
    }

    // Check for authentication requirements
    for (const indicator of this.patterns.authRequiredIndicators) {
      if (lowerHtml.includes(indicator.toLowerCase())) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.AUTHENTICATION_REQUIRED,
          `Authentication required: ${indicator}`,
          url,
          context
        );
      }
    }

    // Check for geolocation blocking
    for (const indicator of this.patterns.geoBlockIndicators) {
      if (lowerHtml.includes(indicator.toLowerCase())) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.GEOLOCATION_BLOCKED,
          `Geolocation blocked: ${indicator}`,
          url,
          context
        );
      }
    }

    // Check response status codes
    if (responseStatus) {
      if (responseStatus === 429) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.RATE_LIMITED,
          'Rate limited by server',
          url,
          context
        );
      } else if (responseStatus === 403) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.ANTI_SCRAPING_BLOCK,
          'Access forbidden - possible anti-scraping measure',
          url,
          context
        );
      } else if (responseStatus === 503) {
        return ScrapingError.withRecovery(
          ScrapingErrorType.TEMPORARY_UNAVAILABLE,
          'Service temporarily unavailable',
          url,
          context
        );
      }
    }

    // Check for suspicious redirects or empty content
    if (html.trim().length < 100) {
      return ScrapingError.withRecovery(
        ScrapingErrorType.CONTENT_NOT_FOUND,
        'Insufficient content - possible anti-scraping measure',
        url,
        context
      );
    }

    return null; // No anti-scraping measures detected
  }

  /**
   * Handle scraping error with appropriate recovery strategy
   */
  async handleError(error: ScrapingError): Promise<ErrorRecoveryResult> {
    this.trackError(error);

    if (this.config.logErrors) {
      console.error(`Scraping error [${error.type}]: ${error.message}`, {
        url: error.url,
        context: error.context
      });
    }

    const strategy = error.recoveryStrategy || ScrapingError.getRecoveryStrategy(error.type);

    switch (strategy.type) {
      case 'retry':
        return this.handleRetry(error, strategy);
      
      case 'degrade':
        return this.handleGracefulDegradation(error, strategy);
      
      case 'skip':
        return this.handleSkip(error, strategy);
      
      case 'fallback':
        return this.handleFallback(error, strategy);
      
      default:
        return {
          success: false,
          action: 'skipped',
          error
        };
    }
  }

  /**
   * Handle retry strategy
   */
  private async handleRetry(error: ScrapingError, strategy: ErrorRecoveryStrategy): Promise<ErrorRecoveryResult> {
    const maxAttempts = strategy.maxAttempts || this.config.maxRetries;
    const currentAttempt = error.context?.attempt || 1;

    if (currentAttempt >= maxAttempts) {
      // Max retries reached, fall back to graceful degradation
      return this.handleGracefulDegradation(error, {
        type: 'degrade',
        degradedResponse: {
          success: false,
          reason: `Max retries (${maxAttempts}) exceeded`,
          fallbackAvailable: false
        }
      });
    }

    const delay = strategy.delay || this.config.retryDelay;
    const exponentialDelay = delay * Math.pow(2, currentAttempt - 1);

    return {
      success: false,
      action: 'retried',
      error,
      nextAttemptDelay: Math.min(exponentialDelay, 30000) // Cap at 30 seconds
    };
  }

  /**
   * Handle graceful degradation
   */
  private async handleGracefulDegradation(error: ScrapingError, strategy: ErrorRecoveryStrategy): Promise<ErrorRecoveryResult> {
    if (!this.config.enableGracefulDegradation) {
      return {
        success: false,
        action: 'skipped',
        error
      };
    }

    const degradedResponse: DegradedResponse = {
      success: false,
      reason: error.message,
      fallbackAvailable: this.hasFallbackOptions(error),
      partialData: this.extractPartialData(error),
      alternativeSources: this.getAlternativeSources(error),
      retryAfter: this.calculateRetryAfter(error)
    };

    return {
      success: true,
      action: 'degraded',
      data: degradedResponse
    };
  }

  /**
   * Handle skip strategy
   */
  private async handleSkip(error: ScrapingError, strategy: ErrorRecoveryStrategy): Promise<ErrorRecoveryResult> {
    const degradedResponse: DegradedResponse = strategy.degradedResponse || {
      success: false,
      reason: error.message,
      fallbackAvailable: false
    };

    return {
      success: true,
      action: 'skipped',
      data: degradedResponse
    };
  }

  /**
   * Handle fallback strategy
   */
  private async handleFallback(error: ScrapingError, strategy: ErrorRecoveryStrategy): Promise<ErrorRecoveryResult> {
    if (!this.config.enableFallbacks) {
      return this.handleGracefulDegradation(error, { type: 'degrade' });
    }

    // Try to find alternative data sources or methods
    const fallbackOptions = this.getFallbackOptions(error);
    
    if (fallbackOptions.length > 0) {
      return {
        success: true,
        action: 'fallback',
        data: {
          success: false,
          reason: error.message,
          fallbackAvailable: true,
          alternativeSources: fallbackOptions
        }
      };
    }

    return this.handleGracefulDegradation(error, { type: 'degrade' });
  }

  /**
   * Check if fallback options are available for the error
   */
  private hasFallbackOptions(error: ScrapingError): boolean {
    return this.getFallbackOptions(error).length > 0;
  }

  /**
   * Get fallback options based on the error and platform
   */
  private getFallbackOptions(error: ScrapingError): string[] {
    const fallbacks: string[] = [];
    const url = error.url || '';
    
    // Platform-specific fallbacks
    if (url.includes('linkedin.com')) {
      fallbacks.push('Google search for LinkedIn profile', 'Alternative professional networks');
    } else if (url.includes('github.com')) {
      fallbacks.push('GitHub API', 'GitLab profile search', 'Stack Overflow profile');
    } else if (url.includes('scholar.google.com')) {
      fallbacks.push('ResearchGate', 'ORCID', 'Academia.edu');
    } else if (url.includes('geeksforgeeks.org')) {
      fallbacks.push('HackerRank profile', 'LeetCode profile', 'CodeChef profile');
    }

    // General fallbacks
    fallbacks.push('Google search', 'Social media search', 'Professional directory search');

    return fallbacks;
  }

  /**
   * Extract any partial data that might be available despite the error
   */
  private extractPartialData(error: ScrapingError): any {
    if (!error.context?.htmlSnippet) {
      return null;
    }

    const html = error.context.htmlSnippet;
    
    // Try to extract basic information even from error pages
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : null;

    // Look for any structured data that might be present
    const jsonLdMatch = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
    let structuredData = null;
    
    if (jsonLdMatch) {
      try {
        structuredData = JSON.parse(jsonLdMatch[1].trim());
      } catch (e) {
        // Ignore JSON parsing errors
      }
    }

    // Extract meta description
    const descriptionMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["'][^>]*>/i);
    const description = descriptionMatch ? descriptionMatch[1] : null;

    return {
      title,
      description,
      structuredData,
      hasContent: html.length > 50 // Lower threshold for partial content
    };
  }

  /**
   * Get alternative sources based on the failed URL
   */
  private getAlternativeSources(error: ScrapingError): string[] {
    const url = error.url || '';
    const domain = this.extractDomain(url);
    
    const alternatives: string[] = [];
    
    // Add search engines as alternatives
    alternatives.push(`https://www.google.com/search?q=site:${domain}`);
    alternatives.push(`https://web.archive.org/web/*/${url}`);
    
    return alternatives;
  }

  /**
   * Calculate when to retry based on error type and frequency
   */
  private calculateRetryAfter(error: ScrapingError): number | undefined {
    const errorKey = `${error.type}-${this.extractDomain(error.url || '')}`;
    const stats = this.errorStats.get(errorKey);
    
    if (!stats) {
      return undefined;
    }

    // Increase retry delay based on error frequency
    const baseDelay = 60000; // 1 minute
    const multiplier = Math.min(stats.count, 10);
    
    return baseDelay * multiplier;
  }

  /**
   * Track error statistics for adaptive behavior
   */
  private trackError(error: ScrapingError): void {
    const errorKey = `${error.type}-${this.extractDomain(error.url || '')}`;
    const existing = this.errorStats.get(errorKey);
    
    if (existing) {
      existing.count++;
      existing.lastSeen = new Date();
    } else {
      this.errorStats.set(errorKey, {
        count: 1,
        lastSeen: new Date()
      });
    }

    // Clean up old error stats (older than 24 hours)
    this.cleanupErrorStats();
  }

  /**
   * Clean up old error statistics
   */
  private cleanupErrorStats(): void {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
    
    const keysToDelete: string[] = [];
    this.errorStats.forEach((stats, key) => {
      if (stats.lastSeen < cutoff) {
        keysToDelete.push(key);
      }
    });
    
    keysToDelete.forEach(key => this.errorStats.delete(key));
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
   * Get error statistics for monitoring
   */
  getErrorStats(): Record<string, { count: number; lastSeen: Date }> {
    return Object.fromEntries(this.errorStats);
  }

  /**
   * Reset error statistics
   */
  resetErrorStats(): void {
    this.errorStats.clear();
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<ErrorHandlingConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Update anti-scraping patterns
   */
  updatePatterns(newPatterns: Partial<AntiScrapingPatterns>): void {
    this.patterns = { ...this.patterns, ...newPatterns };
  }

  /**
   * Check if a URL should be skipped based on error history
   */
  shouldSkipUrl(url: string): boolean {
    const domain = this.extractDomain(url);
    
    // Check if we have too many recent errors for this domain
    let shouldSkip = false;
    this.errorStats.forEach((stats, key) => {
      if (key.includes(domain) && stats.count >= 5) {
        const timeSinceLastError = Date.now() - stats.lastSeen.getTime();
        if (timeSinceLastError < 60000) { // Less than 1 minute
          shouldSkip = true;
        }
      }
    });
    
    return shouldSkip;
  }
}