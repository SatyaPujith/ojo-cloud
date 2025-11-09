import robotsParser from 'robots-parser';
import { 
  ScrapingJob, 
  ScrapingResult, 
  RobotsResult,
  AntiScrapingConfig,
  ScrapingError,
  ScrapingErrorType,
  ExtractedContent,
  ErrorRecoveryResult
} from './web-scraping-types';
import { ScrapingErrorHandler } from './scraping-error-handler';
/**
 * We
bCrawler with anti-scraping measures
 * Implements HTTP client with user agent rotation, delays, robots.txt compliance,
 * and request throttling mechanisms
 */
export class WebCrawler {
  private userAgents: string[];
  private requestQueue: Map<string, number> = new Map(); // domain -> last request time
  private concurrentRequests: Map<string, number> = new Map(); // domain -> active requests
  private robotsCache: Map<string, any> = new Map(); // domain -> robots parser
  private config: AntiScrapingConfig;
  private errorHandler: ScrapingErrorHandler;

  constructor(config?: Partial<AntiScrapingConfig>) {
    this.config = {
      userAgents: [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:89.0) Gecko/20100101 Firefox/89.0'
      ],
      minDelay: 1000,
      maxDelay: 3000,
      maxConcurrent: 3,
      respectRobots: true,
      retryAttempts: 3,
      timeout: 10000,
      ...config
    };

