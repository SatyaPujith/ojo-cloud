import { WebCrawler } from '../web-crawler';
import { ScrapingJob, ScrapingErrorType, ScrapingError } from '../web-scraping-types';

// Mock fetch globally
global.fetch = jest.fn();

describe('WebCrawler Error Handling Integration', () => {
  let crawler: WebCrawler;
  const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    crawler = new WebCrawler({
      retryAttempts: 2,
      minDelay: 100,
      maxDelay: 200,
      timeout: 5000
    });
    mockFetch.mockClear();
  });

  afterEach(() => {
    crawler.clearCaches();
  });

  describe('Anti-scraping detection and handling', () => {
    it('should detect and handle CAPTCHA responses', async () => {
      const captchaHtml = `
        <html>
          <head><title>Security Check</title></head>
          <body>
            <div>Please complete the CAPTCHA to continue</div>
            <div class="captcha-container">
              <img src="/captcha.png" alt="CAPTCHA">
            </div>
          </body>
        </html>
      `;

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: () => Promise.resolve(captchaHtml),
        headers: new Headers()
      } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe(ScrapingErrorType.CAPTCHA_DETECTED);
      expect(result.degradedResponse).toBeDefined();
      expect(result.degradedResponse?.fallbackAvailable).toBe(true);
    });

    it('should detect and handle Cloudflare protection', async () => {
      const cloudflareHtml = `
        <html>
          <head><title>Just a moment...</title></head>
          <body>
            <div>Checking your browser before accessing the website.</div>
            <div>This process is automatic. Your browser will redirect to your requested content shortly.</div>
            <div>Please allow up to 5 seconds...</div>
          </body>
        </html>
      `;

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: () => Promise.resolve(cloudflareHtml),
        headers: new Headers()
      } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe(ScrapingErrorType.CLOUDFLARE_PROTECTION);
      expect(result.degradedResponse).toBeDefined();
    });

    it('should detect and handle IP blocking', async () => {
      const ipBlockHtml = `
        <html>
          <head><title>Access Denied</title></head>
          <body>
            <h1>Access Denied</h1>
            <p>Your IP address has been blocked due to suspicious activity.</p>
            <p>If you believe this is an error, please contact support.</p>
          </body>
        </html>
      `;

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        text: () => Promise.resolve(ipBlockHtml),
        headers: new Headers()
      } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe(ScrapingErrorType.IP_BLOCKED);
      expect(result.degradedResponse).toBeDefined();
    });

    it('should handle JavaScript requirement detection', async () => {
      const jsRequiredHtml = `
        <html>
          <head><title>JavaScript Required</title></head>
          <body>
            <noscript>
              <div>JavaScript is required to view this page.</div>
              <div>Please enable JavaScript in your browser settings.</div>
            </noscript>
            <div id="content" style="display:none;">Content here</div>
          </body>
        </html>
      `;

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: () => Promise.resolve(jsRequiredHtml),
        headers: new Headers()
      } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe(ScrapingErrorType.JAVASCRIPT_REQUIRED);
      expect(result.degradedResponse?.fallbackAvailable).toBe(true);
    });
  });

  describe('Network error handling', () => {
    it('should retry on network failures with exponential backoff', async () => {
      mockFetch
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () => Promise.resolve('<html><body>Success</body></html>'),
          headers: new Headers()
        } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const startTime = Date.now();
      const result = await crawler.crawl(job);
      const duration = Date.now() - startTime;

      expect(result.success).toBe(true);
      expect(result.attempts).toBe(3);
      expect(duration).toBeGreaterThan(200); // Should have delays
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });

    it('should handle timeout errors gracefully', async () => {
      mockFetch.mockImplementation(() => 
        new Promise((resolve) => {
          setTimeout(() => resolve({
            ok: true,
            status: 200,
            text: () => Promise.resolve('<html><body>Late response</body></html>'),
            headers: new Headers()
          } as Response), 10000); // 10 second delay
        })
      );

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 1000 // 1 second timeout
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe(ScrapingErrorType.NETWORK_ERROR);
      expect(result.degradedResponse).toBeDefined();
    });

    it('should handle rate limiting with appropriate delays', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          text: () => Promise.resolve('Rate limited'),
          headers: new Headers({ 'Retry-After': '2' })
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () => Promise.resolve('<html><body>Success after rate limit</body></html>'),
          headers: new Headers()
        } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(true);
      expect(result.attempts).toBe(2);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });

  describe('Graceful degradation', () => {
    it('should provide partial data when available despite errors', async () => {
      const partialHtml = `
        <html>
          <head>
            <title>John Doe - Profile</title>
            <meta name="description" content="Software Engineer at Tech Corp">
            <script type="application/ld+json">
              {"@type": "Person", "name": "John Doe", "jobTitle": "Software Engineer"}
            </script>
          </head>
          <body>
            <div>Please complete the CAPTCHA to continue</div>
          </body>
        </html>
      `;

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: () => Promise.resolve(partialHtml),
        headers: new Headers()
      } as Response);

      const job: ScrapingJob = {
        url: 'https://linkedin.com/in/johndoe',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe(ScrapingErrorType.CAPTCHA_DETECTED);
      expect(result.degradedResponse).toBeDefined();
      expect(result.degradedResponse?.partialData).toBeDefined();
      expect(result.degradedResponse?.partialData.title).toBe('John Doe - Profile');
      expect(result.degradedResponse?.partialData.structuredData).toBeDefined();
      expect(result.degradedResponse?.alternativeSources).toContain('https://www.google.com/search?q=site:linkedin.com');
    });

    it('should provide platform-specific fallback suggestions', async () => {
      const captchaHtml = '<html><body>CAPTCHA required</body></html>';

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: () => Promise.resolve(captchaHtml),
        headers: new Headers()
      } as Response);

      const job: ScrapingJob = {
        url: 'https://github.com/johndoe',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.degradedResponse?.alternativeSources).toEqual(
        expect.arrayContaining([
          'https://www.google.com/search?q=site:github.com',
          'https://web.archive.org/web/*/https://github.com/johndoe'
        ])
      );
    });

    it('should skip URLs with frequent failures', async () => {
      // Simulate multiple failures for the same domain
      const errorHtml = '<html><body>Your IP has been blocked</body></html>';
      
      for (let i = 0; i < 6; i++) {
        mockFetch.mockResolvedValueOnce({
          ok: false,
          status: 403,
          text: () => Promise.resolve(errorHtml),
          headers: new Headers()
        } as Response);

        const job: ScrapingJob = {
          url: `https://example.com/page${i}`,
          targetSelectors: [],
          priority: 5,
          retryCount: 0,
          timeout: 5000
        };

        await crawler.crawl(job);
      }

      // Now try another URL from the same domain
      const newJob: ScrapingJob = {
        url: 'https://example.com/newpage',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(newJob);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('URL_SKIPPED');
      expect(result.attempts).toBe(0);
    });
  });

  describe('Robots.txt compliance', () => {
    it('should respect robots.txt disallow rules', async () => {
      const robotsTxt = `
        User-agent: *
        Disallow: /private/
        Disallow: /admin/
        Crawl-delay: 1
      `;

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () => Promise.resolve(robotsTxt),
          headers: new Headers()
        } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/private/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000,
        respectRobots: true
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe(ScrapingErrorType.ROBOTS_BLOCKED);
      expect(result.degradedResponse?.fallbackAvailable).toBe(false);
    });

    it('should handle robots.txt fetch failures gracefully', async () => {
      mockFetch
        .mockRejectedValueOnce(new Error('Robots.txt not found'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () => Promise.resolve('<html><body>Content</body></html>'),
          headers: new Headers()
        } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000,
        respectRobots: true
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(2); // robots.txt + actual page
    });
  });

  describe('Error recovery and adaptation', () => {
    it('should adapt behavior based on error patterns', async () => {
      const crawler = new WebCrawler({
        retryAttempts: 1,
        minDelay: 50,
        maxDelay: 100
      });

      // First error - should retry
      mockFetch
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () => Promise.resolve('<html><body>Success</body></html>'),
          headers: new Headers()
        } as Response);

      const job1: ScrapingJob = {
        url: 'https://example.com/page1',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result1 = await crawler.crawl(job1);
      expect(result1.success).toBe(true);
      expect(result1.attempts).toBe(2);

      // Subsequent error - should have learned from previous patterns
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const job2: ScrapingJob = {
        url: 'https://example.com/page2',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result2 = await crawler.crawl(job2);
      expect(result2.success).toBe(false);
      expect(result2.degradedResponse).toBeDefined();
    });

    it('should provide comprehensive error context', async () => {
      const errorHtml = '<html><body>Service temporarily unavailable</body></html>';
      
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        text: () => Promise.resolve(errorHtml),
        headers: new Headers({
          'Retry-After': '300',
          'Server': 'nginx/1.18.0'
        })
      } as Response);

      const job: ScrapingJob = {
        url: 'https://example.com/profile',
        targetSelectors: [],
        priority: 5,
        retryCount: 0,
        timeout: 5000
      };

      const result = await crawler.crawl(job);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe(ScrapingErrorType.TEMPORARY_UNAVAILABLE);
      expect(result.degradedResponse?.retryAfter).toBeDefined();
    });
  });
});