import { z } from 'zod';

/**
 * Input validation schemas for API endpoints
 */
export const ValidationSchemas = {
  // Person search query validation
  searchQuery: z.object({
    query: z.string()
      .min(1, 'Search query cannot be empty')
      .max(200, 'Search query too long')
      .regex(/^[a-zA-Z0-9\s\-\.\'\"]+$/, 'Invalid characters in search query')
      .transform(str => str.trim()),
    
    options: z.object({
      includeWikipedia: z.boolean().optional().default(true),
      includeGoogle: z.boolean().optional().default(true),
      includeLinkedIn: z.boolean().optional().default(true),
      includeFacebook: z.boolean().optional().default(false),
      maxResults: z.number().min(1).max(50).optional().default(10),
      skipAI: z.boolean().optional().default(false)
    }).optional().default({})
  }),

  // Session ID validation
  sessionId: z.string()
    .regex(/^session_\d+_[a-z0-9]+$/, 'Invalid session ID format'),

  // Person ID validation
  personId: z.string()
    .min(1, 'Person ID cannot be empty')
    .max(100, 'Person ID too long')
    .regex(/^[a-zA-Z0-9_\-]+$/, 'Invalid characters in person ID'),

  // URL validation
  url: z.string()
    .url('Invalid URL format')
    .refine(url => {
      const parsed = new URL(url);
      return ['http:', 'https:'].includes(parsed.protocol);
    }, 'Only HTTP and HTTPS URLs are allowed'),

  // Pagination parameters
  pagination: z.object({
    page: z.number().min(1).max(100).optional().default(1),
    limit: z.number().min(1).max(100).optional().default(20),
    offset: z.number().min(0).optional()
  }),

  // Data fetch options
  dataFetchOptions: z.object({
    personId: z.string().min(1).max(100),
    sources: z.array(z.string()).optional(),
    skipScraping: z.boolean().optional().default(false),
    skipAI: z.boolean().optional().default(false),
    priority: z.enum(['low', 'normal', 'high']).optional().default('normal')
  })
};

/**
 * Input sanitization utilities
 */
export class InputSanitizer {
  /**
   * Sanitize search query to prevent injection attacks
   */
  static sanitizeSearchQuery(query: string): string {
    return query
      .trim()
      .replace(/[<>\"'&]/g, '') // Remove potentially dangerous characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .substring(0, 200); // Limit length
  }

  /**
   * Sanitize URL to ensure it's safe
   */
  static sanitizeUrl(url: string): string | null {
    try {
      const parsed = new URL(url);
      
      // Only allow HTTP and HTTPS
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return null;
      }
      
      // Block localhost and private IPs in production
      if (process.env.NODE_ENV === 'production') {
        const hostname = parsed.hostname.toLowerCase();
        if (
          hostname === 'localhost' ||
          hostname.startsWith('127.') ||
          hostname.startsWith('192.168.') ||
          hostname.startsWith('10.') ||
          hostname.match(/^172\.(1[6-9]|2[0-9]|3[01])\./)
        ) {
          return null;
        }
      }
      
      return parsed.toString();
    } catch {
      return null;
    }
  }

  /**
   * Sanitize HTML content to prevent XSS
   */
  static sanitizeHtml(html: string): string {
    return html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove script tags
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '') // Remove iframe tags
      .replace(/on\w+="[^"]*"/gi, '') // Remove event handlers
      .replace(/javascript:/gi, '') // Remove javascript: URLs
      .replace(/data:/gi, ''); // Remove data: URLs
  }

  /**
   * Sanitize text content
   */
  static sanitizeText(text: string): string {
    return text
      .trim()
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove control characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .substring(0, 10000); // Limit length
  }

  /**
   * Validate and sanitize email address
   */
  static sanitizeEmail(email: string): string | null {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const sanitized = email.trim().toLowerCase();
    
    if (emailRegex.test(sanitized) && sanitized.length <= 254) {
      return sanitized;
    }
    
    return null;
  }
}

/**
 * Request validation middleware
 */
export class RequestValidator {
  /**
   * Validate search request
   */
  static validateSearchRequest(body: any): {
    success: boolean;
    data?: any;
    errors?: string[];
  } {
    try {
      const validated = ValidationSchemas.searchQuery.parse(body);
      return { success: true, data: validated };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          success: false,
          errors: error.errors.map(err => `${err.path.join('.')}: ${err.message}`)
        };
      }
      return {
        success: false,
        errors: ['Invalid request format']
      };
    }
  }

  /**
   * Validate session ID
   */
  static validateSessionId(sessionId: string): boolean {
    try {
      ValidationSchemas.sessionId.parse(sessionId);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validate data fetch request
   */
  static validateDataFetchRequest(body: any): {
    success: boolean;
    data?: any;
    errors?: string[];
  } {
    try {
      const validated = ValidationSchemas.dataFetchOptions.parse(body);
      return { success: true, data: validated };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          success: false,
          errors: error.errors.map(err => `${err.path.join('.')}: ${err.message}`)
        };
      }
      return {
        success: false,
        errors: ['Invalid request format']
      };
    }
  }

  /**
   * Validate URL parameter
   */
  static validateUrl(url: string): boolean {
    try {
      ValidationSchemas.url.parse(url);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Security headers for API responses
 */
export class SecurityHeaders {
  /**
   * Get security headers for API responses
   */
  static getSecurityHeaders(): Record<string, string> {
    return {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'",
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    };
  }

  /**
   * Apply security headers to a Response object
   */
  static applySecurityHeaders(response: Response): Response {
    const headers = this.getSecurityHeaders();
    Object.entries(headers).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    return response;
  }
}

/**
 * API key management utilities
 */
export class APIKeyManager {
  private static readonly API_KEY_REGEX = /^[a-zA-Z0-9_\-]{32,128}$/;

  /**
   * Validate API key format
   */
  static validateApiKey(apiKey: string): boolean {
    return this.API_KEY_REGEX.test(apiKey);
  }

  /**
   * Generate a secure API key
   */
  static generateApiKey(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
    let result = '';
    for (let i = 0; i < 64; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Hash API key for storage (using simple hash for demo)
   */
  static hashApiKey(apiKey: string): string {
    // In production, use a proper cryptographic hash like bcrypt
    let hash = 0;
    for (let i = 0; i < apiKey.length; i++) {
      const char = apiKey.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Verify API key against stored hash
   */
  static verifyApiKey(apiKey: string, storedHash: string): boolean {
    return this.hashApiKey(apiKey) === storedHash;
  }
}

/**
 * Request logging for security monitoring
 */
export class SecurityLogger {
  /**
   * Log security-relevant request information
   */
  static logRequest(request: Request, context?: {
    rateLimited?: boolean;
    blocked?: boolean;
    suspicious?: boolean;
    validationErrors?: string[];
  }): void {
    const logData = {
      timestamp: new Date().toISOString(),
      method: request.method,
      url: request.url,
      userAgent: request.headers.get('user-agent'),
      ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
      referer: request.headers.get('referer'),
      ...context
    };

    if (context?.blocked || context?.suspicious || context?.rateLimited) {
      console.warn('🔒 Security event:', logData);
    } else {
      console.log('📝 Request logged:', {
        timestamp: logData.timestamp,
        method: logData.method,
        url: logData.url,
        ip: logData.ip
      });
    }
  }
}