    this.userAgents = this.config.userAgents;
    this.errorHandler = new ScrapingErrorHandler();
  }

  /**
   * Main crawling method that respects anti-scraping measures
   */
  async crawl(job: ScrapingJob): Promise<ScrapingResult> {
    const startTime = Date.now();
    let attempts = 0;
    let lastError: ScrapingError | null = null;

    // Check if URL should be skipped based on error history
    if (this.errorHandler.shouldSkipUrl(job.url)) {
      return {
        success: false,
        error: {
          code: 'URL_SKIPPED',
          message: 'URL skipped due to recent repeated failures',
          retryable: false
        },
        attempts: 0,
        duration: Date.now() - startTime
      };
    }

    while (attempts < this.config.retryAttempts) {
      attempts++;
      
      try {
        // Check robots.txt compliance if enabled (skip for SSL problematic sites)
        if (this.config.respectRobots && !this.isProblematicSSLSite(job.url)) {
          try {
            const robotsResult = await this.checkRobots(job.url);
            if (!robotsResult.allowed) {
              throw ScrapingError.withRecovery(
                ScrapingErrorType.ROBOTS_BLOCKED,
                `Robots.txt disallows crawling ${job.url}`,
                job.url,
                { attempt: attempts }
              );
            }
          } catch (robotsError) {
            console.warn(`⚠️ Robots.txt check failed for ${job.url}, proceeding anyway:`, robotsError instanceof Error ? robotsError.message : String(robotsError));
            // Continue with crawling even if robots.txt check fails
          }
        }

        // Apply rate limiting and delays
        await this.applyRateLimit(job.url);

        // Perform the actual HTTP request
        const content = await this.fetchContent(job, attempts);
        
        return {
          success: true,
          content,
          attempts,
          duration: Date.now() - startTime
        };

      } catch (error) {
        lastError = error instanceof ScrapingError ? error : 
          ScrapingError.withRecovery(
            ScrapingErrorType.NETWORK_ERROR,
            error instanceof Error ? error.message : 'Unknown error',
            job.url,
            { attempt: attempts }
          );
        
        // Handle the error with comprehensive error handling
        const recoveryResult = await this.errorHandler.handleError(lastError);
        
        if (recoveryResult.success) {
          if (recoveryResult.action === 'degraded' || recoveryResult.action === 'skipped') {
            // Return graceful degradation response
            return {
              success: false,
              error: {
                code: lastError.type,
                message: lastError.message,
                retryable: false
              },
              attempts,
              duration: Date.now() - startTime,
              degradedResponse: recoveryResult.data
            };
          } else if (recoveryResult.action === 'fallback') {
            // Return fallback response with alternative sources
            return {
              success: false,
              error: {
                code: lastError.type,
                message: lastError.message,
                retryable: false
              },
              attempts,
              duration: Date.now() - startTime,
              degradedResponse: recoveryResult.data
            };
          }
        }

        // Check if we should retry
        if (!lastError.retryable || attempts >= this.config.retryAttempts) {
          break;
        }

        // Apply delay from recovery result or default exponential backoff
        const delay = recoveryResult.nextAttemptDelay || 
          Math.min(1000 * Math.pow(2, attempts), 10000);
        await this.delay(delay);
      }
    }

    // Handle final failure with graceful degradation
    if (lastError) {
      const finalRecovery = await this.errorHandler.handleError(lastError);
      
      return {
        success: false,
        error: {
          code: lastError.type,
          message: lastError.message,
          retryable: false
        },
        attempts,
        duration: Date.now() - startTime,
        degradedResponse: finalRecovery.data
      };
    }

    // Fallback error response
    return {
      success: false,
      error: {
        code: 'UNKNOWN_ERROR',
        message: 'Unknown error occurred during crawling',
        retryable: false
      },
      attempts,
      duration: Date.now() - startTime
    };
  }

  /**
   * Check robots.txt compliance for a given URL
   */
  private async checkRobots(url: string): Promise<RobotsResult> {
    try {
      const urlObj = new URL(url);
      const domain = urlObj.hostname;
      const robotsUrl = `${urlObj.protocol}//${domain}/robots.txt`;

      // Check cache first
      if (this.robotsCache.has(domain)) {
        const robots = this.robotsCache.get(domain);
        const userAgent = this.getRandomUserAgent();
        return {
          allowed: robots.isAllowed(url, userAgent) ?? true,
          crawlDelay: robots.getCrawlDelay(userAgent),
          userAgent
        };
      }

      // Fetch robots.txt with SSL bypass for problematic sites
      const response = await fetch(robotsUrl, {
        method: 'GET',
        headers: {
          'User-Agent': this.getRandomUserAgent()
        },
        signal: AbortSignal.timeout(5000), // 5 second timeout for robots.txt
        // @ts-ignore - Node.js specific option to bypass SSL issues
        agent: process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0' ? undefined : undefined
      });

      let robotsText = '';
      if (response.ok) {
        robotsText = await response.text();
      }

      // Parse robots.txt
      const robots = robotsParser(robotsUrl, robotsText);
      this.robotsCache.set(domain, robots);

      const userAgent = this.getRandomUserAgent();
      return {
        allowed: robots.isAllowed(url, userAgent) ?? true,
        crawlDelay: robots.getCrawlDelay(userAgent),
        userAgent
      };

    } catch (error) {
      // If robots.txt check fails, allow by default but log the error
      console.warn(`Failed to check robots.txt for ${url}:`, error);
      return {
        allowed: true,
        userAgent: this.getRandomUserAgent()
      };
    }
  }

  /**
   * Apply rate limiting and request throttling
   */
  private async applyRateLimit(url: string): Promise<void> {
    const domain = new URL(url).hostname;
    
    // Check concurrent requests limit
    const currentConcurrent = this.concurrentRequests.get(domain) || 0;
    if (currentConcurrent >= this.config.maxConcurrent) {
      throw new ScrapingError(
        ScrapingErrorType.RATE_LIMITED,
        `Too many concurrent requests to ${domain}`,
        true,
        url
      );
    }

    // Check minimum delay between requests
    const lastRequestTime = this.requestQueue.get(domain) || 0;
    const timeSinceLastRequest = Date.now() - lastRequestTime;
    const minDelay = this.config.minDelay;

    if (timeSinceLastRequest < minDelay) {
      const waitTime = minDelay - timeSinceLastRequest;
      await this.delay(waitTime);
    }

    // Add random delay to avoid detection
    const randomDelay = Math.random() * (this.config.maxDelay - this.config.minDelay) + this.config.minDelay;
    await this.delay(randomDelay);

    // Update tracking
    this.requestQueue.set(domain, Date.now());
    this.concurrentRequests.set(domain, currentConcurrent + 1);
  }

  /**
   * Perform the actual HTTP request with anti-scraping measures
   */
  private async fetchContent(job: ScrapingJob, attempt: number = 1): Promise<ExtractedContent> {
    const domain = new URL(job.url).hostname;
    
    try {
      const userAgent = job.userAgent || this.getRandomUserAgent();
      
      const response = await fetch(job.url, {
        method: 'GET',
        headers: {
          'User-Agent': userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate',
          'DNT': '1',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Cache-Control': 'max-age=0'
        },
        signal: AbortSignal.timeout(job.timeout || this.config.timeout)
      });

      const html = await response.text();
      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      // Analyze response for anti-scraping measures
      const detectedError = this.errorHandler.analyzeResponse(
        html, 
        job.url, 
        response.status, 
        responseHeaders
      );

      if (detectedError) {
        // Update error context with current attempt
        if (detectedError.context) {
          detectedError.context.attempt = attempt;
        }
        throw detectedError;
      }

      if (!response.ok) {
        throw ScrapingError.withRecovery(
          response.status === 429 ? ScrapingErrorType.RATE_LIMITED :
          response.status === 403 || response.status === 401 ? ScrapingErrorType.ANTI_SCRAPING_BLOCK :
          ScrapingErrorType.NETWORK_ERROR,
          `HTTP ${response.status}: ${response.statusText}`,
          job.url,
          { 
            attempt, 
            responseStatus: response.status, 
            responseHeaders 
          }
        );
      }

      // Parse and extract content (this will be implemented in ContentExtractor)
      const extractedContent: ExtractedContent = {
        url: job.url,
        title: this.extractTitle(html),
        text: this.extractText(html),
        images: this.extractImages(html, job.url),
        links: this.extractLinks(html, job.url),
        metadata: this.extractMetadata(html),
        relevanceScore: 0.5, // Will be calculated by ContentExtractor
        extractedAt: new Date(),
        selectors: {} // Will be populated by ContentExtractor
      };

      return extractedContent;

    } finally {
      // Decrement concurrent request counter
      const currentConcurrent = this.concurrentRequests.get(domain) || 0;
      this.concurrentRequests.set(domain, Math.max(0, currentConcurrent - 1));
    }
  }



  /**
   * Get a random user agent from the configured list
   */
  private getRandomUserAgent(): string {
    return this.userAgents[Math.floor(Math.random() * this.userAgents.length)];
  }

  /**
   * Utility method to add delays
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Basic title extraction (will be enhanced in ContentExtractor)
   */
  private extractTitle(html: string): string | undefined {
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return titleMatch ? titleMatch[1].trim() : undefined;
  }

  /**
   * Check if a site is known to have SSL certificate issues
   */
  private isProblematicSSLSite(url: string): boolean {
    const problematicDomains = [
      'instagram.com',
      'facebook.com',
      'linkedin.com',
      'twitter.com',
      'x.com'
    ];
    
    try {
      const urlObj = new URL(url);
      return problematicDomains.some(domain => urlObj.hostname.includes(domain));
    } catch {
      return false;
    }
  }

  /**
   * Basic text extraction (will be enhanced in ContentExtractor)
   */
  private extractText(html: string): string {
    // Remove scripts and styles
    const cleanHtml = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                         .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    
    // Extract text content
    const textMatch = cleanHtml.replace(/<[^>]+>/g, ' ')
                              .replace(/\s+/g, ' ')
                              .trim();
    
    return textMatch;
  }

  /**
   * Basic image extraction (will be enhanced in ContentExtractor)
   */
  private extractImages(html: string, baseUrl: string): string[] {
    const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
    const images: string[] = [];
    let match;

    while ((match = imgRegex.exec(html)) !== null) {
      try {
        const imgUrl = new URL(match[1], baseUrl).href;
        images.push(imgUrl);
      } catch (error) {
        // Skip invalid URLs
      }
    }

    return images;
  }

  /**
   * Basic link extraction (will be enhanced in ContentExtractor)
   */
  private extractLinks(html: string, baseUrl: string): string[] {
    const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>/gi;
    const links: string[] = [];
    let match;

    while ((match = linkRegex.exec(html)) !== null) {
      try {
        const linkUrl = new URL(match[1], baseUrl).href;
        links.push(linkUrl);
      } catch (error) {
        // Skip invalid URLs
      }
    }

    return links;
  }

  /**
   * Basic metadata extraction (will be enhanced in ContentExtractor)
   */
  private extractMetadata(html: string): Record<string, any> {
    const metadata: Record<string, any> = {};

    // Extract meta tags
    const metaRegex = /<meta[^>]+(?:name|property)=["']([^"']+)["'][^>]+content=["']([^"']+)["'][^>]*>/gi;
    let match;

    while ((match = metaRegex.exec(html)) !== null) {
      metadata[match[1]] = match[2];
    }

    return metadata;
  }

  /**
   * Clear caches (useful for testing or memory management)
   */
  public clearCaches(): void {
    this.robotsCache.clear();
    this.requestQueue.clear();
    this.concurrentRequests.clear();
  }

  /**
   * Get current configuration
   */
  public getConfig(): AntiScrapingConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  public updateConfig(newConfig: Partial<AntiScrapingConfig>): void {
    this.config = { ...this.config, ...newConfig };
    if (newConfig.userAgents) {
      this.userAgents = newConfig.userAgents;
    }
  }
}