import { z } from 'zod';

// ============================================================================
// API Resilience: Error Handling, Rate Limiting, and Circuit Breaker
// ============================================================================

// Error Types and Schemas
export const APIErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  statusCode: z.number().optional(),
  retryable: z.boolean(),
  retryAfter: z.number().optional(), // seconds
  context: z.record(z.any()).optional(),
});

export const RetryConfigSchema = z.object({
  maxRetries: z.number().min(0).max(10).default(3),
  baseDelay: z.number().min(100).max(10000).default(1000), // milliseconds
  maxDelay: z.number().min(1000).max(60000).default(30000), // milliseconds
  backoffMultiplier: z.number().min(1).max(5).default(2),
  jitter: z.boolean().default(true),
});

export const RateLimitConfigSchema = z.object({
  requestsPerWindow: z.number().min(1).max(10000).default(100),
  windowSizeMs: z.number().min(1000).max(3600000).default(60000), // 1 minute
  burstLimit: z.number().min(1).max(1000).default(10),
});

export const CircuitBreakerConfigSchema = z.object({
  failureThreshold: z.number().min(1).max(100).default(5),
  resetTimeoutMs: z.number().min(1000).max(300000).default(60000), // 1 minute
  halfOpenMaxCalls: z.number().min(1).max(10).default(3),
});

// TypeScript Interfaces
export type APIError = z.infer<typeof APIErrorSchema>;
export type RetryConfig = z.infer<typeof RetryConfigSchema>;
export type RateLimitConfig = z.infer<typeof RateLimitConfigSchema>;
export type CircuitBreakerConfig = z.infer<typeof CircuitBreakerConfigSchema>;

// Circuit Breaker States
export enum CircuitBreakerState {
  CLOSED = 'closed',
  OPEN = 'open',
  HALF_OPEN = 'half-open',
}

// Rate Limiter Implementation
export class RateLimiter {
  private requests: number[] = [];
  private burstTokens: number;
  private lastRefill: number;
  
  constructor(private config: RateLimitConfig) {
    this.burstTokens = config.burstLimit;
    this.lastRefill = Date.now();
  }

