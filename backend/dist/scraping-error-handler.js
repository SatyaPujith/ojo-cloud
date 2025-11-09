"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScrapingErrorHandler = void 0;
const web_scraping_types_1 = require("./web-scraping-types");
/**
 * Comprehensive error handler for web scraping failures
 * Handles anti-scraping blocks, CAPTCHA scenarios, and implements graceful degradation
 */
class ScrapingErrorHandler {
    constructor(config, customPatterns) {
        this.errorStats = new Map();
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
            ...web_scraping_types_1.DEFAULT_ANTI_SCRAPING_PATTERNS,
            ...customPatterns
        };
    }
    /**
     * Analyze response content and detect anti-scraping measures
     */
    analyzeResponse(html, url, responseStatus, responseHeaders) {
        const lowerHtml = html.toLowerCase();
        const context = {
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
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.CAPTCHA_DETECTED, `CAPTCHA detected: ${indicator}`, url, context);
            }
        }
        // Check for Cloudflare protection
        for (const indicator of this.patterns.cloudflareIndicators) {
            if (lowerHtml.includes(indicator.toLowerCase())) {
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.CLOUDFLARE_PROTECTION, `Cloudflare protection detected: ${indicator}`, url, context);
            }
        }
        // Check for IP blocking
        for (const indicator of this.patterns.ipBlockIndicators) {
            if (lowerHtml.includes(indicator.toLowerCase())) {
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.IP_BLOCKED, `IP blocked: ${indicator}`, url, context);
            }
        }
        // Check for JavaScript requirements
        for (const indicator of this.patterns.jsRequiredIndicators) {
            if (lowerHtml.includes(indicator.toLowerCase())) {
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.JAVASCRIPT_REQUIRED, `JavaScript required: ${indicator}`, url, context);
            }
        }
        // Check for authentication requirements
        for (const indicator of this.patterns.authRequiredIndicators) {
            if (lowerHtml.includes(indicator.toLowerCase())) {
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.AUTHENTICATION_REQUIRED, `Authentication required: ${indicator}`, url, context);
            }
        }
        // Check for geolocation blocking
        for (const indicator of this.patterns.geoBlockIndicators) {
            if (lowerHtml.includes(indicator.toLowerCase())) {
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.GEOLOCATION_BLOCKED, `Geolocation blocked: ${indicator}`, url, context);
            }
        }
        // Check response status codes
        if (responseStatus) {
            if (responseStatus === 429) {
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.RATE_LIMITED, 'Rate limited by server', url, context);
            }
            else if (responseStatus === 403) {
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.ANTI_SCRAPING_BLOCK, 'Access forbidden - possible anti-scraping measure', url, context);
            }
            else if (responseStatus === 503) {
                return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.TEMPORARY_UNAVAILABLE, 'Service temporarily unavailable', url, context);
            }
        }
        // Check for suspicious redirects or empty content
        if (html.trim().length < 100) {
            return web_scraping_types_1.ScrapingError.withRecovery(web_scraping_types_1.ScrapingErrorType.CONTENT_NOT_FOUND, 'Insufficient content - possible anti-scraping measure', url, context);
        }
        return null; // No anti-scraping measures detected
    }
    /**
     * Handle scraping error with appropriate recovery strategy
     */
    async handleError(error) {
        this.trackError(error);
        if (this.config.logErrors) {
            console.error(`Scraping error [${error.type}]: ${error.message}`, {
                url: error.url,
                context: error.context
            });
        }
        const strategy = error.recoveryStrategy || web_scraping_types_1.ScrapingError.getRecoveryStrategy(error.type);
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
    async handleRetry(error, strategy) {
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
    async handleGracefulDegradation(error, strategy) {
        if (!this.config.enableGracefulDegradation) {
            return {
                success: false,
                action: 'skipped',
                error
            };
        }
        const degradedResponse = {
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
    async handleSkip(error, strategy) {
        const degradedResponse = strategy.degradedResponse || {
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
    async handleFallback(error, strategy) {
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
    hasFallbackOptions(error) {
        return this.getFallbackOptions(error).length > 0;
    }
    /**
     * Get fallback options based on the error and platform
     */
    getFallbackOptions(error) {
        const fallbacks = [];
        const url = error.url || '';
        // Platform-specific fallbacks
        if (url.includes('linkedin.com')) {
            fallbacks.push('Google search for LinkedIn profile', 'Alternative professional networks');
        }
        else if (url.includes('github.com')) {
            fallbacks.push('GitHub API', 'GitLab profile search', 'Stack Overflow profile');
        }
        else if (url.includes('scholar.google.com')) {
            fallbacks.push('ResearchGate', 'ORCID', 'Academia.edu');
        }
        else if (url.includes('geeksforgeeks.org')) {
            fallbacks.push('HackerRank profile', 'LeetCode profile', 'CodeChef profile');
        }
        // General fallbacks
        fallbacks.push('Google search', 'Social media search', 'Professional directory search');
        return fallbacks;
    }
    /**
     * Extract any partial data that might be available despite the error
     */
    extractPartialData(error) {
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
            }
            catch (e) {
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
    getAlternativeSources(error) {
        const url = error.url || '';
        const domain = this.extractDomain(url);
        const alternatives = [];
        // Add search engines as alternatives
        alternatives.push(`https://www.google.com/search?q=site:${domain}`);
        alternatives.push(`https://web.archive.org/web/*/${url}`);
        return alternatives;
    }
    /**
     * Calculate when to retry based on error type and frequency
     */
    calculateRetryAfter(error) {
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
    trackError(error) {
        const errorKey = `${error.type}-${this.extractDomain(error.url || '')}`;
        const existing = this.errorStats.get(errorKey);
        if (existing) {
            existing.count++;
            existing.lastSeen = new Date();
        }
        else {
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
    cleanupErrorStats() {
        const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
        const keysToDelete = [];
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
    extractDomain(url) {
        try {
            return new URL(url).hostname;
        }
        catch {
            return 'unknown';
        }
    }
    /**
     * Get error statistics for monitoring
     */
    getErrorStats() {
        return Object.fromEntries(this.errorStats);
    }
    /**
     * Reset error statistics
     */
    resetErrorStats() {
        this.errorStats.clear();
    }
    /**
     * Update configuration
     */
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
    }
    /**
     * Update anti-scraping patterns
     */
    updatePatterns(newPatterns) {
        this.patterns = { ...this.patterns, ...newPatterns };
    }
    /**
     * Check if a URL should be skipped based on error history
     */
    shouldSkipUrl(url) {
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
exports.ScrapingErrorHandler = ScrapingErrorHandler;
