import { NextRequest, NextResponse } from 'next/server';
import { DataAggregationOrchestrator } from '../../../../lib/data-aggregation-orchestrator';
import { GoogleSearchAPIService } from '../../../../lib/google-search-api';
import { WebCrawler } from '../../../../lib/web-crawler';
import { ContentExtractor } from '../../../../lib/content-extractor';
import { SourceAttributionManager } from '../../../../lib/source-attribution-manager';
import { PlatformAdapterFactory } from '../../../../lib/platform-scraping-adapters';
import { PersonDataResponse, AggregatedPersonData } from '../../../../lib/person-search-types';
import { APIRateLimiters } from '../../../../lib/rate-limiter';
import { RequestValidator, SecurityHeaders, SecurityLogger } from '../../../../lib/input-validator';
import { SessionStorage, SessionData } from '../../../../lib/session-storage';

// In-memory storage for progress tracking (in production, use Redis or similar)
// Use global to persist across module reloads in development
const globalForProgressTracker = globalThis as unknown as {
  progressTracker: Map<string, ProgressStatus>;
  protectedSessions: Set<string>;
};

if (!globalForProgressTracker.progressTracker) {
  globalForProgressTracker.progressTracker = new Map<string, ProgressStatus>();
  console.log('🔧 Initialized new progressTracker');
}

if (!globalForProgressTracker.protectedSessions) {
  globalForProgressTracker.protectedSessions = new Set<string>();
  console.log('🔧 Initialized new protectedSessions');
}

const progressTracker = globalForProgressTracker.progressTracker;
const protectedSessions = globalForProgressTracker.protectedSessions;

interface ProgressStatus {
  sessionId: string;
  completed: number;
  total: number;
  currentSource?: string;
  status: 'in_progress' | 'completed' | 'error';
  result?: AggregatedPersonData;
  error?: string;
  startedAt: Date;
  updatedAt: Date;
}

interface FetchPersonDataRequest {
  personId: string;
  personName: string;
  sessionId?: string;
  sources?: string[];
}

// Handle CORS preflight requests
export async function OPTIONS(request: NextRequest) {
  const response = NextResponse.json({}, { status: 200 });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.headers.set('Access-Control-Expose-Headers', 'X-Session-Id');
  response.headers.set('Access-Control-Max-Age', '86400');
  return response;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as FetchPersonDataRequest;
    const { personId, personName, sessionId, sources } = body;

    // Validate required parameters
    if (!personId || typeof personId !== 'string' || personId.trim().length === 0) {
      const errorResponse: PersonDataResponse = {
        success: false,
        error: {
          code: 'INVALID_PERSON_ID',
          message: 'personId parameter is required and must be a non-empty string',
          retryable: false
        }
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return response;
    }

    if (!personName || typeof personName !== 'string' || personName.trim().length === 0) {
      const errorResponse: PersonDataResponse = {
        success: false,
        error: {
          code: 'INVALID_PERSON_NAME',
          message: 'personName parameter is required and must be a non-empty string',
          retryable: false
        }
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return response;
    }

    const currentSessionId = sessionId || generateSessionId();
    console.log('Person data fetch request received:', { personId, personName, sessionId: currentSessionId });

    // Initialize progress tracking
    const progressStatus: ProgressStatus = {
      sessionId: currentSessionId,
      completed: 0,
      total: calculateTotalSources(sources),
      status: 'in_progress',
      startedAt: new Date(),
      updatedAt: new Date()
    };
    progressTracker.set(currentSessionId, progressStatus);
    
    // Also save to file-based storage as backup
    await SessionStorage.saveSession(currentSessionId, {
      sessionId: currentSessionId,
      status: 'in_progress',
      createdAt: progressStatus.startedAt,
      updatedAt: progressStatus.updatedAt
    });
    
    console.log(`📋 Session ${currentSessionId} created and stored in both memory and file`);
    
    // Immediate verification
    const verifySession = progressTracker.get(currentSessionId);
    const verifyFileSession = await SessionStorage.getSession(currentSessionId);
    
    if (verifySession && verifyFileSession) {
      console.log(`✅ Session ${currentSessionId} verified in both memory and file storage`);
    } else {
      console.error(`❌ Session ${currentSessionId} verification failed! Memory: ${!!verifySession}, File: ${!!verifyFileSession}`);
    }
    
    console.log(`📊 Total sessions in tracker: ${progressTracker.size}`);

    // Start data aggregation process asynchronously
    setTimeout(() => {
      startDataAggregation(currentSessionId, personId, personName, sources)
        .catch(error => {
          console.error('Data aggregation error:', error);
          const status = progressTracker.get(currentSessionId);
          if (status && status.status !== 'completed') { // Don't overwrite completed status
            status.status = 'error';
            status.error = error instanceof Error ? error.message : 'Unknown error occurred';
            status.updatedAt = new Date();
            progressTracker.set(currentSessionId, status);
            console.log(`❌ Session ${currentSessionId} marked as error: ${status.error}`);
          } else if (status && status.status === 'completed') {
            console.log(`⚠️ Error occurred after session ${currentSessionId} was already completed, ignoring`);
          } else {
            console.error(`❌ Session ${currentSessionId} not found when trying to mark as error`);
          }
        });
    }, 100); // Small delay to ensure session is stored before processing starts

    // Return initial response with progress tracking info
    const initialResponse: PersonDataResponse = {
      success: true,
      progress: {
        completed: progressStatus.completed,
        total: progressStatus.total,
        currentSource: 'Initializing...'
      }
    };

    const response = NextResponse.json(initialResponse);
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Expose-Headers', 'X-Session-Id');
    response.headers.set('X-Session-Id', currentSessionId);
    return response;

  } catch (error) {
    console.error('Person data fetch API error:', error);
    
    const errorResponse: PersonDataResponse = {
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal server error occurred while processing the data fetch request',
        retryable: true
      }
    };
    
    const response = NextResponse.json(errorResponse, { status: 500 });
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;
  }
}

