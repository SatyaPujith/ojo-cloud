import { NextRequest, NextResponse } from 'next/server';

// Test endpoint to check environment variables
export async function GET(request: NextRequest) {
  const envCheck = {
    hasGoogleSearchApiKey: !!process.env.GOOGLE_SEARCH_API_KEY,
    hasGoogleSearchEngineId: !!process.env.GOOGLE_SEARCH_ENGINE_ID,
    hasYouTubeApiKey: !!process.env.YOUTUBE_API_KEY,
    googleSearchApiKeyLength: process.env.GOOGLE_SEARCH_API_KEY?.length || 0,
    googleSearchEngineIdLength: process.env.GOOGLE_SEARCH_ENGINE_ID?.length || 0,
    youtubeApiKeyLength: process.env.YOUTUBE_API_KEY?.length || 0,
    nodeEnv: process.env.NODE_ENV,
    timestamp: new Date().toISOString()
  };

  return NextResponse.json(envCheck);
}