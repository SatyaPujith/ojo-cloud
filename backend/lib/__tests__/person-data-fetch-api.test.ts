import { NextRequest } from 'next/server';
import { POST, GET } from '../../app/api/fetch/person-data/route';

// Mock the dependencies
jest.mock('../data-aggregation-orchestrator');
jest.mock('../google-search-api');
jest.mock('../web-crawler');
jest.mock('../content-extractor');
jest.mock('../source-attribution-manager');
jest.mock('../platform-scraping-adapters');

describe('/api/fetch/person-data', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Clear any existing progress tracking
    jest.resetModules();
  });

  describe('POST /api/fetch/person-data', () => {
    it('should return error for missing personId', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: JSON.stringify({
          personName: 'John Doe'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe('INVALID_PERSON_ID');
    });

    it('should return error for missing personName', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: JSON.stringify({
          personId: 'john-doe-123'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe('INVALID_PERSON_NAME');
    });

    it('should return error for empty personId', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: JSON.stringify({
          personId: '',
          personName: 'John Doe'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe('INVALID_PERSON_ID');
    });

    it('should return error for empty personName', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: JSON.stringify({
          personId: 'john-doe-123',
          personName: '   '
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe('INVALID_PERSON_NAME');
    });

    it('should start data aggregation with valid parameters', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: JSON.stringify({
          personId: 'john-doe-123',
          personName: 'John Doe',
          sessionId: 'test-session-123'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.progress).toBeDefined();
      expect(data.progress?.completed).toBeGreaterThanOrEqual(0);
      expect(data.progress?.total).toBeGreaterThan(0);
      expect(response.headers.get('X-Session-Id')).toBe('test-session-123');
    });

    it('should generate session ID when not provided', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: JSON.stringify({
          personId: 'john-doe-123',
          personName: 'John Doe'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(response.headers.get('X-Session-Id')).toMatch(/^session_\d+_[a-z0-9]+$/);
    });

    it('should handle invalid JSON body', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: 'invalid json',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe('INTERNAL_ERROR');
    });

    it('should include CORS headers', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: JSON.stringify({
          personId: 'john-doe-123',
          personName: 'John Doe'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await POST(request);

      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });
  });

  describe('GET /api/fetch/person-data', () => {
    it('should return error for missing sessionId', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe('MISSING_SESSION_ID');
    });

    it('should return error for non-existent session', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data?sessionId=non-existent');

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe('SESSION_NOT_FOUND');
    });

    it('should include CORS headers', async () => {
      const request = new NextRequest('http://localhost:3000/api/fetch/person-data?sessionId=test');

      const response = await GET(request);

      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });
  });

  describe('Progress tracking integration', () => {
    it('should track progress through complete flow', async () => {
      // Start data fetch
      const postRequest = new NextRequest('http://localhost:3000/api/fetch/person-data', {
        method: 'POST',
        body: JSON.stringify({
          personId: 'john-doe-123',
          personName: 'John Doe',
          sessionId: 'integration-test-session'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const postResponse = await POST(postRequest);
      const postData = await postResponse.json();

      expect(postResponse.status).toBe(200);
      expect(postData.success).toBe(true);
      expect(postData.progress?.completed).toBeGreaterThanOrEqual(0);

      // Check progress immediately
      const getRequest = new NextRequest('http://localhost:3000/api/fetch/person-data?sessionId=integration-test-session');
      const getResponse = await GET(getRequest);
      const getData = await getResponse.json();

      expect(getResponse.status).toBe(200);
      expect(getData.success).toBe(true);
      expect(getData.progress).toBeDefined();
    });
  });
});