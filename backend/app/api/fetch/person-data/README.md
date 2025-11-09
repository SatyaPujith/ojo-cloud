# Person Data Fetch API

This API endpoint provides comprehensive data fetching for confirmed person selections with progress tracking and organized data sections.

## Endpoint

`/api/fetch/person-data`

## Methods

### POST - Start Data Fetching

Initiates data aggregation for a confirmed person selection.

**Request Body:**
```json
{
  "personId": "string",      // Required: Unique identifier for the person
  "personName": "string",    // Required: Name of the person to fetch data for
  "sessionId": "string",     // Optional: Session ID for tracking (auto-generated if not provided)
  "sources": ["string"]      // Optional: Array of specific sources to fetch from
}
```

**Response:**
```json
{
  "success": true,
  "progress": {
    "completed": 0,
    "total": 5,
    "currentSource": "Initializing..."
  }
}
```

**Headers:**
- `X-Session-Id`: Session ID for progress tracking

### GET - Check Progress

Retrieves the current progress and results of data fetching.

**Query Parameters:**
- `sessionId`: Required session ID for tracking

**Response (In Progress):**
```json
{
  "success": true,
  "progress": {
    "completed": 3,
    "total": 5,
    "currentSource": "LinkedIn"
  }
}
```

**Response (Completed):**
```json
{
  "success": true,
  "data": {
    "personalInfo": { /* ... */ },
    "professionalInfo": { /* ... */ },
    "socialPresence": { /* ... */ },
    "achievements": [ /* ... */ ],
    "sources": [ /* ... */ ]
  },
  "progress": {
    "completed": 5,
    "total": 5,
    "currentSource": "Completed"
  }
}
```

## Error Responses

All error responses follow this format:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable error message",
    "retryable": true
  }
}
```

### Error Codes

- `INVALID_PERSON_ID`: Missing or empty personId parameter
- `INVALID_PERSON_NAME`: Missing or empty personName parameter
- `MISSING_SESSION_ID`: Missing sessionId parameter for progress tracking
- `SESSION_NOT_FOUND`: Session not found or has expired
- `SESSION_EXPIRED`: Session has expired (24 hour limit)
- `AGGREGATION_ERROR`: Data aggregation process failed
- `INTERNAL_ERROR`: Internal server error

## Usage Example

```javascript
// Start data fetching
const startResponse = await fetch('/api/fetch/person-data', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    personId: 'john-doe-123',
    personName: 'John Doe'
  })
});

const startData = await startResponse.json();
const sessionId = startResponse.headers.get('X-Session-Id');

// Poll for progress
const checkProgress = async () => {
  const progressResponse = await fetch(`/api/fetch/person-data?sessionId=${sessionId}`);
  const progressData = await progressResponse.json();
  
  if (progressData.data) {
    // Data fetching completed
    console.log('Person data:', progressData.data);
  } else if (progressData.progress) {
    // Still in progress
    console.log(`Progress: ${progressData.progress.completed}/${progressData.progress.total}`);
    setTimeout(checkProgress, 2000); // Check again in 2 seconds
  }
};

checkProgress();
```

## Features

- **Asynchronous Processing**: Data fetching runs in the background
- **Progress Tracking**: Real-time progress updates with current source information
- **Session Management**: 24-hour session expiration with automatic cleanup
- **Error Handling**: Comprehensive error handling with retry information
- **Source Attribution**: Complete source tracking and attribution for all data
- **CORS Support**: Cross-origin requests supported
- **Organized Data**: Response data organized into logical sections

## Requirements Fulfilled

This endpoint fulfills the following requirements:
- **2.3**: Comprehensive data fetching from multiple sources
- **6.3**: Progress tracking and status updates during data fetching
- **6.4**: Response formatting with organized data sections