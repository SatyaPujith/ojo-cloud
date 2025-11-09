import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'test';

    console.log('=== DEBUG SEARCH START ===');
    console.log('Query:', query);

    // Test 1: Basic response
    console.log('Test 1: Basic response - OK');

    // Test 2: Import PersonSearchController
    console.log('Test 2: Importing PersonSearchController...');
    const { PersonSearchController } = await import('@/lib/person-search-controller');
    console.log('Test 2: PersonSearchController imported - OK');

    // Test 3: Create instance
    console.log('Test 3: Creating PersonSearchController instance...');
    const searchController = new PersonSearchController();
    console.log('Test 3: PersonSearchController instance created - OK');

    // Test 4: Call searchPerson
    console.log('Test 4: Calling searchPerson...');
    const searchResult = await searchController.searchPerson(query);
    console.log('Test 4: searchPerson completed - OK');
    console.log('Search result:', JSON.stringify(searchResult, null, 2));

    return NextResponse.json({
      success: true,
      query,
      result: searchResult,
      message: 'All tests passed'
    });

  } catch (error) {
    console.error('Debug search error:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    }, { status: 500 });
  }
}