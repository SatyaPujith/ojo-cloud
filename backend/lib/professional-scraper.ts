/**
 * Professional Web Scraper
 * 
 * A robust, production-ready web scraping service with proper error handling,
 * rate limiting, and graceful degradation for person data collection.
 */

import { ScrapingJob, ScrapingResult, ScrapingError, ScrapingErrorType } from './web-scraping-types';

export interface ScrapingConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  timeout: number;
  respectRobots: boolean;
  userAgent: string;
}

export class ProfessionalScraper {
  private config: ScrapingConfig;
  private requestQueue: Map<string, number> = new Map();

  constructor(config?: Partial<ScrapingConfig>) {
    this.config = {
      maxRetries: 3,
      baseDelay: 2000,
      maxDelay: 10000,
      timeout: 15000,
      respectRobots: true,
      userAgent: 'Mozilla/5.0 (compatible; PersonSearchBot/1.0)',
      ...config
    };
  }

  /**
   * Scrape content from a URL with professional error handling
   */
  async scrapeUrl(url: string): Promise<ScrapingResult> {
    const startTime = Date.now();
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.config.maxRetries; attempt++) {
      try {
        // Apply rate limiting
        await this.applyRateLimit(url);

        // Perform the request
        const response = await this.performRequest(url, attempt);
        
        if (response.ok) {
          const htmlContent = await response.text();
          const basicInfo = this.extractBasicInfo(htmlContent, url);
          
          return {
            success: true,
            content: {
              url,
              title: basicInfo.title,
              text: htmlContent,
              images: [],
              links: [],
              metadata: {
                statusCode: response.status,
                contentType: response.headers.get('content-type'),
                contentLength: response.headers.get('content-length')
              },
              relevanceScore: 0.5, // Default relevance score
              extractedAt: new Date(),
              selectors: {}
            },
            attempts: attempt,
            duration: Date.now() - startTime
          };
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

      } catch (error) {
        lastError = error as Error;
        console.warn(`Scraping attempt ${attempt} failed for ${url}: ${lastError.message}`);

        // Wait before retry (exponential backoff)
        if (attempt < this.config.maxRetries) {
          const delay = Math.min(
            this.config.baseDelay * Math.pow(2, attempt - 1),
            this.config.maxDelay
          );
          await this.delay(delay);
        }
      }
    }

    // All attempts failed
    return {
      success: false,
      error: {
        code: this.categorizeError(lastError),
        message: lastError?.message || 'Unknown scraping error',
        retryable: this.isRetryableError(lastError)
      },
      attempts: this.config.maxRetries,
      duration: Date.now() - startTime
    };
  }

  /**
   * Perform HTTP request with proper headers and timeout
   */
  private async performRequest(url: string, attempt: number): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': this.config.userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      return response;

    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  /**
   * Apply rate limiting between requests
   */
  private async applyRateLimit(url: string): Promise<void> {
    const domain = new URL(url).hostname;
    const lastRequest = this.requestQueue.get(domain) || 0;
    const timeSinceLastRequest = Date.now() - lastRequest;
    
    if (timeSinceLastRequest < this.config.baseDelay) {
      const waitTime = this.config.baseDelay - timeSinceLastRequest;
      await this.delay(waitTime);
    }
    
    this.requestQueue.set(domain, Date.now());
  }

  /**
   * Categorize error for proper handling
   */
  private categorizeError(error: Error | null): string {
    if (!error) return 'UNKNOWN_ERROR';
    
    const message = error.message.toLowerCase();
    
    if (message.includes('timeout') || message.includes('aborted')) {
      return 'TIMEOUT_ERROR';
    }
    if (message.includes('network') || message.includes('fetch')) {
      return 'NETWORK_ERROR';
    }
    if (message.includes('403') || message.includes('forbidden')) {
      return 'ACCESS_DENIED';
    }
    if (message.includes('404') || message.includes('not found')) {
      return 'NOT_FOUND';
    }
    if (message.includes('429') || message.includes('rate limit')) {
      return 'RATE_LIMITED';
    }
    if (message.includes('robots') || message.includes('blocked')) {
      return 'ROBOTS_BLOCKED';
    }
    
    return 'SCRAPING_ERROR';
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: Error | null): boolean {
    if (!error) return false;
    
    const message = error.message.toLowerCase();
    
    // Don't retry these errors
    if (message.includes('403') || 
        message.includes('404') || 
        message.includes('robots') ||
        message.includes('blocked')) {
      return false;
    }
    
    // Retry network, timeout, and rate limit errors
    return true;
  }

  /**
   * Simple delay utility
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Extract basic information from HTML content
   */
  extractBasicInfo(html: string, url: string): {
    title?: string;
    description?: string;
    keywords?: string[];
  } {
    try {
      // Simple regex-based extraction (more reliable than full DOM parsing)
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
      const keywordsMatch = html.match(/<meta[^>]*name=["']keywords["'][^>]*content=["']([^"']+)["']/i);

      return {
        title: titleMatch?.[1]?.trim(),
        description: descMatch?.[1]?.trim(),
        keywords: keywordsMatch?.[1]?.split(',').map(k => k.trim()).filter(Boolean)
      };
    } catch (error) {
      console.warn(`Failed to extract basic info from ${url}:`, error);
      return {};
    }
  }

  /**
   * Check if URL is likely to be scrapable
   */
  isScrapableUrl(url: string): boolean {
    try {
      const urlObj = new URL(url);
      
      // Skip known problematic domains
      const problematicDomains = [
        'facebook.com',
        'instagram.com',
        'twitter.com',
        'x.com',
        'tiktok.com',
        'snapchat.com'
      ];
      
      return !problematicDomains.some(domain => 
        urlObj.hostname.includes(domain)
      );
    } catch {
      return false;
    }
  }
}

// Export a configured instance
export const professionalScraper = new ProfessionalScraper({
  maxRetries: 2,
  baseDelay: 3000,
  maxDelay: 15000,
  timeout: 20000,
  respectRobots: true
});