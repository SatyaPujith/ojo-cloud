import { NextRequest, NextResponse } from 'next/server';

/**
 * Test endpoint to verify timeline generation is working
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const personName = searchParams.get('name') || 'Test Person';

  try {
    // Create mock data similar to what the comprehensive API would generate
    const mockTimelineData = [
      {
        date: '2020',
        title: `${personName} - Career Start`,
        description: `${personName} began their professional career`,
        detailedDescription: `This marks the beginning of ${personName}'s professional journey in their field.`,
        category: 'career',
        source: 'Test Source',
        confidence: 0.9,
        sourceUrl: 'https://example.com'
      },
      {
        date: '2021',
        title: `${personName} - Major Achievement`,
        description: `${personName} achieved a significant milestone`,
        detailedDescription: `${personName} reached an important milestone in their career development.`,
        category: 'achievement',
        source: 'Test Source',
        confidence: 0.8,
        sourceUrl: 'https://example.com'
      },
      {
        date: '2022',
        title: `${personName} - Current Status`,
        description: `${personName} continues to make progress`,
        detailedDescription: `${personName} is currently active and making significant contributions.`,
        category: 'milestone',
        source: 'Test Source',
        confidence: 0.7,
        sourceUrl: 'https://example.com'
      }
    ];

    const mockComprehensiveData = {
      personalInfo: {
        name: personName,
        location: 'Test Location'
      },
      professionalInfo: {
        currentRole: 'Test Professional',
        company: 'Test Company'
      },
      socialPresence: {
        platforms: []
      },
      achievements: [],
      timeline: mockTimelineData,
      sources: [
        {
          platform: 'test',
          url: 'https://example.com',
          credibility: {
            score: 0.9,
            factors: ['test'],
            verificationStatus: 'verified'
          },
          lastUpdated: new Date().toISOString(),
          dataPoints: ['test']
        }
      ],
      metadata: {
        sourcesProcessed: 1,
        aiAnalysisConfidence: 0.9,
        processingTime: Date.now(),
        totalTimelineEvents: mockTimelineData.length
      }
    };

    console.log('Generated test timeline data:', mockTimelineData);

    return NextResponse.json({
      success: true,
      data: mockComprehensiveData,
      progress: {
        completed: 1,
        total: 1,
        currentSource: 'Test complete'
      }
    });

  } catch (error) {
    console.error('Test timeline generation failed:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : 'Test failed',
        code: 'TEST_ERROR'
      }
    }, { status: 500 });
  }
}