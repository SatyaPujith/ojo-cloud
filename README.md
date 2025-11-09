# OJO - People Insights Platform

A comprehensive people insights platform that aggregates data from multiple sources including Wikipedia, Google Search, and social media platforms to create detailed profiles with timeline events.

## Features

- 🔍 **Multi-Source Data Aggregation**: Collects data from Wikipedia, Google Search, and various social platforms
- 🤖 **AI-Powered Analysis**: Uses Google Gemini AI to analyze and unify data from multiple sources
- 📊 **Timeline Generation**: Creates comprehensive timelines of events from aggregated data
- 🔄 **Smart Caching**: 15-day Elasticsearch cache for faster subsequent searches
- 🌐 **RESTful API**: Clean API architecture with session-based progress tracking
- 🎨 **Modern UI**: React-based frontend with Vite for fast development

## Architecture

### Backend (Next.js)
- **Framework**: Next.js 15 with App Router
- **AI**: Google Gemini 2.0 Flash for data analysis
- **Search**: Google Custom Search API
- **Cache**: Elasticsearch for 15-day data persistence
- **APIs**: RESTful endpoints with session-based progress tracking

### Frontend (React + Vite)
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite 6
- **UI Components**: Radix UI primitives
- **Styling**: Tailwind CSS

## Prerequisites

- Node.js 20 or higher
- Google Cloud account (for deployment)
- API Keys:
  - Google Gemini API key
  - Google Custom Search API key and Engine ID
  - Elasticsearch instance (optional, for caching)

## Local Development Setup

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd ojo-updated-main
```

### 2. Backend Setup

```bash
cd backend
npm install --legacy-peer-deps

# Copy environment file and configure
cp .env.example .env
# Edit .env with your API keys
```

**Required environment variables:**
- `GEMINI_API_KEY`: Your Google Gemini API key
- `GOOGLE_SEARCH_API_KEY`: Google Custom Search API key
- `GOOGLE_SEARCH_ENGINE_ID`: Google Custom Search Engine ID
- `ELASTICSEARCH_NODE`: Elasticsearch URL (optional)
- `ELASTICSEARCH_API_KEY`: Elasticsearch API key (optional)

```bash
# Start backend development server
npm run dev
```

Backend will run on `http://localhost:3000`

### 3. Frontend Setup

```bash
cd frontend
npm install

# Copy environment file and configure
cp .env.example .env
# Edit .env with your backend URL
```

```bash
# Start frontend development server
npm run dev
```

Frontend will run on `http://localhost:5173`

## Deployment to Google Cloud Run

### Prerequisites
- Google Cloud SDK installed and configured
- Docker installed (for local testing)
- Google Cloud project with billing enabled

### 1. Deploy Backend

```bash
# Copy and configure deployment script
cp deploy-backend.example.ps1 deploy-backend.ps1
# Edit deploy-backend.ps1 with your project details

# Run deployment
.\deploy-backend.ps1
```

### 2. Set Environment Variables

```bash
# Copy and configure environment script
cp set-cloud-run-env.example.ps1 set-cloud-run-env.ps1
# Edit with your API keys

# Apply environment variables
.\set-cloud-run-env.ps1
```

### 3. Deploy Frontend

```bash
# Copy and configure deployment script
cp deploy-frontend.example.ps1 deploy-frontend.ps1
# Edit with your backend URL

# Run deployment
.\deploy-frontend.ps1
```

## API Endpoints

### Search & Data Fetching
- `POST /api/fetch/person-data` - Start person data aggregation
- `GET /api/fetch/person-data?sessionId={id}` - Get progress/results

### Testing
- `GET /api/test-gemini-ai` - Test Gemini AI integration
- `GET /api/health` - Health check endpoint

### Elasticsearch
- `POST /api/elasticsearch/init` - Initialize Elasticsearch index
- `POST /api/elasticsearch/cleanup` - Clean expired records

## Project Structure

```
.
├── backend/
│   ├── app/
│   │   ├── api/              # API routes
│   │   └── profile/          # Profile pages
│   ├── lib/                  # Core libraries
│   │   ├── gemini-ai-service.ts
│   │   ├── data-aggregation-orchestrator.ts
│   │   ├── elasticsearch-service.ts
│   │   └── ...
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/       # React components
│   │   ├── utils/            # Utilities
│   │   └── App.tsx
│   ├── Dockerfile
│   └── package.json
└── README.md
```

## Environment Variables

### Backend (.env)
```env
GEMINI_API_KEY=your-gemini-api-key
GOOGLE_SEARCH_API_KEY=your-google-search-api-key
GOOGLE_SEARCH_ENGINE_ID=your-search-engine-id
ELASTICSEARCH_NODE=https://your-elasticsearch-url:443
ELASTICSEARCH_API_KEY=your-elasticsearch-api-key
DEMO_MODE=true
```

### Frontend (.env)
```env
VITE_API_URL=http://localhost:3000/api
```

## Security Notes

- Never commit `.env` files to version control
- Use example files (`.env.example`) for documentation
- Store sensitive credentials in Google Cloud Secret Manager for production
- All deployment scripts with credentials are gitignored

## Troubleshooting

### Gemini API 403 Error
- Ensure your API key has access to `gemini-2.0-flash` model
- Check that the Generative Language API is enabled in Google Cloud Console

### CORS Issues
- Backend middleware is configured for CORS
- Ensure `Access-Control-Expose-Headers` includes `X-Session-Id`

### Elasticsearch Connection Issues
- Verify Elasticsearch URL and API key
- Check network connectivity
- Elasticsearch is optional; app works without it (no caching)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

[Your License Here]

## Support

For issues and questions, please open an issue on GitHub.
