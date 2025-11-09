import { z } from 'zod';

// Scraping job configuration
export const ScrapingJobSchema = z.object({
  url: z.string().url(),
  targetSelectors: z.array(z.object({
    selector: z.string(),
    attribute: z.string().optional(),
    required: z.boolean().default(false)
  })),
  priority: z.number().min(1).max(10).default(5),
  retryCount: z.number().min(0).max(5).default(3),
  timeout: z.number().min(1000).max(30000).default(10000),
  respectRobots: z.boolean().default(true),
  userAgent: z.string().optional(),
  delay: z.number().min(0).max(10000).default(1000)
});

export type ScrapingJob = z.infer<typeof ScrapingJobSchema>;

// Content selector for extracting specific data
export interface ContentSelector {
  selector: string;
  attribute?: string;
  required?: boolean;
}

// Extracted content from web scraping
export const ExtractedContentSchema = z.object({
  url: z.string().url(),
  title: z.string().optional(),
  text: z.string(),
  images: z.array(z.string()),
  links: z.array(z.string()),
  metadata: z.record(z.any()),
  relevanceScore: z.number().min(0).max(1),
  extractedAt: z.date(),
  selectors: z.record(z.any())
});

export type ExtractedContent = z.infer<typeof ExtractedContentSchema>;

// Scraping result with error handling
export interface ScrapingResult {
  success: boolean;
  content?: ExtractedContent;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
  attempts: number;
  duration: number;
  degradedResponse?: DegradedResponse;
}

// Robots.txt compliance result
export interface RobotsResult {
  allowed: boolean;
  crawlDelay?: number;
  userAgent: string;
}

// Anti-scraping configuration
export interface AntiScrapingConfig {
  userAgents: string[];
  minDelay: number;
  maxDelay: number;
  maxConcurrent: number;
  respectRobots: boolean;
  retryAttempts: number;
  timeout: number;
}

// Platform-specific scraping configuration
export interface PlatformScrapingConfig {
  platform: string;
  baseUrl: string;
  profileUrlPattern: RegExp;
  selectors: {
    name?: ContentSelector;
    title?: ContentSelector;
    company?: ContentSelector;
    location?: ContentSelector;
    bio?: ContentSelector;
    image?: ContentSelector;
    links?: ContentSelector[];
    skills?: ContentSelector;
    experience?: ContentSelector[];
  };
  antiScrapingConfig: AntiScrapingConfig;
}

// Scraping error types
export enum ScrapingErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT = 'TIMEOUT',
  ROBOTS_BLOCKED = 'ROBOTS_BLOCKED',
  RATE_LIMITED = 'RATE_LIMITED',
  CAPTCHA_DETECTED = 'CAPTCHA_DETECTED',
  CONTENT_NOT_FOUND = 'CONTENT_NOT_FOUND',
  PARSING_ERROR = 'PARSING_ERROR',
  ANTI_SCRAPING_BLOCK = 'ANTI_SCRAPING_BLOCK',
  CLOUDFLARE_PROTECTION = 'CLOUDFLARE_PROTECTION',
  IP_BLOCKED = 'IP_BLOCKED',
  JAVASCRIPT_REQUIRED = 'JAVASCRIPT_REQUIRED',
  AUTHENTICATION_REQUIRED = 'AUTHENTICATION_REQUIRED',
  GEOLOCATION_BLOCKED = 'GEOLOCATION_BLOCKED',
  TEMPORARY_UNAVAILABLE = 'TEMPORARY_UNAVAILABLE'
}

export interface ErrorRecoveryStrategy {
  type: 'retry' | 'fallback' | 'skip' | 'degrade';
  delay?: number;
  maxAttempts?: number;
  fallbackUrl?: string;
  degradedResponse?: any;
}

export interface ScrapingErrorContext {
  url: string;
  platform?: string;
  userAgent?: string;
  attempt: number;
  timestamp: Date;
  responseStatus?: number;
  responseHeaders?: Record<string, string>;
  htmlSnippet?: string;
}

export class ScrapingError extends Error {
  constructor(
    public type: ScrapingErrorType,
    message: string,
    public retryable: boolean = false,
    public url?: string,
    public context?: ScrapingErrorContext,
    public recoveryStrategy?: ErrorRecoveryStrategy
  ) {
    super(message);
    this.name = 'ScrapingError';
  }

