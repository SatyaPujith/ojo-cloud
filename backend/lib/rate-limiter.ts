import { InMemoryCache } from './in-memory-cache';

export interface RateLimitConfig {
    windowMs: number; // Time window in milliseconds
    maxRequests: number; // Maximum requests per window
    keyGenerator?: (identifier: string) => string;
    skipSuccessfulRequests?: boolean;
    skipFailedRequests?: boolean;
    message?: string;
}

export interface RateLimitResult {
    allowed: boolean;
    remaining: number;
    resetTime: number;
    totalHits: number;
}

export interface RateLimitInfo {
    totalHits: number;
    resetTime: number;
    remaining: number;
}

/**
 * In-memory rate limiter for API endpoints
 */
export class RateLimiter {
    private cache: InMemoryCache;
    protected config: Required<RateLimitConfig>;

    constructor(config: RateLimitConfig) {
        this.config = {
            keyGenerator: (id: string) => `rate_limit:${id}`,
            skipSuccessfulRequests: false,
            skipFailedRequests: false,
            message: 'Too many requests, please try again later.',
            ...config
        };

        this.cache = new InMemoryCache({
            defaultTTL: Math.ceil(this.config.windowMs / 1000),
            maxSize: 10000,
            cleanupInterval: 60000 // Clean up every minute
        });
    }

    /**
     * Check if request is allowed and update counters
     */
    async checkLimit(identifier: string): Promise<RateLimitResult> {
        const key = this.config.keyGenerator(identifier);
        const now = Date.now();
        const windowStart = now - this.config.windowMs;

        // Get current rate limit info
        let info = this.cache.get<RateLimitInfo>(key);

        if (!info || info.resetTime <= now) {
            // Create new window
            info = {
                totalHits: 0,
                resetTime: now + this.config.windowMs,
                remaining: this.config.maxRequests
            };
        }

        // Increment hit count
        info.totalHits++;
        info.remaining = Math.max(0, this.config.maxRequests - info.totalHits);

        // Update cache
        const ttl = Math.ceil((info.resetTime - now) / 1000);
        this.cache.set<RateLimitInfo>(key, info, ttl);

        const allowed = info.totalHits <= this.config.maxRequests;

        return {
            allowed,
            remaining: info.remaining,
            resetTime: info.resetTime,
            totalHits: info.totalHits
        };
    }

    /**
     * Get current rate limit status without incrementing
     */
    async getStatus(identifier: string): Promise<RateLimitInfo | null> {
        const key = this.config.keyGenerator(identifier);
        return this.cache.get<RateLimitInfo>(key) || null;
    }

    /**
     * Reset rate limit for specific identifier
     */
    async reset(identifier: string): Promise<void> {
        const key = this.config.keyGenerator(identifier);
        this.cache.delete(key);
    }

    /**
     * Get rate limit headers for HTTP responses
     */
    getHeaders(result: RateLimitResult): Record<string, string> {
        return {
            'X-RateLimit-Limit': this.config.maxRequests.toString(),
            'X-RateLimit-Remaining': result.remaining.toString(),
            'X-RateLimit-Reset': Math.ceil(result.resetTime / 1000).toString(),
            'X-RateLimit-Window': this.config.windowMs.toString()
        };
    }
}

/**
 * Pre-configured rate limiters for different API endpoints
 */
export class APIRateLimiters {
    // General API rate limiter - 100 requests per 15 minutes
    static readonly general = new RateLimiter({
        windowMs: 15 * 60 * 1000, // 15 minutes
        maxRequests: 100,
        message: 'Too many API requests, please try again later.'
    });

    // Search API rate limiter - 20 searches per 5 minutes
    static readonly search = new RateLimiter({
        windowMs: 5 * 60 * 1000, // 5 minutes
        maxRequests: 20,
        message: 'Too many search requests, please try again later.'
    });

    // Data fetching rate limiter - 10 comprehensive fetches per 10 minutes
    static readonly dataFetch = new RateLimiter({
        windowMs: 10 * 60 * 1000, // 10 minutes
        maxRequests: 10,
        message: 'Too many data fetch requests, please try again later.'
    });

    // Scraping rate limiter - 50 scraping requests per hour
    static readonly scraping = new RateLimiter({
        windowMs: 60 * 60 * 1000, // 1 hour
        maxRequests: 50,
        message: 'Scraping rate limit exceeded, please try again later.'
    });
}

/**
 * Middleware function for Next.js API routes
 */
