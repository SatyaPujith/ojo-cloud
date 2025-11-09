import { NextRequest, NextResponse } from 'next/server';
import { PersonSearchController } from '@/lib/person-search-controller';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'Satya Nadella';

    console.log('=== DEBUG PERSONS STRUCTURE ===');
    
    const searchController = new PersonSearchController();
    const searchResult = await searchController.searchPerson(query);
    
    console.log('Search result success:', searchResult.success);
    console.log('Search result data length:', searchResult.data?.length);
    
    if (searchResult.data && searchResult.data.length > 0) {
      console.log('First person structure:', JSON.stringify(searchResult.data[0], null, 2));
    }
    
    // Create the same response format as the main search endpoint
    const legacyResponse = {
      success: searchResult.success,
      requiresDisambiguation: searchResult.requiresDisambiguation,
      persons: searchResult.data || [],
      error: searchResult.error?.message || null
    };
    
    return NextResponse.json({
      debug: true,
      query,
      originalResult: searchResult,
      legacyResponse,
      firstPersonStructure: searchResult.data?.[0] || null,
      personsCount: searchResult.data?.length || 0
    });

  } catch (error) {
    console.error('Debug persons error:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    }, { status: 500 });
  }
}