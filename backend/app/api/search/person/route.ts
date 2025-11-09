import { NextRequest, NextResponse } from 'next/server';
import { PersonSearchController } from '@/lib/person-search-controller';
import { PersonSearchResponse } from '@/lib/person-search-types';

// Handle CORS preflight requests
export async function OPTIONS(request: NextRequest) {
  const response = NextResponse.json({}, { status: 200 });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.headers.set('Access-Control-Max-Age', '86400');
  return response;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query } = body;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      const errorResponse: PersonSearchResponse = {
        success: false,
        requiresDisambiguation: false,
        error: {
          code: 'INVALID_QUERY',
          message: 'Query parameter is required and must be a non-empty string',
          retryable: false
        }
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return response;
    }

    console.log('Person search query received:', query);

    const searchController = new PersonSearchController();
    const searchResult = await searchController.searchPerson(query.trim());

    const response = NextResponse.json(searchResult);
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;

  } catch (error) {
    console.error('Person search API error:', error);
    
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
    return response;
  }
}