  /**
   * Check if request is allowed under rate limits
   */
  isAllowed(): boolean {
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
  getRetryAfter(): number {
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
  getStatus(): {
    requestsInWindow: number;
    maxRequests: number;
    burstTokens: number;
    maxBurst: number;
    retryAfter: number;
  } {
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

  private recordRequest(timestamp: number): void {
    this.requests.push(timestamp);
  }

  private cleanOldRequests(now: number): void {
    const cutoff = now - this.config.windowSizeMs;
    this.requests = this.requests.filter(timestamp => timestamp > cutoff);
  }

  private refillBurstTokens(now: number): void {
    const timeSinceRefill = now - this.lastRefill;
    const tokensToAdd = Math.floor(timeSinceRefill / 1000); // 1 token per second
    
    if (tokensToAdd > 0) {
      this.burstTokens = Math.min(
        this.config.burstLimit,
        this.burstTokens + tokensToAdd
      );
      this.lastRefill = now;
    }
  }
}

// Circuit Breaker Implementation
export class CircuitBreaker {
  private state: CircuitBreakerState = CircuitBreakerState.CLOSED;
  private failures: number = 0;
  private lastFailureTime: number = 0;
  private halfOpenCalls: number = 0;

  constructor(private config: CircuitBreakerConfig) {}

  /**
   * Check if request is allowed through circuit breaker
   */
  isAllowed(): boolean {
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
  recordSuccess(): void {
    if (this.state === CircuitBreakerState.HALF_OPEN) {
      this.halfOpenCalls++;
      if (this.halfOpenCalls >= this.config.halfOpenMaxCalls) {
        this.state = CircuitBreakerState.CLOSED;
        this.failures = 0;
      }
    } else if (this.state === CircuitBreakerState.CLOSED) {
      this.failures = 0;
    }
  }

  /**
   * Record failed request
   */
  recordFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();

    if (this.state === CircuitBreakerState.HALF_OPEN) {
      this.state = CircuitBreakerState.OPEN;
    } else if (this.failures >= this.config.failureThreshold) {
      this.state = CircuitBreakerState.OPEN;
    }
  }

  /**
   * Get circuit breaker status
   */
  getStatus(): {
    state: CircuitBreakerState;
    failures: number;
    lastFailureTime: number;
    timeUntilRetry: number;
  } {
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
  forceOpen(): void {
    this.state = CircuitBreakerState.OPEN;
    this.lastFailureTime = Date.now();
  }

  /**
   * Force circuit breaker to closed state
   */
  forceClosed(): void {
    this.state = CircuitBreakerState.CLOSED;
    this.failures = 0;
  }
}

// Retry Handler Implementation
export class RetryHandler {
  constructor(private config: RetryConfig) {}

  /**
   * Execute function with retry logic
   */
  async execute<T>(
    fn: () => Promise<T>,
    errorClassifier?: (error: Error) => boolean
  ): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        const result = await fn();
        return result;
      } catch (error) {
        lastError = error as Error;
        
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
    
    throw lastError!;
  }

  /**
   * Calculate delay with exponential backoff and jitter
   */
  private calculateDelay(attempt: number): number {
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
  private isRetryableError(error: Error): boolean {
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
      const status = (error as any).status;
      // Retry on 5xx errors and some 4xx errors
      return status >= 500 || status === 429 || status === 408;
    }
    
    return false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Comprehensive API Resilience Manager
export class APIResilienceManager {
  private rateLimiter: RateLimiter;
  private circuitBreaker: CircuitBreaker;
  private retryHandler: RetryHandler;

  constructor(
    rateLimitConfig: RateLimitConfig,
    circuitBreakerConfig: CircuitBreakerConfig,
    retryConfig: RetryConfig
  ) {
    this.rateLimiter = new RateLimiter(rateLimitConfig);
    this.circuitBreaker = new CircuitBreaker(circuitBreakerConfig);
    this.retryHandler = new RetryHandler(retryConfig);
  }

  /**
   * Execute API call with full resilience features
   */
  async executeWithResilience<T>(
    apiCall: () => Promise<T>,
    options?: {
      skipRateLimit?: boolean;
      skipCircuitBreaker?: boolean;
      skipRetry?: boolean;
      errorClassifier?: (error: Error) => boolean;
    }
  ): Promise<T> {
    const opts = {
      skipRateLimit: false,
      skipCircuitBreaker: false,
      skipRetry: false,
      ...options,
    };

    // Check rate limiting
    if (!opts.skipRateLimit && !this.rateLimiter.isAllowed()) {
      const retryAfter = this.rateLimiter.getRetryAfter();
      throw this.createAPIError(
        'RATE_LIMIT_EXCEEDED',
        'Rate limit exceeded',
        429,
        true,
        Math.ceil(retryAfter / 1000)
      );
    }

    // Check circuit breaker
    if (!opts.skipCircuitBreaker && !this.circuitBreaker.isAllowed()) {
      const status = this.circuitBreaker.getStatus();
      throw this.createAPIError(
        'CIRCUIT_BREAKER_OPEN',
        'Circuit breaker is open',
        503,
        true,
        Math.ceil(status.timeUntilRetry / 1000)
      );
    }

    // Execute with retry logic
    const executeCall = async (): Promise<T> => {
      try {
        const result = await apiCall();
        this.circuitBreaker.recordSuccess();
        return result;
      } catch (error) {
        this.circuitBreaker.recordFailure();
        throw error;
      }
    };

    if (opts.skipRetry) {
      return await executeCall();
    } else {
      return await this.retryHandler.execute(executeCall, opts.errorClassifier);
    }
  }

  /**
   * Create standardized API error
   */
  private createAPIError(
    code: string,
    message: string,
    statusCode?: number,
    retryable: boolean = false,
    retryAfter?: number
  ): APIError {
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
  getStatus(): {
    rateLimit: ReturnType<RateLimiter['getStatus']>;
    circuitBreaker: ReturnType<CircuitBreaker['getStatus']>;
    isHealthy: boolean;
  } {
    const rateLimitStatus = this.rateLimiter.getStatus();
    const circuitBreakerStatus = this.circuitBreaker.getStatus();
    
    const isHealthy = 
      circuitBreakerStatus.state === CircuitBreakerState.CLOSED &&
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
  reset(): void {
    this.circuitBreaker.forceClosed();
    // Rate limiter resets naturally over time
  }
}

// Error Classification Utilities
export class ErrorClassifier {
  /**
   * Classify Google Search API errors
   */
  static isGoogleSearchRetryable(error: Error): boolean {
    if ('status' in error) {
      const status = (error as any).status;
      
      // Retryable HTTP status codes
      const retryableStatuses = [
        429, // Too Many Requests
        500, // Internal Server Error
        502, // Bad Gateway
        503, // Service Unavailable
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
  static isScrapingRetryable(error: Error): boolean {
    if ('status' in error) {
      const status = (error as any).status;
      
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

// Factory Functions
export function createGoogleSearchResilience(): APIResilienceManager {
  return new APIResilienceManager(
    {
      requestsPerWindow: 100, // Google Custom Search API limit
      windowSizeMs: 60000, // 1 minute
      burstLimit: 10,
    },
    {
      failureThreshold: 5,
      resetTimeoutMs: 60000, // 1 minute
      halfOpenMaxCalls: 3,
    },
    {
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 30000,
      backoffMultiplier: 2,
      jitter: true,
    }
  );
}

export function createWebScrapingResilience(): APIResilienceManager {
  return new APIResilienceManager(
    {
      requestsPerWindow: 60, // More conservative for scraping
      windowSizeMs: 60000,
      burstLimit: 5,
    },
    {
      failureThreshold: 3,
      resetTimeoutMs: 120000, // 2 minutes
      halfOpenMaxCalls: 2,
    },
    {
      maxRetries: 2,
      baseDelay: 2000,
      maxDelay: 60000,
      backoffMultiplier: 3,
      jitter: true,
    }
  );
}