  /**
   * Create error with automatic recovery strategy assignment
   */
  static withRecovery(
    type: ScrapingErrorType,
    message: string,
    url: string,
    context?: Partial<ScrapingErrorContext>
  ): ScrapingError {
    const fullContext: ScrapingErrorContext = {
      url,
      attempt: 1,
      timestamp: new Date(),
      ...context
    };

    const recoveryStrategy = ScrapingError.getRecoveryStrategy(type);
    const retryable = recoveryStrategy.type === 'retry';

    return new ScrapingError(type, message, retryable, url, fullContext, recoveryStrategy);
  }

  /**
   * Get appropriate recovery strategy for error type
   */
  static getRecoveryStrategy(errorType: ScrapingErrorType): ErrorRecoveryStrategy {
    switch (errorType) {
      case ScrapingErrorType.NETWORK_ERROR:
      case ScrapingErrorType.TIMEOUT:
      case ScrapingErrorType.TEMPORARY_UNAVAILABLE:
        return {
          type: 'retry',
          delay: 2000,
          maxAttempts: 3
        };

      case ScrapingErrorType.RATE_LIMITED:
        return {
          type: 'retry',
          delay: 5000,
          maxAttempts: 2
        };

      case ScrapingErrorType.CAPTCHA_DETECTED:
      case ScrapingErrorType.CLOUDFLARE_PROTECTION:
      case ScrapingErrorType.IP_BLOCKED:
        return {
          type: 'degrade',
          degradedResponse: {
            success: false,
            reason: 'Anti-scraping protection detected',
            fallbackAvailable: true
          }
        };

      case ScrapingErrorType.AUTHENTICATION_REQUIRED:
      case ScrapingErrorType.GEOLOCATION_BLOCKED:
        return {
          type: 'skip',
          degradedResponse: {
            success: false,
            reason: 'Access restricted',
            fallbackAvailable: false
          }
        };

      case ScrapingErrorType.ROBOTS_BLOCKED:
        return {
          type: 'skip',
          degradedResponse: {
            success: false,
            reason: 'Robots.txt disallows access',
            fallbackAvailable: false
          }
        };

      case ScrapingErrorType.JAVASCRIPT_REQUIRED:
        return {
          type: 'fallback',
          degradedResponse: {
            success: false,
            reason: 'JavaScript rendering required',
            fallbackAvailable: true
          }
        };

      default:
        return {
          type: 'retry',
          delay: 1000,
          maxAttempts: 1
        };
    }
  }
}

// Graceful degradation response
export interface DegradedResponse {
  success: false;
  reason: string;
  fallbackAvailable: boolean;
  partialData?: any;
  alternativeSources?: string[];
  retryAfter?: number;
}

// Error handling configuration
export interface ErrorHandlingConfig {
  maxRetries: number;
  retryDelay: number;
  enableFallbacks: boolean;
  enableGracefulDegradation: boolean;
  logErrors: boolean;
  notifyOnCriticalErrors: boolean;
}

// Anti-scraping detection patterns
export interface AntiScrapingPatterns {
  captchaIndicators: string[];
  cloudflareIndicators: string[];
  ipBlockIndicators: string[];
  jsRequiredIndicators: string[];
  authRequiredIndicators: string[];
  geoBlockIndicators: string[];
}

// Default anti-scraping detection patterns
export const DEFAULT_ANTI_SCRAPING_PATTERNS: AntiScrapingPatterns = {
  captchaIndicators: [
    'captcha',
    'recaptcha',
    'hcaptcha',
    'please verify you are human',
    'security check',
    'bot detection',
    'verify your identity',
    'prove you are not a robot',
    'complete the security check'
  ],
  cloudflareIndicators: [
    'cloudflare',
    'checking your browser',
    'ddos protection',
    'security service',
    'ray id',
    'cf-ray',
    'please wait while we check your browser',
    'enable javascript and cookies'
  ],
  ipBlockIndicators: [
    'your ip has been blocked',
    'access denied from your location',
    'ip address blocked',
    'suspicious activity detected',
    'too many requests from your ip',
    'your access has been restricted'
  ],
  jsRequiredIndicators: [
    'javascript is required',
    'please enable javascript',
    'this page requires javascript',
    'javascript disabled',
    'noscript',
    'js-disabled'
  ],
  authRequiredIndicators: [
    'please log in',
    'sign in required',
    'authentication required',
    'login to continue',
    'please sign in',
    'access requires login'
  ],
  geoBlockIndicators: [
    'not available in your region',
    'geo-blocked',
    'geographic restriction',
    'content not available in your country',
    'region blocked',
    'location restricted'
  ]
};

// Error recovery result
export interface ErrorRecoveryResult {
  success: boolean;
  action: 'retried' | 'degraded' | 'skipped' | 'fallback';
  data?: any;
  error?: ScrapingError;
  nextAttemptDelay?: number;
}