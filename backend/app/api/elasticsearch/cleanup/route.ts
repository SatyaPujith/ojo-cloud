import { NextRequest, NextResponse } from 'next/server';
import { elasticsearchService } from '../../../../lib/elasticsearch-service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { action = 'cleanup' } = body;
    
    if (action === 'clear_all') {
      console.log('🧹 Clearing all Elasticsearch data...');
      await elasticsearchService.clearAllData();
    } else if (action === 'reset_index') {
      console.log('🔄 Resetting Elasticsearch index...');
      await elasticsearchService.resetIndex();
    } else {
      console.log('🧹 Starting Elasticsearch cleanup...');
      await elasticsearchService.cleanupExpiredRecords();
    }
    
    // Get updated stats
    const stats = await elasticsearchService.getIndexStats();
    
    return NextResponse.json({
      success: true,
      message: `Elasticsearch ${action} completed`,
      stats: {
        documentCount: stats?._all?.total?.docs?.count || 0,
        indexSize: stats?._all?.total?.store?.size_in_bytes || 0,
        indexSizeFormatted: formatBytes(stats?._all?.total?.store?.size_in_bytes || 0)
      }
    });
    
  } catch (error) {
    console.error('❌ Elasticsearch operation failed:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}