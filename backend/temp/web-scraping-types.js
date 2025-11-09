"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_ANTI_SCRAPING_PATTERNS = exports.ScrapingError = exports.ScrapingErrorType = exports.ExtractedContentSchema = exports.ScrapingJobSchema = void 0;
const zod_1 = require("zod");
// Scraping job configuration
exports.ScrapingJobSchema = zod_1.z.object({
    url: zod_1.z.string().url(),
    targetSelectors: zod_1.z.array(zod_1.z.object({
        selector: zod_1.z.string(),
        attribute: zod_1.z.string().optional(),
        required: zod_1.z.boolean().default(false)
    })),
    priority: zod_1.z.number().min(1).max(10).default(5),
    retryCount: zod_1.z.number().min(0).max(5).default(3),
    timeout: zod_1.z.number().min(1000).max(30000).default(10000),
    respectRobots: zod_1.z.boolean().default(true),
    userAgent: zod_1.z.string().optional(),
    delay: zod_1.z.number().min(0).max(10000).default(1000)
});
// Extracted content from web scraping
exports.ExtractedContentSchema = zod_1.z.object({
    url: zod_1.z.string().url(),
    title: zod_1.z.string().optional(),
    text: zod_1.z.string(),
    images: zod_1.z.array(zod_1.z.string()),
    links: zod_1.z.array(zod_1.z.string()),
    metadata: zod_1.z.record(zod_1.z.any()),
    relevanceScore: zod_1.z.number().min(0).max(1),
    extractedAt: zod_1.z.date(),
    selectors: zod_1.z.record(zod_1.z.any())
});
// Scraping error types
var ScrapingErrorType;
(function (ScrapingErrorType) {
    ScrapingErrorType["NETWORK_ERROR"] = "NETWORK_ERROR";
    ScrapingErrorType["TIMEOUT"] = "TIMEOUT";
    ScrapingErrorType["ROBOTS_BLOCKED"] = "ROBOTS_BLOCKED";
    ScrapingErrorType["RATE_LIMITED"] = "RATE_LIMITED";
    ScrapingErrorType["CAPTCHA_DETECTED"] = "CAPTCHA_DETECTED";
    ScrapingErrorType["CONTENT_NOT_FOUND"] = "CONTENT_NOT_FOUND";
    ScrapingErrorType["PARSING_ERROR"] = "PARSING_ERROR";
    ScrapingErrorType["ANTI_SCRAPING_BLOCK"] = "ANTI_SCRAPING_BLOCK";
    ScrapingErrorType["CLOUDFLARE_PROTECTION"] = "CLOUDFLARE_PROTECTION";
    ScrapingErrorType["IP_BLOCKED"] = "IP_BLOCKED";
    ScrapingErrorType["JAVASCRIPT_REQUIRED"] = "JAVASCRIPT_REQUIRED";
    ScrapingErrorType["AUTHENTICATION_REQUIRED"] = "AUTHENTICATION_REQUIRED";
    ScrapingErrorType["GEOLOCATION_BLOCKED"] = "GEOLOCATION_BLOCKED";
    ScrapingErrorType["TEMPORARY_UNAVAILABLE"] = "TEMPORARY_UNAVAILABLE";
})(ScrapingErrorType || (exports.ScrapingErrorType = ScrapingErrorType = {}));
class ScrapingError extends Error {
    constructor(type, message, retryable = false, url, context, recoveryStrategy) {
        super(message);
        this.type = type;
        this.retryable = retryable;
        this.url = url;
        this.context = context;
        this.recoveryStrategy = recoveryStrategy;
        this.name = 'ScrapingError';
    }
    /**
     * Create error with automatic recovery strategy assignment
     */
    static withRecovery(type, message, url, context) {
        const fullContext = {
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
    static getRecoveryStrategy(errorType) {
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
exports.ScrapingError = ScrapingError;
// Default anti-scraping detection patterns
exports.DEFAULT_ANTI_SCRAPING_PATTERNS = {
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
