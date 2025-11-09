import { NextRequest, NextResponse } from 'next/server';

// Safe search endpoint with comprehensive error handling
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    console.log('=== SAFE SEARCH START ===');
    console.log('Query:', query);

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      const errorResponse = {
        success: false,
        error: 'Query parameter is required and must be a non-empty string',
        persons: []
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return response;
    }

    console.log('Step 1: Query validation passed');

    // Step 2: Try to import PersonSearchController
    let PersonSearchController;
    try {
      console.log('Step 2: Importing PersonSearchController...');
      const module = await import('@/lib/person-search-controller');
      PersonSearchController = module.PersonSearchController;
      console.log('Step 2: Import successful');
    } catch (importError) {
      console.error('Step 2: Import failed:', importError);
      return NextResponse.json({
        success: false,
        error: 'Failed to import search controller',
        details: importError instanceof Error ? importError.message : 'Unknown import error',
        persons: []
      }, { status: 500 });
    }

    // Step 3: Try to create instance
    let searchController;
    try {
      console.log('Step 3: Creating controller instance...');
      searchController = new PersonSearchController();
      console.log('Step 3: Instance created successfully');
    } catch (instanceError) {
      console.error('Step 3: Instance creation failed:', instanceError);
      return NextResponse.json({
        success: false,
        error: 'Failed to create search controller instance',
        details: instanceError instanceof Error ? instanceError.message : 'Unknown instance error',
        persons: []
      }, { status: 500 });
    }

    // Step 4: Try to perform search
    let searchResult;
    try {
      console.log('Step 4: Performing search...');
      searchResult = await searchController.searchPerson(query.trim());
      console.log('Step 4: Search completed');
      console.log('Search result success:', searchResult.success);
      console.log('Search result data length:', searchResult.data?.length || 0);
    } catch (searchError) {
      console.error('Step 4: Search failed:', searchError);
      return NextResponse.json({
        success: false,
        error: 'Search operation failed',
        details: searchError instanceof Error ? searchError.message : 'Unknown search error',
        persons: []
      }, { status: 500 });
    }

    // Step 5: Format response
    const legacyResponse = {
      success: searchResult.success,
      requiresDisambiguation: searchResult.requiresDisambiguation,
      persons: searchResult.data || [],
      error: searchResult.error?.message || null
    };

    console.log('Step 5: Response formatted successfully');
    console.log('Final response persons count:', legacyResponse.persons.length);
    console.log('=== SAFE SEARCH END ===');

    const response = NextResponse.json(legacyResponse);
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;

  } catch (error) {
    console.error('=== SAFE SEARCH FATAL ERROR ===');
    console.error('Error:', error);
    console.error('Stack:', error instanceof Error ? error.stack : 'No stack trace');
    
    const errorResponse = {
      success: false,
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
      persons: []
    };
    
    const response = NextResponse.json(errorResponse, { status: 500 });
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;
  }
}