import { NextRequest, NextResponse } from 'next/server';
import { elasticsearchService } from '../../../../lib/elasticsearch-service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { reset } = body;
    
    console.log('🔍 Initializing Elasticsearch...');
    
    // Test connection first
    const isConnected = await elasticsearchService.testConnection();
    
    if (!isConnected) {
      return NextResponse.json({
        success: false,
        error: 'Failed to connect to Elasticsearch'
      }, { status: 500 });
    }
    
    // Reset index if requested (to fix mapping conflicts)
    if (reset) {
      console.log('🔄 Resetting Elasticsearch index...');
      await elasticsearchService.resetIndex();
    } else {
      // Initialize the index
      await elasticsearchService.initializeIndex();
    }
    
    // Get index stats
    const stats = await elasticsearchService.getIndexStats();
    
    return NextResponse.json({
      success: true,
      message: reset ? 'Elasticsearch index reset successfully' : 'Elasticsearch initialized successfully',
      stats: {
        indexExists: true,
        documentCount: stats?._all?.total?.docs?.count || 0,
        indexSize: stats?._all?.total?.store?.size_in_bytes || 0
      }
    });
    
  } catch (error) {
    console.error('❌ Elasticsearch initialization failed:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    // Test connection and get stats
    const isConnected = await elasticsearchService.testConnection();
    
    if (!isConnected) {
      return NextResponse.json({
        success: false,
        connected: false,
        error: 'Cannot connect to Elasticsearch'
      });
    }
    
    const stats = await elasticsearchService.getIndexStats();
    
    return NextResponse.json({
      success: true,
      connected: true,
      stats: {
        indexExists: !!stats,
        documentCount: stats?._all?.total?.docs?.count || 0,
        indexSize: stats?._all?.total?.store?.size_in_bytes || 0,
        indexSizeFormatted: formatBytes(stats?._all?.total?.store?.size_in_bytes || 0)
      }
    });
    
  } catch (error) {
    console.error('❌ Elasticsearch status check failed:', error);
    
    return NextResponse.json({
      success: false,
      connected: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}