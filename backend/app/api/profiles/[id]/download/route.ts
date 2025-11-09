import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  // This endpoint is deprecated as the system now uses online-only data sources
  // Download functionality can be implemented client-side using the aggregated person data
  const response = NextResponse.json({ 
    error: 'This endpoint is deprecated. The system now uses online-only data sources.',
    message: 'Download functionality can now be implemented client-side using the comprehensive person data from /api/fetch/person-data.',
    deprecatedProfileId: id,
    migrationInfo: {
      searchEndpoint: '/api/search/person',
      dataFetchEndpoint: '/api/fetch/person-data',
      architecture: 'online-only',
      note: 'Use the aggregated person data response to generate reports client-side'
    }
  }, { status: 410 });
  
  response.headers.set('Access-Control-Allow-Origin', '*');
  return response;
}