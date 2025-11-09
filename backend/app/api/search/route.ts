import { NextRequest, NextResponse } from 'next/server';
import { PersonSearchController } from '@/lib/person-search-controller';
import { PersonSearchResponse } from '@/lib/person-search-types';
import { APIRateLimiters } from '@/lib/rate-limiter';
import { RequestValidator, InputSanitizer, SecurityHeaders, SecurityLogger } from '@/lib/input-validator';

// Handle CORS preflight requests
export async function OPTIONS(request: NextRequest) {
  const response = NextResponse.json({}, { status: 200 });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.headers.set('Access-Control-Max-Age', '86400');
  return response;
}

// Legacy GET endpoint with security measures
export async function GET(request: NextRequest) {
  // Apply rate limiting
  const identifier = request.headers.get('x-forwarded-for')?.split(',')[0] || 
                    request.headers.get('x-real-ip') || 'unknown';
  
  const rateLimitResult = await APIRateLimiters.search.checkLimit(identifier);
  
  if (!rateLimitResult.allowed) {
    SecurityLogger.logRequest(request, { rateLimited: true });
    
    const response = NextResponse.json({
      success: false,
      error: 'Too many search requests, please try again later.',
      retryAfter: Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000)
    }, { status: 429 });
    
    // Add rate limit headers
    const headers = APIRateLimiters.search.getHeaders(rateLimitResult);
    Object.entries(headers).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    
    return SecurityHeaders.applySecurityHeaders(response);
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = searchParams.get('q');

    if (!rawQuery || typeof rawQuery !== 'string' || rawQuery.trim().length === 0) {
      SecurityLogger.logRequest(request, { validationErrors: ['Missing or empty query parameter'] });
      
      const errorResponse = {
        success: false,
        error: 'Query parameter is required and must be a non-empty string'
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return SecurityHeaders.applySecurityHeaders(response);
    }

    // Sanitize the query
    const query = InputSanitizer.sanitizeSearchQuery(rawQuery);
    
    if (query.length === 0) {
      SecurityLogger.logRequest(request, { validationErrors: ['Query contains only invalid characters'] });
      
      const errorResponse = {
        success: false,
        error: 'Query contains invalid characters'
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return SecurityHeaders.applySecurityHeaders(response);
    }

    console.log('Legacy search query received:', query);
    SecurityLogger.logRequest(request);

    const searchController = new PersonSearchController();
    console.log('PersonSearchController created successfully');
    
    const searchResult = await searchController.searchPerson(query);
    console.log('Search completed successfully:', searchResult.success);
    
    if (!searchResult.success && searchResult.error) {
      console.error('Search failed with error:', searchResult.error);
    }

    // Convert new format to legacy format for backward compatibility
    const legacyResponse = {
      success: searchResult.success,
      requiresDisambiguation: searchResult.requiresDisambiguation,
      persons: searchResult.data || [],
      error: searchResult.error?.message || null
    };

    const response = NextResponse.json(legacyResponse);
    response.headers.set('Access-Control-Allow-Origin', '*');
    
    // Add rate limit headers to successful responses
    const headers = APIRateLimiters.search.getHeaders(rateLimitResult);
    Object.entries(headers).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    
    return SecurityHeaders.applySecurityHeaders(response);

  } catch (error) {
    console.error('Legacy search API error:', error);
    SecurityLogger.logRequest(request, { validationErrors: ['Internal server error'] });
    
    const errorResponse = {
      success: false,
      error: 'An internal server error occurred while processing the search'
    };
    
    const response = NextResponse.json(errorResponse, { status: 500 });
    response.headers.set('Access-Control-Allow-Origin', '*');
    return SecurityHeaders.applySecurityHeaders(response);
  }
}

// New POST endpoint with enhanced security
export async function POST(request: NextRequest) {
  // Apply rate limiting
  const identifier = request.headers.get('x-forwarded-for')?.split(',')[0] || 
                    request.headers.get('x-real-ip') || 'unknown';
  
  const rateLimitResult = await APIRateLimiters.search.checkLimit(identifier);
  
  if (!rateLimitResult.allowed) {
    SecurityLogger.logRequest(request, { rateLimited: true });
    
    const errorResponse: PersonSearchResponse = {
      success: false,
      requiresDisambiguation: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many search requests, please try again later.',
        retryable: true
      }
    };
    
    const response = NextResponse.json(errorResponse, { status: 429 });
    
    // Add rate limit headers
    const headers = APIRateLimiters.search.getHeaders(rateLimitResult);
    Object.entries(headers).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    
    response.headers.set('Access-Control-Allow-Origin', '*');
    return SecurityHeaders.applySecurityHeaders(response);
  }

  try {
    const body = await request.json();
    
    // Validate request body
    const validation = RequestValidator.validateSearchRequest(body);
    
    if (!validation.success) {
      SecurityLogger.logRequest(request, { validationErrors: validation.errors });
      
      const errorResponse: PersonSearchResponse = {
        success: false,
        requiresDisambiguation: false,
        error: {
          code: 'INVALID_REQUEST',
          message: validation.errors?.join(', ') || 'Invalid request format',
          retryable: false
        }
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return SecurityHeaders.applySecurityHeaders(response);
    }

    const { query, options } = validation.data;

    console.log('Person search query received:', query);
    SecurityLogger.logRequest(request);

    const searchController = new PersonSearchController();
    const searchResult = await searchController.searchPerson(query, options);

    const response = NextResponse.json(searchResult);
    response.headers.set('Access-Control-Allow-Origin', '*');
    
    // Add rate limit headers to successful responses
    const headers = APIRateLimiters.search.getHeaders(rateLimitResult);
    Object.entries(headers).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    
    return SecurityHeaders.applySecurityHeaders(response);

  } catch (error) {
    console.error('Person search API error:', error);
    SecurityLogger.logRequest(request, { validationErrors: ['Internal server error'] });
    
    const errorResponse: PersonSearchResponse = {
      success: false,
      requiresDisambiguation: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal server error occurred while processing the search',
        retryable: true
      }
    };
    
    const response = NextResponse.json(errorResponse, { status: 500 });
    response.headers.set('Access-Control-Allow-Origin', '*');
    return SecurityHeaders.applySecurityHeaders(response);
  }
}