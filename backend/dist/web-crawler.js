"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebCrawler = void 0;
const robots_parser_1 = __importDefault(require("robots-parser"));
const web_scraping_types_1 = require("./web-scraping-types");
const scraping_error_handler_1 = require("./scraping-error-handler");
/**
 * We
bCrawler with anti-scraping measures
 * Implements HTTP client with user agent rotation, delays, robots.txt compliance,
 * and request throttling mechanisms
 */
class WebCrawler {
    constructor(config) {
        this.requestQueue = new Map(); // domain -> last request time
        this.concurrentRequests = new Map(); // domain -> active requests
        this.robotsCache = new Map(); // domain -> robots parser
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
        this.errorHandler = new scraping_error_handler_1.ScrapingErrorHandler();
    }
    /**
     * Main crawling method that respects anti-scraping measures
     */
    async crawl(job) {
        const startTime = Date.now();
        let attempts = 0;
        let lastError = null;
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
                // Check robots.txt compliance if enabled
                if (this.config.respectRobots) {
                    const robotsResult = await this.checkRobots(job.url);
                    if (!robotsResult.allowed) {
                        throw web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.ROBOTS_BLOCKED, `Robots.txt disallows crawling ${job.url}`, job.url, { attempt: attempts });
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
            }
            catch (error) {
                lastError = error instanceof web_scraping_types_1.ScrapingError ? error :
                    web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.NETWORK_ERROR, error instanceof Error ? error.message : 'Unknown error', job.url, { attempt: attempts });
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
                    }
                    else if (recoveryResult.action === 'fallback') {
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
    async checkRobots(url) {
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
            // Fetch robots.txt
            const response = await fetch(robotsUrl, {
                method: 'GET',
                headers: {
                    'User-Agent': this.getRandomUserAgent()
                },
                signal: AbortSignal.timeout(5000) // 5 second timeout for robots.txt
            });
            let robotsText = '';
            if (response.ok) {
                robotsText = await response.text();
            }
            // Parse robots.txt
            const robots = (0, robots_parser_1.default)(robotsUrl, robotsText);
            this.robotsCache.set(domain, robots);
            const userAgent = this.getRandomUserAgent();
            return {
                allowed: robots.isAllowed(url, userAgent) ?? true,
                crawlDelay: robots.getCrawlDelay(userAgent),
                userAgent
            };
        }
        catch (error) {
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
    async applyRateLimit(url) {
        const domain = new URL(url).hostname;
        // Check concurrent requests limit
        const currentConcurrent = this.concurrentRequests.get(domain) || 0;
        if (currentConcurrent >= this.config.maxConcurrent) {
            throw new web_scraping_types_1.ScrapingError(web_scraping_types_1.ScrapingErrorType.RATE_LIMITED, `Too many concurrent requests to ${domain}`, true, url);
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
    async fetchContent(job, attempt = 1) {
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
            const responseHeaders = {};
            response.headers.forEach((value, key) => {
                responseHeaders[key] = value;
            });
            // Analyze response for anti-scraping measures
            const detectedError = this.errorHandler.analyzeResponse(html, job.url, response.status, responseHeaders);
            if (detectedError) {
                // Update error context with current attempt
                if (detectedError.context) {
                    detectedError.context.attempt = attempt;
                }
                throw detectedError;
            }
            if (!response.ok) {
                throw web_scraping_types_1.ScrapingError.withRecovery(response.status === 429 ? web_scraping_types_1.ScrapingErrorType.RATE_LIMITED :
                    response.status === 403 || response.status === 401 ? web_scraping_types_1.ScrapingErrorType.ANTI_SCRAPING_BLOCK :
                        web_scraping_types_1.ScrapingErrorType.NETWORK_ERROR, `HTTP ${response.status}: ${response.statusText}`, job.url, {
                    attempt,
                    responseStatus: response.status,
                    responseHeaders
                });
            }
            // Parse and extract content (this will be implemented in ContentExtractor)
            const extractedContent = {
                url: job.url,
                title: this.extractTitle(html),
                text: this.extractText(html),
                images: this.extractImages(html, job.url),
                links: this.extractLinks(html, job.url),
                metadata: this.extractMetadata(html),
                relevanceScore: 0.5,
                extractedAt: new Date(),
                selectors: {} // Will be populated by ContentExtractor
            };
            return extractedContent;
        }
        finally {
            // Decrement concurrent request counter
            const currentConcurrent = this.concurrentRequests.get(domain) || 0;
            this.concurrentRequests.set(domain, Math.max(0, currentConcurrent - 1));
        }
    }
    /**
     * Get a random user agent from the configured list
     */
    getRandomUserAgent() {
        return this.userAgents[Math.floor(Math.random() * this.userAgents.length)];
    }
    /**
     * Utility method to add delays
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    /**
     * Basic title extraction (will be enhanced in ContentExtractor)
     */
    extractTitle(html) {
        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
        return titleMatch ? titleMatch[1].trim() : undefined;
    }
    /**
     * Basic text extraction (will be enhanced in ContentExtractor)
     */
    extractText(html) {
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
    extractImages(html, baseUrl) {
        const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
        const images = [];
        let match;
        while ((match = imgRegex.exec(html)) !== null) {
            try {
                const imgUrl = new URL(match[1], baseUrl).href;
                images.push(imgUrl);
            }
            catch (error) {
                // Skip invalid URLs
            }
        }
        return images;
    }
    /**
     * Basic link extraction (will be enhanced in ContentExtractor)
     */
    extractLinks(html, baseUrl) {
        const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>/gi;
        const links = [];
        let match;
        while ((match = linkRegex.exec(html)) !== null) {
            try {
                const linkUrl = new URL(match[1], baseUrl).href;
                links.push(linkUrl);
            }
            catch (error) {
                // Skip invalid URLs
            }
        }
        return links;
    }
    /**
     * Basic metadata extraction (will be enhanced in ContentExtractor)
     */
    extractMetadata(html) {
        const metadata = {};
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
    clearCaches() {
        this.robotsCache.clear();
        this.requestQueue.clear();
        this.concurrentRequests.clear();
    }
    /**
     * Get current configuration
     */
    getConfig() {
        return { ...this.config };
    }
    /**
     * Update configuration
     */
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        if (newConfig.userAgents) {
            this.userAgents = newConfig.userAgents;
        }
    }
}
exports.WebCrawler = WebCrawler;