export async function GET(request: NextRequest) {
  // Apply rate limiting for data fetch requests
  const identifier = request.headers.get('x-forwarded-for')?.split(',')[0] || 
                    request.headers.get('x-real-ip') || 'unknown';
  
  const rateLimitResult = await APIRateLimiters.dataFetch.checkLimit(identifier);
  
  if (!rateLimitResult.allowed) {
    SecurityLogger.logRequest(request, { rateLimited: true });
    
    const errorResponse: PersonDataResponse = {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many data fetch requests, please try again later.',
        retryable: true
      }
    };
    
    const response = NextResponse.json(errorResponse, { status: 429 });
    
    // Add rate limit headers
    const headers = APIRateLimiters.dataFetch.getHeaders(rateLimitResult);
    Object.entries(headers).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    
    response.headers.set('Access-Control-Allow-Origin', '*');
    return SecurityHeaders.applySecurityHeaders(response);
  }

  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    console.log(`🔍 GET request for session: ${sessionId}`);
    console.log(`🛡️ Protected sessions: ${Array.from(protectedSessions).join(', ')}`);
    console.log(`📊 All sessions in tracker: ${Array.from(progressTracker.keys()).join(', ')}`);
    console.log(`📊 Total sessions in tracker: ${progressTracker.size}`);
    console.log(`🔧 ProgressTracker instance: ${progressTracker.constructor.name}`);

    if (!sessionId) {
      SecurityLogger.logRequest(request, { validationErrors: ['Missing sessionId parameter'] });
      
      const errorResponse: PersonDataResponse = {
        success: false,
        error: {
          code: 'MISSING_SESSION_ID',
          message: 'sessionId parameter is required for progress tracking',
          retryable: false
        }
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return SecurityHeaders.applySecurityHeaders(response);
    }

    // Validate session ID format
    if (!RequestValidator.validateSessionId(sessionId)) {
      SecurityLogger.logRequest(request, { validationErrors: ['Invalid sessionId format'] });
      
      const errorResponse: PersonDataResponse = {
        success: false,
        error: {
          code: 'INVALID_SESSION_ID',
          message: 'Invalid session ID format',
          retryable: false
        }
      };
      
      const response = NextResponse.json(errorResponse, { status: 400 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return SecurityHeaders.applySecurityHeaders(response);
    }

    let progressStatus = progressTracker.get(sessionId);
    
    // If not found in memory, try file storage
    if (!progressStatus) {
      console.log(`⚠️ Session ${sessionId} not found in memory, checking file storage...`);
      const fileSession = await SessionStorage.getSession(sessionId);
      
      if (fileSession) {
        console.log(`📁 Session ${sessionId} found in file storage, restoring to memory`);
        // Convert file session back to progress status format
        progressStatus = {
          sessionId: fileSession.sessionId,
          completed: fileSession.status === 'completed' ? 1 : 0,
          total: 1,
          status: fileSession.status,
          result: fileSession.result,
          error: fileSession.error,
          startedAt: new Date(fileSession.createdAt),
          updatedAt: new Date(fileSession.updatedAt)
        };
        
        // Restore to memory
        progressTracker.set(sessionId, progressStatus);
      }
    }
    
    if (!progressStatus) {
      console.error(`❌ Session ${sessionId} not found in either memory or file storage`);
      console.log(`📊 Current sessions in memory: ${Array.from(progressTracker.keys()).join(', ')}`);
      const fileSessions = await SessionStorage.listSessions();
      console.log(`📁 Current sessions in files: ${fileSessions.join(', ')}`);
      
      const errorResponse: PersonDataResponse = {
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: 'Session not found or has expired',
          retryable: false
        }
      };
      
      const response = NextResponse.json(errorResponse, { status: 404 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return response;
    }

    // Check if session has expired (24 hours)
    const sessionAge = Date.now() - progressStatus.startedAt.getTime();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    
    if (sessionAge > maxAge) {
      if (!protectedSessions.has(sessionId)) {
        progressTracker.delete(sessionId);
        console.log(`🧹 Expired session ${sessionId} cleaned up`);
      } else {
        console.log(`🛡️ Expired session ${sessionId} cleanup skipped - still protected`);
      }
      const errorResponse: PersonDataResponse = {
        success: false,
        error: {
          code: 'SESSION_EXPIRED',
          message: 'Session has expired',
          retryable: false
        }
      };
      
      const response = NextResponse.json(errorResponse, { status: 410 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      return response;
    }

    let responseData: PersonDataResponse;

    if (progressStatus.status === 'completed' && progressStatus.result) {
      // Data aggregation completed successfully
      responseData = {
        success: true,
        data: progressStatus.result,
        progress: {
          completed: progressStatus.total,
          total: progressStatus.total,
          currentSource: 'Completed'
        }
      };
      
      // Clean up completed session after returning data (increased delay for cached results)
      setTimeout(() => {
        if (!protectedSessions.has(sessionId)) {
          progressTracker.delete(sessionId);
          console.log(`🧹 Session ${sessionId} cleaned up after 30 seconds`);
        } else {
          console.log(`🛡️ Session ${sessionId} cleanup skipped - still protected`);
        }
      }, 30000); // 30 seconds instead of 5
      
    } else if (progressStatus.status === 'error') {
      // Data aggregation failed
      responseData = {
        success: false,
        error: {
          code: 'AGGREGATION_ERROR',
          message: progressStatus.error || 'Data aggregation failed',
          retryable: true
        }
      };
      
      // Clean up failed session
      if (!protectedSessions.has(sessionId)) {
        progressTracker.delete(sessionId);
        console.log(`🧹 Failed session ${sessionId} cleaned up`);
      } else {
        console.log(`🛡️ Failed session ${sessionId} cleanup skipped - still protected`);
      }
      
    } else {
      // Data aggregation still in progress
      responseData = {
        success: true,
        progress: {
          completed: progressStatus.completed,
          total: progressStatus.total,
          currentSource: progressStatus.currentSource
        }
      };
    }

    const response = NextResponse.json(responseData);
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;

  } catch (error) {
    console.error('Progress tracking API error:', error);
    
    const errorResponse: PersonDataResponse = {
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal server error occurred while checking progress',
        retryable: true
      }
    };
    
    const response = NextResponse.json(errorResponse, { status: 500 });
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;
  }
}

// Helper functions

async function startDataAggregation(
  sessionId: string,
  personId: string,
  personName: string,
  sources?: string[]
): Promise<void> {
  const progressStatus = progressTracker.get(sessionId);
  if (!progressStatus) {
    throw new Error('Session not found');
  }

  try {
    // Initialize services
    updateProgress(sessionId, 'Initializing services...');
    
    const googleSearchConfig = {
      apiKey: process.env.GOOGLE_SEARCH_API_KEY || '',
      searchEngineId: process.env.GOOGLE_SEARCH_ENGINE_ID || '',
      maxResults: 10,
      safeSearch: 'medium' as const,
      language: 'en',
      country: 'us'
    };
    
    const googleSearch = new GoogleSearchAPIService(googleSearchConfig);
    const webCrawler = new WebCrawler();
    const contentExtractor = new ContentExtractor();
    const sourceAttributionManager = new SourceAttributionManager();
    
    // Initialize platform adapters
    const availableAdapters = PlatformAdapterFactory.getAllAdapters();
    
    updateProgress(sessionId, 'Setting up data aggregation...');
    
    // Create data aggregation orchestrator
    const orchestrator = new DataAggregationOrchestrator(
      availableAdapters,
      googleSearch,
      webCrawler,
      contentExtractor,
      sourceAttributionManager
    );

    updateProgress(sessionId, 'Starting data collection...');
    
    // Start data aggregation with progress callback
    const aggregatedData = await orchestrator.aggregatePersonData(
      personId,
      personName,
      sources,
      (message: string) => updateProgress(sessionId, message) // Pass progress callback
    );

    // Mark as completed
    const status = progressTracker.get(sessionId);
    if (status) {
      status.status = 'completed';
      status.result = aggregatedData;
      status.completed = status.total;
      status.currentSource = 'Completed';
      status.updatedAt = new Date();
      progressTracker.set(sessionId, status);
      protectedSessions.add(sessionId); // Protect completed sessions from deletion
      
      // Also save to file storage
      await SessionStorage.saveSession(sessionId, {
        sessionId: sessionId,
        status: 'completed',
        result: aggregatedData,
        createdAt: status.startedAt,
        updatedAt: status.updatedAt
      });
      
      console.log(`✅ Session ${sessionId} marked as completed with ${aggregatedData.timeline?.length || 0} timeline events`);
      console.log(`📊 Session stored in both memory and file. Current sessions: ${Array.from(progressTracker.keys()).join(', ')}`);
      console.log(`🛡️ Session ${sessionId} added to protected sessions`);
      
      // Verify the session was stored correctly
      const verifyStatus = progressTracker.get(sessionId);
      if (verifyStatus && verifyStatus.status === 'completed') {
        console.log(`✅ Session ${sessionId} verification successful - data is available for retrieval`);
      } else {
        console.error(`❌ Session ${sessionId} verification failed - session may not be retrievable`);
      }
      
      // Remove protection after 60 seconds (longer than the 30-second cleanup delay)
      setTimeout(() => {
        protectedSessions.delete(sessionId);
        console.log(`🛡️ Session ${sessionId} protection removed`);
      }, 60000);
    } else {
      console.error(`❌ Session ${sessionId} not found in progress tracker when trying to mark as completed`);
    }

    console.log('Data aggregation completed for session:', sessionId);
    
  } catch (error) {
    console.error('Data aggregation failed:', error);
    
    const status = progressTracker.get(sessionId);
    if (status && status.status !== 'completed') { // Don't overwrite completed status
      status.status = 'error';
      status.error = error instanceof Error ? error.message : 'Unknown error occurred';
      status.updatedAt = new Date();
      progressTracker.set(sessionId, status);
      console.log(`❌ Session ${sessionId} marked as error in startDataAggregation: ${status.error}`);
    } else if (status && status.status === 'completed') {
      console.log(`⚠️ Error occurred after session ${sessionId} was already completed in startDataAggregation, not overwriting`);
      // Don't throw error if session was already completed successfully
      return;
    } else {
      console.error(`❌ Session ${sessionId} not found in startDataAggregation when trying to mark as error`);
    }
    
    throw error;
  }
}

function updateProgress(sessionId: string, currentSource: string): void {
  const status = progressTracker.get(sessionId);
  if (status) {
    status.completed = Math.min(status.completed + 1, status.total);
    status.currentSource = currentSource;
    status.updatedAt = new Date();
    progressTracker.set(sessionId, status);
  }
}

function calculateTotalSources(sources?: string[]): number {
  // Base sources: Google Search + available platform adapters
  const baseSources = 5; // Approximate number of sources
  
  if (sources && sources.length > 0) {
    return sources.length + 1; // Requested sources + Google Search
  }
  
  return baseSources;
}

function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}