import { ComprehensiveErrorHandler } from '../comprehensive-error-handler';
import { ScrapingError, ScrapingErrorType } from '../web-scraping-types';

describe('ComprehensiveErrorHandler', () => {
  let errorHandler: ComprehensiveErrorHandler;

  beforeEach(() => {
    errorHandler = new ComprehensiveErrorHandler();
  });

  afterEach(() => {
    errorHandler.resetErrorTracking();
  });

  describe('CAPTCHA error handling', () => {
    it('should handle CAPTCHA errors with appropriate degradation', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA detected on page',
        'https://linkedin.com/in/johndoe',
        {
          htmlSnippet: '<html><head><title>John Doe - LinkedIn</title></head><body>CAPTCHA required</body></html>'
        }
      );

      const result = await errorHandler.handleCaptchaError(error);

      expect(result.success).toBe(true);
      expect(result.action).toBe('degraded');
      expect(result.data.reason).toContain('CAPTCHA protection detected');
      expect(result.data.fallbackAvailable).toBe(true);
      expect(result.data.alternativeSources).toContain('LinkedIn public directory search');
      expect(result.data.retryAfter).toBe(3600000); // 1 hour
    });

    it('should extract partial data from CAPTCHA pages', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA detected',
        'https://github.com/johndoe',
        {
          htmlSnippet: `
            <html>
              <head>
                <title>John Doe - GitHub</title>
                <meta name="description" content="Software Engineer">
              </head>
              <body>Please complete CAPTCHA</body>
            </html>
          `
        }
      );

      const result = await errorHandler.handleCaptchaError(error);

      expect(result.data.partialData).toBeDefined();
      expect(result.data.partialData.title).toBe('John Doe - GitHub');
      expect(result.data.partialData.description).toBe('Software Engineer');
    });
  });

  describe('Anti-scraping block handling', () => {
    it('should handle anti-scraping blocks with adaptive retry times', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.ANTI_SCRAPING_BLOCK,
        'Access denied',
        'https://example.com/profile'
      );

      // First anti-scraping block
      const result1 = await errorHandler.handleAntiScrapingBlock(error);
      expect(result1.data.retryAfter).toBe(1800000); // 30 minutes

      // Simulate multiple blocks to trigger longer delays
      for (let i = 0; i < 3; i++) {
        await errorHandler.handleScrapingError(error);
      }

      const result2 = await errorHandler.handleAntiScrapingBlock(error);
      expect(result2.data.retryAfter).toBe(7200000); // 2 hours
    });

    it('should provide appropriate alternatives for anti-scraping blocks', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CLOUDFLARE_PROTECTION,
        'Cloudflare protection',
        'https://example.com/profile'
      );

      const result = await errorHandler.handleAntiScrapingBlock(error);

      expect(result.data.alternativeSources).toContain('Cached version search');
      expect(result.data.alternativeSources).toContain('Alternative data sources');
      expect(result.data.alternativeSources).toContain('https://web.archive.org/web/*/https://example.com/profile');
    });
  });

  describe('Rate limiting handling', () => {
    it('should implement exponential backoff for rate limits', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.RATE_LIMITED,
        'Rate limited',
        'https://api.example.com/profile'
      );

      // First rate limit
      const result1 = await errorHandler.handleRateLimit(error);
      expect(result1.data.retryAfter).toBe(60000); // 1 minute

      // Simulate multiple rate limits
      for (let i = 0; i < 2; i++) {
        await errorHandler.handleScrapingError(error);
      }

      const result2 = await errorHandler.handleRateLimit(error);
      expect(result2.data.retryAfter).toBe(240000); // 4 minutes (60000 * 2^2)
    });

    it('should cap exponential backoff at reasonable limits', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.RATE_LIMITED,
        'Rate limited',
        'https://api.example.com/profile'
      );

      // Simulate many rate limits to test cap
      for (let i = 0; i < 10; i++) {
        await errorHandler.handleScrapingError(error);
      }

      const result = await errorHandler.handleRateLimit(error);
      expect(result.data.retryAfter).toBeLessThanOrEqual(1920000); // 32 minutes max (60000 * 32)
    });
  });

  describe('Network error handling', () => {
    it('should retry network errors with exponential backoff', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.NETWORK_ERROR,
        'Connection failed',
        'https://example.com/profile',
        { attempt: 1 }
      );

      const result = await errorHandler.handleNetworkError(error);

      expect(result.success).toBe(false);
      expect(result.action).toBe('retried');
      expect(result.nextAttemptDelay).toBe(2000); // 2 seconds for first retry
    });

    it('should provide degraded response after max retries', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.NETWORK_ERROR,
        'Connection failed',
        'https://example.com/profile',
        { attempt: 3 } // Max attempts reached
      );

      const result = await errorHandler.handleNetworkError(error);

      expect(result.success).toBe(true);
      expect(result.action).toBe('degraded');
      expect(result.data.reason).toContain('Network connectivity issues');
      expect(result.data.retryAfter).toBe(300000); // 5 minutes
    });

    it('should cap retry delays at reasonable limits', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.NETWORK_ERROR,
        'Connection failed',
        'https://example.com/profile',
        { attempt: 2 }
      );

      const result = await errorHandler.handleNetworkError(error);

      expect(result.nextAttemptDelay).toBe(4000); // 2 * 2^(2-1) = 4 seconds
      expect(result.nextAttemptDelay).toBeLessThanOrEqual(30000); // Should be capped at 30 seconds
    });
  });

  describe('Circuit breaker functionality', () => {
    it('should open circuit breaker after multiple failures', async () => {
      const domain = 'example.com';
      
      // Simulate 5 failures to trigger circuit breaker
      for (let i = 0; i < 5; i++) {
        const error = ScrapingError.withRecovery(
          ScrapingErrorType.ANTI_SCRAPING_BLOCK,
          `Failure ${i}`,
          `https://${domain}/page${i}`
        );
        await errorHandler.handleScrapingError(error);
      }

      const status = errorHandler.getCircuitBreakerStatus(domain);
      expect(status.isOpen).toBe(true);
      expect(status.failureCount).toBe(5);
    });

    it('should skip requests when circuit breaker is open', async () => {
      const domain = 'example.com';
      
      // Trigger circuit breaker
      for (let i = 0; i < 5; i++) {
        const error = ScrapingError.withRecovery(
          ScrapingErrorType.ANTI_SCRAPING_BLOCK,
          `Failure ${i}`,
          `https://${domain}/page${i}`
        );
        await errorHandler.handleScrapingError(error);
      }

      // New request should be skipped
      const newError = ScrapingError.withRecovery(
        ScrapingErrorType.NETWORK_ERROR,
        'New request',
        `https://${domain}/newpage`
      );

      const result = await errorHandler.handleScrapingError(newError);

      expect(result.success).toBe(true);
      expect(result.action).toBe('skipped');
      expect(result.data.reason).toContain('Circuit breaker is open');
    });

    it('should reset circuit breaker after successful requests', async () => {
      const domain = 'example.com';
      
      // Trigger circuit breaker
      for (let i = 0; i < 3; i++) {
        const error = ScrapingError.withRecovery(
          ScrapingErrorType.ANTI_SCRAPING_BLOCK,
          `Failure ${i}`,
          `https://${domain}/page${i}`
        );
        await errorHandler.handleScrapingError(error);
      }

      let status = errorHandler.getCircuitBreakerStatus(domain);
      expect(status.failureCount).toBe(3);

      // Simulate successful request (this would be done by the circuit breaker internally)
      const circuitBreaker = errorHandler['getCircuitBreaker'](domain);
      circuitBreaker.recordSuccess();

      status = errorHandler.getCircuitBreakerStatus(domain);
      expect(status.failureCount).toBe(0);
      expect(status.isOpen).toBe(false);
    });
  });

  describe('Error metrics tracking', () => {
    it('should track error statistics by domain', async () => {
      const domain = 'example.com';
      
      // Generate various types of errors
      const errors = [
        ScrapingError.withRecovery(ScrapingErrorType.CAPTCHA_DETECTED, 'CAPTCHA', `https://${domain}/page1`),
        ScrapingError.withRecovery(ScrapingErrorType.RATE_LIMITED, 'Rate limit', `https://${domain}/page2`),
        ScrapingError.withRecovery(ScrapingErrorType.NETWORK_ERROR, 'Network', `https://${domain}/page3`),
        ScrapingError.withRecovery(ScrapingErrorType.ANTI_SCRAPING_BLOCK, 'Block', `https://${domain}/page4`)
      ];

      for (const error of errors) {
        await errorHandler.handleScrapingError(error);
      }

      const stats = errorHandler.getErrorStatistics();
      const domainStats = stats[domain];

      expect(domainStats).toBeDefined();
      expect(domainStats.totalErrors).toBe(4);
      expect(domainStats.captchaDetections).toBe(1);
      expect(domainStats.rateLimits).toBe(1);
      expect(domainStats.networkErrors).toBe(1);
      expect(domainStats.antiScrapingBlocks).toBe(1);
    });

    it('should track errors separately by domain', async () => {
      const errors = [
        ScrapingError.withRecovery(ScrapingErrorType.CAPTCHA_DETECTED, 'CAPTCHA', 'https://domain1.com/page'),
        ScrapingError.withRecovery(ScrapingErrorType.RATE_LIMITED, 'Rate limit', 'https://domain2.com/page')
      ];

      for (const error of errors) {
        await errorHandler.handleScrapingError(error);
      }

      const stats = errorHandler.getErrorStatistics();

      expect(stats['domain1.com']).toBeDefined();
      expect(stats['domain2.com']).toBeDefined();
      expect(stats['domain1.com'].captchaDetections).toBe(1);
      expect(stats['domain2.com'].rateLimits).toBe(1);
    });
  });

  describe('Platform-specific handling', () => {
    it('should provide LinkedIn-specific alternatives', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA on LinkedIn',
        'https://linkedin.com/in/johndoe'
      );

      const result = await errorHandler.handleCaptchaError(error);

      expect(result.data.alternativeSources).toContain('LinkedIn public directory search');
      expect(result.data.alternativeSources).toContain('Professional network alternatives');
      expect(result.data.alternativeSources).toContain('Alternative professional networks');
    });

    it('should provide GitHub-specific alternatives', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA on GitHub',
        'https://github.com/johndoe'
      );

      const result = await errorHandler.handleCaptchaError(error);

      expect(result.data.alternativeSources).toContain('GitHub API (no CAPTCHA)');
      expect(result.data.alternativeSources).toContain('Public repository search');
      expect(result.data.alternativeSources).toContain('GitLab search');
    });

    it('should provide Google Scholar alternatives', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.ANTI_SCRAPING_BLOCK,
        'Blocked on Scholar',
        'https://scholar.google.com/citations?user=abc123'
      );

      const result = await errorHandler.handleAntiScrapingBlock(error);

      expect(result.data.alternativeSources).toContain('ResearchGate');
      expect(result.data.alternativeSources).toContain('ORCID');
      expect(result.data.alternativeSources).toContain('Academia.edu');
      expect(result.data.alternativeSources).toContain('PubMed');
    });
  });

  describe('Integration with scraping error handler', () => {
    it('should delegate to scraping error handler for standard processing', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.ROBOTS_BLOCKED,
        'Robots.txt disallows',
        'https://example.com/profile'
      );

      const result = await errorHandler.handleScrapingError(error);

      expect(result.success).toBe(true);
      expect(result.action).toBe('skipped');
      expect(result.data.fallbackAvailable).toBe(false);
    });

    it('should update circuit breaker based on scraping handler results', async () => {
      const domain = 'example.com';
      
      // Create an error that will be handled successfully (degraded)
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA detected',
        `https://${domain}/profile`
      );

      await errorHandler.handleScrapingError(error);

      // Circuit breaker should record this as a success (graceful degradation)
      const status = errorHandler.getCircuitBreakerStatus(domain);
      expect(status.failureCount).toBe(0); // Should be reset due to successful handling
    });
  });
});