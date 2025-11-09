import { NextRequest, NextResponse } from 'next/server';
import { PlatformAdapterFactory } from '@/lib/platform-scraping-adapters';

/**
 * API endpoint to test platform scraping adapters
 * GET /api/scraping/platforms - List available platforms
 * POST /api/scraping/platforms - Test platform adapter functionality
 */

export async function GET() {
  try {
    const platforms = PlatformAdapterFactory.getAvailablePlatforms();
    const adapters = platforms.map(platform => {
      const adapter = PlatformAdapterFactory.getAdapter(platform);
      return {
        platform,
        available: adapter?.isAvailable() || false,
        supported: PlatformAdapterFactory.isSupported(platform)
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        platforms: adapters,
        totalCount: adapters.length
      }
    });
  } catch (error) {
    console.error('Error listing platforms:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'PLATFORM_LIST_ERROR',
          message: error instanceof Error ? error.message : 'Failed to list platforms'
        }
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platform, action, profileUrl, query } = body;

    if (!platform) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'MISSING_PLATFORM',
            message: 'Platform parameter is required'
          }
        },
        { status: 400 }
      );
    }

    const adapter = PlatformAdapterFactory.getAdapter(platform);
    if (!adapter) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNSUPPORTED_PLATFORM',
            message: `Platform '${platform}' is not supported`
          }
        },
        { status: 400 }
      );
    }

    let result;
    
    switch (action) {
      case 'search':
        if (!query) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: 'MISSING_QUERY',
                message: 'Query parameter is required for search action'
              }
            },
            { status: 400 }
          );
        }
        
        result = await adapter.searchPerson(query);
        return NextResponse.json({
          success: true,
          data: {
            platform,
            action: 'search',
            query,
            results: result,
            count: result.length
          }
        });

      case 'fetch':
        if (!profileUrl) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: 'MISSING_PROFILE_URL',
                message: 'Profile URL is required for fetch action'
              }
            },
            { status: 400 }
          );
        }

        result = await adapter.fetchPersonData(profileUrl);
        return NextResponse.json({
          success: true,
          data: {
            platform,
            action: 'fetch',
            profileUrl,
            personData: result
          }
        });

      case 'info':
        return NextResponse.json({
          success: true,
          data: {
            platform: adapter.platform,
            available: adapter.isAvailable(),
            supported: PlatformAdapterFactory.isSupported(platform)
          }
        });

      default:
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'INVALID_ACTION',
              message: `Action '${action}' is not supported. Use 'search', 'fetch', or 'info'`
            }
          },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error('Platform adapter error:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'ADAPTER_ERROR',
          message: error instanceof Error ? error.message : 'Platform adapter failed',
          retryable: true
        }
      },
      { status: 500 }
    );
  }
}