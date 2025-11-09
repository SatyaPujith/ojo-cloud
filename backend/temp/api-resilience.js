"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWebScrapingResilience = exports.createGoogleSearchResilience = exports.ErrorClassifier = exports.APIResilienceManager = exports.RetryHandler = exports.CircuitBreaker = exports.RateLimiter = exports.CircuitBreakerState = exports.CircuitBreakerConfigSchema = exports.RateLimitConfigSchema = exports.RetryConfigSchema = exports.APIErrorSchema = void 0;
const zod_1 = require("zod");
// ============================================================================
// API Resilience: Error Handling, Rate Limiting, and Circuit Breaker
// ============================================================================
// Error Types and Schemas
exports.APIErrorSchema = zod_1.z.object({
    code: zod_1.z.string(),
    message: zod_1.z.string(),
    statusCode: zod_1.z.number().optional(),
    retryable: zod_1.z.boolean(),
    retryAfter: zod_1.z.number().optional(),
    context: zod_1.z.record(zod_1.z.any()).optional(),
});
exports.RetryConfigSchema = zod_1.z.object({
    maxRetries: zod_1.z.number().min(0).max(10).default(3),
    baseDelay: zod_1.z.number().min(100).max(10000).default(1000),
    maxDelay: zod_1.z.number().min(1000).max(60000).default(30000),
    backoffMultiplier: zod_1.z.number().min(1).max(5).default(2),
    jitter: zod_1.z.boolean().default(true),
});
exports.RateLimitConfigSchema = zod_1.z.object({
    requestsPerWindow: zod_1.z.number().min(1).max(10000).default(100),
    windowSizeMs: zod_1.z.number().min(1000).max(3600000).default(60000),
    burstLimit: zod_1.z.number().min(1).max(1000).default(10),
});
exports.CircuitBreakerConfigSchema = zod_1.z.object({
    failureThreshold: zod_1.z.number().min(1).max(100).default(5),
    resetTimeoutMs: zod_1.z.number().min(1000).max(300000).default(60000),
    halfOpenMaxCalls: zod_1.z.number().min(1).max(10).default(3),
});
// Circuit Breaker States
var CircuitBreakerState;
(function (CircuitBreakerState) {
    CircuitBreakerState["CLOSED"] = "closed";
    CircuitBreakerState["OPEN"] = "open";
    CircuitBreakerState["HALF_OPEN"] = "half-open";
})(CircuitBreakerState || (exports.CircuitBreakerState = CircuitBreakerState = {}));
// Rate Limiter Implementation
class RateLimiter {
    constructor(config) {
        this.config = config;
        this.requests = [];
        this.burstTokens = config.burstLimit;
        this.lastRefill = Date.now();
    }
    /**
     * Check if request is allowed under rate limits
     */
    isAllowed() {
        const now = Date.now();
        // Refill burst tokens
        this.refillBurstTokens(now);
        // Check burst limit first
        if (this.burstTokens > 0) {
            this.burstTokens--;
            this.recordRequest(now);
            return true;
        }
        // Check window-based rate limit
        this.cleanOldRequests(now);
        if (this.requests.length < this.config.requestsPerWindow) {
            this.recordRequest(now);
            return true;
        }
        return false;
    }
    /**
     * Get time until next request is allowed (in milliseconds)
     */
    getRetryAfter() {
        if (this.burstTokens > 0) {
            return 0;
        }
        const now = Date.now();
        this.cleanOldRequests(now);
        if (this.requests.length < this.config.requestsPerWindow) {
            return 0;
        }
        // Return time until oldest request expires
        const oldestRequest = this.requests[0];
        return Math.max(0, oldestRequest + this.config.windowSizeMs - now);
    }
    /**
     * Get current rate limit status
     */
    getStatus() {
        const now = Date.now();
        this.cleanOldRequests(now);
        this.refillBurstTokens(now);
        return {
            requestsInWindow: this.requests.length,
            maxRequests: this.config.requestsPerWindow,
            burstTokens: this.burstTokens,
            maxBurst: this.config.burstLimit,
            retryAfter: this.getRetryAfter(),
        };
    }
    recordRequest(timestamp) {
        this.requests.push(timestamp);
    }
    cleanOldRequests(now) {
        const cutoff = now - this.config.windowSizeMs;
        this.requests = this.requests.filter(timestamp => timestamp > cutoff);
    }
    refillBurstTokens(now) {
        const timeSinceRefill = now - this.lastRefill;
        const tokensToAdd = Math.floor(timeSinceRefill / 1000); // 1 token per second
        if (tokensToAdd > 0) {
            this.burstTokens = Math.min(this.config.burstLimit, this.burstTokens + tokensToAdd);
            this.lastRefill = now;
        }
    }
}
exports.RateLimiter = RateLimiter;
// Circuit Breaker Implementation
class CircuitBreaker {
    constructor(config) {
        this.config = config;
        this.state = CircuitBreakerState.CLOSED;
        this.failures = 0;
        this.lastFailureTime = 0;
        this.halfOpenCalls = 0;
    }
    /**
     * Check if request is allowed through circuit breaker
     */
    isAllowed() {
        const now = Date.now();
        switch (this.state) {
            case CircuitBreakerState.CLOSED:
                return true;
            case CircuitBreakerState.OPEN:
                if (now - this.lastFailureTime >= this.config.resetTimeoutMs) {
                    this.state = CircuitBreakerState.HALF_OPEN;
                    this.halfOpenCalls = 0;
                    return true;
                }
                return false;
            case CircuitBreakerState.HALF_OPEN:
                return this.halfOpenCalls < this.config.halfOpenMaxCalls;
            default:
                return false;
        }
    }
    /**
     * Record successful request
     */
    recordSuccess() {
        if (this.state === CircuitBreakerState.HALF_OPEN) {
            this.halfOpenCalls++;
            if (this.halfOpenCalls >= this.config.halfOpenMaxCalls) {
                this.state = CircuitBreakerState.CLOSED;
                this.failures = 0;
            }
        }
        else if (this.state === CircuitBreakerState.CLOSED) {
            this.failures = 0;
        }
    }
    /**
     * Record failed request
     */
    recordFailure() {
        this.failures++;
        this.lastFailureTime = Date.now();
        if (this.state === CircuitBreakerState.HALF_OPEN) {
            this.state = CircuitBreakerState.OPEN;
        }
        else if (this.failures >= this.config.failureThreshold) {
            this.state = CircuitBreakerState.OPEN;
        }
    }
    /**
     * Get circuit breaker status
     */
    getStatus() {
        const now = Date.now();
        const timeUntilRetry = this.state === CircuitBreakerState.OPEN
            ? Math.max(0, this.config.resetTimeoutMs - (now - this.lastFailureTime))
            : 0;
        return {
            state: this.state,
            failures: this.failures,
            lastFailureTime: this.lastFailureTime,
            timeUntilRetry,
        };
    }
    /**
     * Force circuit breaker to open state
     */
    forceOpen() {
        this.state = CircuitBreakerState.OPEN;
        this.lastFailureTime = Date.now();
    }
    /**
     * Force circuit breaker to closed state
     */
    forceClosed() {
        this.state = CircuitBreakerState.CLOSED;
        this.failures = 0;
    }
}
exports.CircuitBreaker = CircuitBreaker;
// Retry Handler Implementation
class RetryHandler {
    constructor(config) {
        this.config = config;
    }
    /**
     * Execute function with retry logic
     */
    async execute(fn, errorClassifier) {
        let lastError;
        for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
            try {
                const result = await fn();
                return result;
            }
            catch (error) {
                lastError = error;
                // Check if error is retryable
                const isRetryable = errorClassifier ? errorClassifier(lastError) : this.isRetryableError(lastError);
                if (!isRetryable || attempt === this.config.maxRetries) {
                    throw lastError;
                }
                // Calculate delay for next attempt
                const delay = this.calculateDelay(attempt);
                await this.sleep(delay);
            }
        }
        throw lastError;
    }
    /**
     * Calculate delay with exponential backoff and jitter
     */
    calculateDelay(attempt) {
        const exponentialDelay = this.config.baseDelay * Math.pow(this.config.backoffMultiplier, attempt);
        const cappedDelay = Math.min(exponentialDelay, this.config.maxDelay);
        if (this.config.jitter) {
            // Add random jitter (±25%)
            const jitterRange = cappedDelay * 0.25;
            const jitter = (Math.random() - 0.5) * 2 * jitterRange;
            return Math.max(0, cappedDelay + jitter);
        }
        return cappedDelay;
    }
    /**
     * Default retryable error classifier
     */
    isRetryableError(error) {
        // Network errors
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            return true;
        }
        // Timeout errors
        if (error.name === 'AbortError' || error.message.includes('timeout')) {
            return true;
        }
        // HTTP errors (check if it's a fetch response error)
        if ('status' in error) {
            const status = error.status;
            // Retry on 5xx errors and some 4xx errors
            return status >= 500 || status === 429 || status === 408;
        }
        return false;
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
exports.RetryHandler = RetryHandler;
// Comprehensive API Resilience Manager
class APIResilienceManager {
    constructor(rateLimitConfig, circuitBreakerConfig, retryConfig) {
        this.rateLimiter = new RateLimiter(rateLimitConfig);
        this.circuitBreaker = new CircuitBreaker(circuitBreakerConfig);
        this.retryHandler = new RetryHandler(retryConfig);
    }
    /**
     * Execute API call with full resilience features
     */
    async executeWithResilience(apiCall, options) {
        const opts = {
            skipRateLimit: false,
            skipCircuitBreaker: false,
            skipRetry: false,
            ...options,
        };
        // Check rate limiting
        if (!opts.skipRateLimit && !this.rateLimiter.isAllowed()) {
            const retryAfter = this.rateLimiter.getRetryAfter();
            throw this.createAPIError('RATE_LIMIT_EXCEEDED', 'Rate limit exceeded', 429, true, Math.ceil(retryAfter / 1000));
        }
        // Check circuit breaker
        if (!opts.skipCircuitBreaker && !this.circuitBreaker.isAllowed()) {
            const status = this.circuitBreaker.getStatus();
            throw this.createAPIError('CIRCUIT_BREAKER_OPEN', 'Circuit breaker is open', 503, true, Math.ceil(status.timeUntilRetry / 1000));
        }
        // Execute with retry logic
        const executeCall = async () => {
            try {
                const result = await apiCall();
                this.circuitBreaker.recordSuccess();
                return result;
            }
            catch (error) {
                this.circuitBreaker.recordFailure();
                throw error;
            }
        };
        if (opts.skipRetry) {
            return await executeCall();
        }
        else {
            return await this.retryHandler.execute(executeCall, opts.errorClassifier);
        }
    }
    /**
     * Create standardized API error
     */
    createAPIError(code, message, statusCode, retryable = false, retryAfter) {
        return {
            code,
            message,
            statusCode,
            retryable,
            retryAfter,
        };
    }
    /**
     * Get comprehensive status of all resilience components
     */
    getStatus() {
        const rateLimitStatus = this.rateLimiter.getStatus();
        const circuitBreakerStatus = this.circuitBreaker.getStatus();
        const isHealthy = circuitBreakerStatus.state === CircuitBreakerState.CLOSED &&
            rateLimitStatus.retryAfter === 0;
        return {
            rateLimit: rateLimitStatus,
            circuitBreaker: circuitBreakerStatus,
            isHealthy,
        };
    }
    /**
     * Reset all resilience components
     */
    reset() {
        this.circuitBreaker.forceClosed();
        // Rate limiter resets naturally over time
    }
}
exports.APIResilienceManager = APIResilienceManager;
// Error Classification Utilities
class ErrorClassifier {
    /**
     * Classify Google Search API errors
     */
    static isGoogleSearchRetryable(error) {
        if ('status' in error) {
            const status = error.status;
            // Retryable HTTP status codes
            const retryableStatuses = [
                429,
                500,
                502,
                503,
                504, // Gateway Timeout
            ];
            return retryableStatuses.includes(status);
        }
        // Network and timeout errors
        return error.name === 'TypeError' ||
            error.name === 'AbortError' ||
            error.message.includes('timeout') ||
            error.message.includes('network');
    }
    /**
     * Classify web scraping errors
     */
    static isScrapingRetryable(error) {
        if ('status' in error) {
            const status = error.status;
            // Don't retry client errors except rate limiting
            if (status >= 400 && status < 500 && status !== 429) {
                return false;
            }
            return status >= 500 || status === 429;
        }
        return error.name === 'TypeError' ||
            error.name === 'AbortError' ||
            error.message.includes('timeout');
    }
}
exports.ErrorClassifier = ErrorClassifier;
// Factory Functions
function createGoogleSearchResilience() {
    return new APIResilienceManager({
        requestsPerWindow: 100,
        windowSizeMs: 60000,
        burstLimit: 10,
    }, {
        failureThreshold: 5,
        resetTimeoutMs: 60000,
        halfOpenMaxCalls: 3,
    }, {
        maxRetries: 3,
        baseDelay: 1000,
        maxDelay: 30000,
        backoffMultiplier: 2,
        jitter: true,
    });
}
exports.createGoogleSearchResilience = createGoogleSearchResilience;
function createWebScrapingResilience() {
    return new APIResilienceManager({
        requestsPerWindow: 60,
        windowSizeMs: 60000,
        burstLimit: 5,
    }, {
        failureThreshold: 3,
        resetTimeoutMs: 120000,
        halfOpenMaxCalls: 2,
    }, {
        maxRetries: 2,
        baseDelay: 2000,
        maxDelay: 60000,
        backoffMultiplier: 3,
        jitter: true,
    });
}
exports.createWebScrapingResilience = createWebScrapingResilience;
