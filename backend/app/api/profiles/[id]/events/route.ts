import { NextRequest, NextResponse } from 'next/server';

// Handle CORS preflight requests
export async function OPTIONS(request: NextRequest) {
  const response = NextResponse.json({}, { status: 200 });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.headers.set('Access-Control-Max-Age', '86400');
  return response;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  // This endpoint is deprecated as the system now uses online-only data sources
  // Events and provenance data are now included in the comprehensive person data response
  const response = NextResponse.json({ 
    error: 'This endpoint is deprecated. The system now uses online-only data sources.',
    message: 'Events and provenance data are now included in the comprehensive person data response from /api/fetch/person-data.',
    deprecatedProfileId: id,
    migrationInfo: {
      searchEndpoint: '/api/search/person',
      dataFetchEndpoint: '/api/fetch/person-data',
      architecture: 'online-only',
      note: 'Events and source attribution are now part of the aggregated person data'
    }
  }, { status: 410 });
  
  response.headers.set('Access-Control-Allow-Origin', '*');
  return response;
}