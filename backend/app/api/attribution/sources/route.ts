import { NextRequest, NextResponse } from 'next/server';
import { SourceAttributionManager } from '@/lib/source-attribution-manager';
import { DataSource } from '@/lib/person-search-types';

/**
 * GET /api/attribution/sources
 * 
 * Get source attribution information for a person's data
 * Query parameters:
 * - personId: The ID of the person to get attribution for
 * - format: 'summary' | 'detailed' | 'links' (default: 'summary')
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const personId = searchParams.get('personId');
    const format = searchParams.get('format') || 'summary';

    if (!personId) {
      return NextResponse.json(
        { success: false, error: 'personId parameter is required' },
        { status: 400 }
      );
    }

    // In a real implementation, you would retrieve the attribution manager
    // from a session or cache based on the personId
    // For this example, we'll create a mock attribution manager with sample data
    const attributionManager = new SourceAttributionManager();
    
    // Add some sample sources for demonstration
    const sampleSources: DataSource[] = [
      {
        platform: 'linkedin',
        url: 'https://www.linkedin.com/in/johndoe',
        credibility: {
          score: 0.9,
          factors: ['verified_profile', 'recent_activity'],
          verificationStatus: 'verified'
        },
        lastUpdated: new Date('2024-01-15'),
        dataPoints: ['name', 'title', 'company', 'location']
      },
      {
        platform: 'github',
        url: 'https://github.com/johndoe',
        credibility: {
          score: 0.8,
          factors: ['public_repos', 'contributions'],
          verificationStatus: 'unverified'
        },
        lastUpdated: new Date('2024-01-14'),
        dataPoints: ['name', 'projects', 'skills']
      },
      {
        platform: 'google-search',
        url: 'https://example.com/news/johndoe-interview',
        credibility: {
          score: 0.7,
          factors: ['news_source', 'recent_content'],
          verificationStatus: 'unverified'
        },
        lastUpdated: new Date('2024-01-13'),
        dataPoints: ['name', 'quotes', 'achievements']
      }
    ];

    // Add sources to the attribution manager
    sampleSources.forEach(source => {
      attributionManager.addSource(source);
      attributionManager.trackDataExtraction(
        source.platform + '_sample',
        source.dataPoints
      );
    });

    // Return different formats based on the request
    switch (format) {
      case 'detailed':
        const report = attributionManager.generateAttributionReport();
        return NextResponse.json({
          success: true,
          data: {
            type: 'detailed',
            report,
            personId
          }
        });

      case 'links':
        const links = attributionManager.getClickableSourceLinks();
        return NextResponse.json({
          success: true,
          data: {
            type: 'clickable_links',
            links,
            personId
          }
        });

      case 'summary':
      default:
        const sourcesByPlatform = attributionManager.getSourcesByPlatform();
        return NextResponse.json({
          success: true,
          data: {
            type: 'summary',
            sourcesByPlatform,
            totalSources: attributionManager.getAllSources().length,
            personId
          }
        });
    }

  } catch (error) {
    console.error('Error getting source attribution:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to retrieve source attribution information' 
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/attribution/sources/validate
 * 
 * Validate source accessibility and update attribution information
 */
export async function POST(request: NextRequest) {
  try {
    const { personId } = await request.json();

    if (!personId) {
      return NextResponse.json(
        { success: false, error: 'personId is required' },
        { status: 400 }
      );
    }

    // In a real implementation, you would retrieve the attribution manager
    // from a session or cache based on the personId
    const attributionManager = new SourceAttributionManager();
    
    // Add sample sources for validation
    const sampleSources: DataSource[] = [
      {
        platform: 'linkedin',
        url: 'https://www.linkedin.com/in/johndoe',
        credibility: {
          score: 0.9,
          factors: ['verified_profile'],
          verificationStatus: 'verified'
        },
        lastUpdated: new Date(),
        dataPoints: ['name', 'title']
      },
      {
        platform: 'github',
        url: 'invalid-url-example',
        credibility: {
          score: 0.8,
          factors: ['public_repos'],
          verificationStatus: 'unverified'
        },
        lastUpdated: new Date(),
        dataPoints: ['name', 'projects']
      }
    ];

    sampleSources.forEach(source => attributionManager.addSource(source));

    // Validate source accessibility
    const validationReport = await attributionManager.validateSourceAccessibility();

    return NextResponse.json({
      success: true,
      data: {
        personId,
        validationReport,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error validating sources:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to validate source accessibility' 
      },
      { status: 500 }
    );
  }
}