export function withRateLimit(
    rateLimiter: RateLimiter,
    getIdentifier: (request: Request) => string = (req) => {
        // Default: use IP address from headers
        const forwarded = req.headers.get('x-forwarded-for');
        const realIP = req.headers.get('x-real-ip');
        return forwarded?.split(',')[0] || realIP || 'unknown';
    }
) {
    return async function rateLimitMiddleware(
        request: Request,
        handler: () => Promise<Response>
    ): Promise<Response> {
        try {
            const identifier = getIdentifier(request);
            const result = await rateLimiter.checkLimit(identifier);

            if (!result.allowed) {
                const headers = rateLimiter.getHeaders(result);
                return new Response(
                    JSON.stringify({
                        error: 'Rate limit exceeded',
                        message: 'Too many requests, please try again later.',
                        retryAfter: Math.ceil((result.resetTime - Date.now()) / 1000)
                    }),
                    {
                        status: 429,
                        headers: {
                            'Content-Type': 'application/json',
                            ...headers
                        }
                    }
                );
            }

            // Execute the handler
            const response = await handler();

            // Add rate limit headers to successful responses
            const headers = rateLimiter.getHeaders(result);
            Object.entries(headers).forEach(([key, value]) => {
                response.headers.set(key, value);
            });

            return response;

        } catch (error) {
            console.error('Rate limiting error:', error);
            // If rate limiting fails, allow the request to proceed
            return handler();
        }
    };
}

/**
 * IP-based rate limiting with additional security checks
 */
export class SecurityRateLimiter extends RateLimiter {
    private suspiciousIPs: Set<string> = new Set();
    private blockedIPs: Set<string> = new Set();

    constructor(config: RateLimitConfig) {
        super(config);
    }

    /**
     * Enhanced rate limiting with security checks
     */
    async checkSecureLimit(
        identifier: string,
        additionalContext?: {
            userAgent?: string;
            endpoint?: string;
            method?: string;
        }
    ): Promise<RateLimitResult & { blocked: boolean; suspicious: boolean }> {
        // Check if IP is blocked
        if (this.blockedIPs.has(identifier)) {
            return {
                allowed: false,
                remaining: 0,
                resetTime: Date.now() + this.config.windowMs,
                totalHits: this.config.maxRequests + 1,
                blocked: true,
                suspicious: true
            };
        }

        const result = await this.checkLimit(identifier);

        // Security analysis
        const suspicious = this.analyzeSuspiciousActivity(identifier, additionalContext);

        // Auto-block if too many violations
        if (!result.allowed && result.totalHits > this.config.maxRequests * 2) {
            this.blockedIPs.add(identifier);
            console.warn(`🚫 Blocked IP ${identifier} for excessive rate limit violations`);
        }

        if (suspicious) {
            this.suspiciousIPs.add(identifier);
            console.warn(`⚠️ Marked IP ${identifier} as suspicious`);
        }

        return {
            ...result,
            blocked: this.blockedIPs.has(identifier),
            suspicious: suspicious || this.suspiciousIPs.has(identifier)
        };
    }

    /**
     * Analyze request patterns for suspicious activity
     */
    private analyzeSuspiciousActivity(
        identifier: string,
        context?: {
            userAgent?: string;
            endpoint?: string;
            method?: string;
        }
    ): boolean {
        if (!context) return false;

        const suspiciousPatterns = [
            // Bot-like user agents
            /bot|crawler|spider|scraper/i,
            // Missing or suspicious user agents
            /^$/,
            /curl|wget|python|java/i,
            // Automated tools
            /postman|insomnia|httpie/i
        ];

        if (context.userAgent) {
            return suspiciousPatterns.some(pattern => pattern.test(context.userAgent!));
        }

        return false;
    }

    /**
     * Manually block an IP address
     */
    blockIP(ip: string): void {
        this.blockedIPs.add(ip);
        console.warn(`🚫 Manually blocked IP: ${ip}`);
    }

    /**
     * Unblock an IP address
     */
    unblockIP(ip: string): void {
        this.blockedIPs.delete(ip);
        this.suspiciousIPs.delete(ip);
        console.info(`✅ Unblocked IP: ${ip}`);
    }

    /**
     * Get security statistics
     */
    getSecurityStats(): {
        blockedIPs: number;
        suspiciousIPs: number;
        blockedList: string[];
        suspiciousList: string[];
    } {
        return {
            blockedIPs: this.blockedIPs.size,
            suspiciousIPs: this.suspiciousIPs.size,
            blockedList: Array.from(this.blockedIPs),
            suspiciousList: Array.from(this.suspiciousIPs)
        };
    }
}