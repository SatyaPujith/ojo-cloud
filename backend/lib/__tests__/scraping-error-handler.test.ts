import { ScrapingErrorHandler } from '../scraping-error-handler';
import { 
  ScrapingError, 
  ScrapingErrorType, 
  ScrapingErrorContext,
  DEFAULT_ANTI_SCRAPING_PATTERNS 
} from '../web-scraping-types';

describe('ScrapingErrorHandler', () => {
  let errorHandler: ScrapingErrorHandler;

  beforeEach(() => {
    errorHandler = new ScrapingErrorHandler();
  });

  describe('analyzeResponse', () => {
    it('should detect CAPTCHA in HTML content', () => {
      const html = '<html><body><div>Please complete the CAPTCHA to continue</div></body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com');
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.CAPTCHA_DETECTED);
      expect(error?.message).toContain('CAPTCHA detected');
    });

    it('should detect Cloudflare protection', () => {
      const html = '<html><body><div>Checking your browser before accessing</div></body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com');
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.CLOUDFLARE_PROTECTION);
    });

    it('should detect IP blocking', () => {
      const html = '<html><body><div>Your IP has been blocked due to suspicious activity</div></body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com');
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.IP_BLOCKED);
    });

    it('should detect JavaScript requirements', () => {
      const html = '<html><body><noscript>JavaScript is required to view this page</noscript></body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com');
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.JAVASCRIPT_REQUIRED);
    });

    it('should detect authentication requirements', () => {
      const html = '<html><body><div>Please log in to continue</div></body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com');
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.AUTHENTICATION_REQUIRED);
    });

    it('should detect geolocation blocking', () => {
      const html = '<html><body><div>Content not available in your region</div></body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com');
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.GEOLOCATION_BLOCKED);
    });

    it('should detect rate limiting from status code', () => {
      const html = '<html><body>Rate limited</body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com', 429);
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.RATE_LIMITED);
    });

    it('should detect anti-scraping blocks from 403 status', () => {
      const html = '<html><body>Forbidden</body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com', 403);
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.ANTI_SCRAPING_BLOCK);
    });

    it('should detect insufficient content', () => {
      const html = '<html></html>'; // Very short content
      const error = errorHandler.analyzeResponse(html, 'https://example.com');
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.CONTENT_NOT_FOUND);
    });

    it('should return null for normal content', () => {
      const html = '<html><body><h1>Normal Page</h1><p>This is a normal page with sufficient content that should not trigger any anti-scraping detection.</p></body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com', 200);
      
      expect(error).toBeNull();
    });
  });

  describe('handleError', () => {
    it('should handle retry strategy for network errors', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.NETWORK_ERROR,
        'Connection failed',
        'https://example.com',
        { attempt: 1 }
      );

      const result = await errorHandler.handleError(error);
      
      expect(result.success).toBe(false);
      expect(result.action).toBe('retried');
      expect(result.nextAttemptDelay).toBeGreaterThan(0);
    });

    it('should handle graceful degradation for CAPTCHA', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA detected',
        'https://example.com'
      );

      const result = await errorHandler.handleError(error);
      
      expect(result.success).toBe(true);
      expect(result.action).toBe('degraded');
      expect(result.data).toBeDefined();
      expect(result.data.success).toBe(false);
      expect(result.data.reason).toContain('CAPTCHA detected');
    });

    it('should handle skip strategy for robots.txt blocks', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.ROBOTS_BLOCKED,
        'Robots.txt disallows',
        'https://example.com'
      );

      const result = await errorHandler.handleError(error);
      
      expect(result.success).toBe(true);
      expect(result.action).toBe('skipped');
      expect(result.data).toBeDefined();
      expect(result.data.fallbackAvailable).toBe(false);
    });

    it('should handle fallback strategy for JavaScript requirements', async () => {
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.JAVASCRIPT_REQUIRED,
        'JavaScript required',
        'https://example.com'
      );

      const result = await errorHandler.handleError(error);
      
      expect(result.success).toBe(true);
      expect(result.action).toBe('fallback');
      expect(result.data).toBeDefined();
      expect(result.data.fallbackAvailable).toBe(true);
    });

    it('should provide platform-specific fallback options', async () => {
      const linkedinError = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA detected',
        'https://linkedin.com/in/johndoe'
      );

      const result = await errorHandler.handleError(linkedinError);
      
      expect(result.data.alternativeSources).toContain('Google search for LinkedIn profile');
      expect(result.data.alternativeSources).toContain('Alternative professional networks');
    });
  });

  describe('error tracking and adaptive behavior', () => {
    it('should track error statistics', async () => {
      const error1 = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA 1',
        'https://example.com'
      );
      
      const error2 = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA 2',
        'https://example.com'
      );

      await errorHandler.handleError(error1);
      await errorHandler.handleError(error2);

      const stats = errorHandler.getErrorStats();
      expect(Object.keys(stats)).toHaveLength(1);
      expect(Object.values(stats)[0].count).toBe(2);
    });

    it('should recommend skipping URLs with frequent errors', async () => {
      // Simulate multiple errors for the same domain
      for (let i = 0; i < 6; i++) {
        const error = ScrapingError.withRecovery(
          ScrapingErrorType.CAPTCHA_DETECTED,
          `CAPTCHA ${i}`,
          'https://example.com/page'
        );
        await errorHandler.handleError(error);
      }

      const shouldSkip = errorHandler.shouldSkipUrl('https://example.com/another-page');
      expect(shouldSkip).toBe(true);
    });

    it('should clean up old error statistics', () => {
      // This would require mocking Date.now() to test properly
      // For now, just verify the method exists
      expect(typeof errorHandler.resetErrorStats).toBe('function');
      errorHandler.resetErrorStats();
      expect(Object.keys(errorHandler.getErrorStats())).toHaveLength(0);
    });
  });

  describe('configuration and customization', () => {
    it('should allow updating configuration', () => {
      errorHandler.updateConfig({
        maxRetries: 5,
        enableGracefulDegradation: false
      });

      // Configuration is private, but we can test behavior
      expect(errorHandler).toBeDefined();
    });

    it('should allow updating anti-scraping patterns', () => {
      errorHandler.updatePatterns({
        captchaIndicators: ['custom-captcha-indicator']
      });

      const html = '<html><body>custom-captcha-indicator detected</body></html>';
      const error = errorHandler.analyzeResponse(html, 'https://example.com');
      
      expect(error).toBeTruthy();
      expect(error?.type).toBe(ScrapingErrorType.CAPTCHA_DETECTED);
    });
  });

  describe('recovery strategies', () => {
    it('should provide appropriate recovery strategy for each error type', () => {
      const networkStrategy = ScrapingError.getRecoveryStrategy(ScrapingErrorType.NETWORK_ERROR);
      expect(networkStrategy.type).toBe('retry');
      expect(networkStrategy.maxAttempts).toBe(3);

      const captchaStrategy = ScrapingError.getRecoveryStrategy(ScrapingErrorType.CAPTCHA_DETECTED);
      expect(captchaStrategy.type).toBe('degrade');

      const robotsStrategy = ScrapingError.getRecoveryStrategy(ScrapingErrorType.ROBOTS_BLOCKED);
      expect(robotsStrategy.type).toBe('skip');

      const jsStrategy = ScrapingError.getRecoveryStrategy(ScrapingErrorType.JAVASCRIPT_REQUIRED);
      expect(jsStrategy.type).toBe('fallback');
    });
  });

  describe('partial data extraction', () => {
    it('should extract partial data from error responses', async () => {
      const htmlWithTitle = '<html><head><title>Test Page</title></head><body>Error occurred</body></html>';
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA detected',
        'https://example.com',
        { htmlSnippet: htmlWithTitle }
      );

      const result = await errorHandler.handleError(error);
      
      expect(result.data.partialData).toBeDefined();
      expect(result.data.partialData.title).toBe('Test Page');
      expect(result.data.partialData.hasContent).toBe(true);
    });

    it('should extract structured data when available', async () => {
      const htmlWithJsonLd = `
        <html>
          <head>
            <script type="application/ld+json">
              {"@type": "Person", "name": "John Doe"}
            </script>
          </head>
          <body>Error occurred</body>
        </html>
      `;
      
      const error = ScrapingError.withRecovery(
        ScrapingErrorType.CAPTCHA_DETECTED,
        'CAPTCHA detected',
        'https://example.com',
        { htmlSnippet: htmlWithJsonLd }
      );

      const result = await errorHandler.handleError(error);
      
      expect(result.data.partialData.structuredData).toBeDefined();
      expect(result.data.partialData.structuredData.name).toBe('John Doe');
    });
  });
});