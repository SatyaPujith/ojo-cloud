# 🎯 Ojo - Wikipedia for Everyone's Journey

> **Ojo** *(Spanish for "eye")* - See beyond who someone is today, discover how they got there.

## 🚀 The Problem We're Solving

**Wikipedia is great, but...**
- **Limited Scope**: Only covers the globally famous
- **Static Snapshots**: Shows who someone *is*, not *how they became* that person
- **Missing Journeys**: No insight into the exact steps, education, jobs, and turning points

**Ojo changes this.**

## ✨ What is Ojo?

Ojo is **Wikipedia for everyone** - from Sundar Pichai to your local entrepreneur. We don't just tell you *who* someone is, we show you *their complete journey* - mapped out in a beautiful, structured timeline.

**Search any name** and discover:
- 📚 Educational background and key certifications
- 💼 Career progression with exact roles and companies
- 🏗️ Projects and achievements over time
- 🎯 Critical turning points and decisions
- 🔗 Social profiles and contributions across platforms

## 🌟 Key Features

### 🔍 Multi-Source Intelligence
- **Google Search API** - Web presence and comprehensive search results
- **Wikipedia Integration** - Structured biographical data and timelines
- **Gemini AI** - Intelligent data synthesis and timeline generation
- **Elasticsearch** - Fast caching and search optimization (15-day cache)

### 📊 Interactive Timeline Visualization
- **Chronological Journey** - See the exact path someone took
- **Milestone Markers** - Key achievements and turning points
- **Rich Media Support** - Images, links, and detailed descriptions
- **Responsive Design** - Works perfectly on all devices

### 🎯 Universal Accessibility
- **For Anyone** - From global celebrities to notable figures
- **Inspiration Engine** - Learn from others' paths and strategies
- **Fast Results** - Cached data for instant retrieval

## 🛠️ Tech Stack

### Frontend (React + Vite)
- **React 18** with TypeScript
- **Vite 6** for lightning-fast development
- **Tailwind CSS** for beautiful, responsive design
- **Radix UI Components** for accessible, modern UI
- **Deployed on Google Cloud Run**

### Backend (Next.js)
- **Next.js 15** with App Router
- **Gemini 2.0 Flash** for AI-powered timeline generation
- **Google Search API** for comprehensive web data
- **Elasticsearch** for intelligent caching
- **Deployed on Google Cloud Run**

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Google Cloud account
- Gemini API key
- Google Search API key
- Elasticsearch instance (optional, for caching)

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/ojo.git
cd ojo
```

### 2. Backend Setup
```bash
cd backend
npm install --legacy-peer-deps

# Copy environment template
cp .env.example .env

# Edit .env with your keys (see Environment Variables section)
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install

# Copy environment template
cp .env.example .env

# Edit .env with backend URL
npm run dev
```

## 🔑 Environment Variables

### Backend (.env)
```bash
# Gemini AI Configuration
GEMINI_API_KEY=your-gemini-api-key

# Google Search API
GOOGLE_SEARCH_API_KEY=your-google-search-api-key
GOOGLE_SEARCH_ENGINE_ID=your-search-engine-id

# Elasticsearch (Optional - for caching)
ELASTICSEARCH_NODE=https://your-elasticsearch-url:443
ELASTICSEARCH_API_KEY=your-elasticsearch-api-key

# Optional: Social Media APIs
FACEBOOK_APP_ID=your-facebook-app-id
FACEBOOK_APP_SECRET=your-facebook-app-secret
LINKEDIN_CLIENT_ID=your-linkedin-client-id
LINKEDIN_CLIENT_SECRET=your-linkedin-client-secret
YOUTUBE_API_KEY=your-youtube-api-key
```

### Frontend (.env)
```bash
# API Configuration
VITE_API_URL=http://localhost:3000/api
```

## 📁 Project Structure

```
ojo/
├── backend/                    # Next.js API server
│   ├── app/
│   │   ├── api/               # API routes
│   │   │   ├── fetch/         # Person data fetching
│   │   │   ├── search/        # Search endpoints
│   │   │   └── elasticsearch/ # Cache management
│   │   └── profile/           # Profile pages
│   ├── lib/                   # Core services
│   │   ├── gemini-ai-service.ts
│   │   ├── google-search-api.ts
│   │   ├── elasticsearch-service.ts
│   │   └── data-aggregation-orchestrator.ts
│   ├── Dockerfile             # Docker configuration
│   └── middleware.ts          # CORS and security
│
├── frontend/                  # React Vite application
│   ├── src/
│   │   ├── components/        # React components
│   │   ├── utils/            # Helper functions
│   │   └── App.tsx           # Main application
│   ├── Dockerfile            # Docker configuration
│   └── vite.config.ts        # Vite configuration
│
├── deploy-backend.ps1        # Backend deployment script
├── deploy-frontend.ps1       # Frontend deployment script
└── README.md                 # This file
```

## 🌐 Deployment to Google Cloud Run

### Prerequisites
- Google Cloud SDK installed
- Google Cloud project created
- Docker installed (for local testing)

### Backend Deployment

1. **Set your project ID**:
```bash
gcloud config set project YOUR_PROJECT_ID
```

2. **Deploy using the script**:
```powershell
# Windows PowerShell
.\deploy-backend.ps1
```

Or manually:
```bash
# Build and push Docker image
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/ojo-backend ./backend

# Deploy to Cloud Run
gcloud run deploy ojo-backend \
  --image gcr.io/YOUR_PROJECT_ID/ojo-backend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars="GEMINI_API_KEY=your-key,GOOGLE_SEARCH_API_KEY=your-key,..."
```

3. **Set environment variables**:
```powershell
# Use the provided script
.\set-cloud-run-env.ps1
```

### Frontend Deployment

1. **Update frontend .env** with your backend URL:
```bash
VITE_API_URL=https://your-backend-url.run.app/api
```

2. **Deploy using the script**:
```powershell
# Windows PowerShell
.\deploy-frontend.ps1
```

Or manually:
```bash
# Build and push Docker image
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/ojo-frontend ./frontend

# Deploy to Cloud Run
gcloud run deploy ojo-frontend \
  --image gcr.io/YOUR_PROJECT_ID/ojo-frontend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080
```

### Important Notes

- **CORS Configuration**: The backend middleware is configured to allow cross-origin requests
- **Session Management**: Sessions are stored in-memory and file-based storage
- **Caching**: Elasticsearch provides 15-day caching for faster subsequent searches
- **API Keys**: Never commit real API keys to version control

## 🔍 How It Works

### Search Flow

1. **User searches for a person** → Frontend sends request to backend
2. **Backend creates session** → Returns session ID to track progress
3. **Data aggregation starts**:
   - Google Search API fetches web results
   - Wikipedia data is extracted and parsed
   - Gemini AI synthesizes information into structured timeline
4. **Frontend polls for progress** → Shows real-time updates
5. **Results displayed** → Interactive timeline with all events
6. **Data cached** → Stored in Elasticsearch for 15 days

### Key Components

- **DataAggregationOrchestrator**: Coordinates all data sources
- **GeminiAIService**: Processes and structures timeline data
- **GoogleSearchAPIService**: Fetches comprehensive web results
- **ElasticsearchService**: Manages caching and fast retrieval
- **SessionStorage**: Tracks search progress and results

## 🛡️ Privacy & Ethics

- **Public Data Only**: Aggregates only publicly available information
- **Transparent Sources**: Shows where each piece of information comes from
- **No Personal Storage**: Data is cached temporarily (15 days) for performance
- **Respects Boundaries**: Only processes publicly accessible profiles

## 📈 Roadmap

### Current Features ✅
- [x] Multi-source data aggregation
- [x] Interactive timeline visualization
- [x] Google Search integration
- [x] Wikipedia data extraction
- [x] Gemini AI timeline generation
- [x] Elasticsearch caching
- [x] Responsive design
- [x] Google Cloud Run deployment

### Future Enhancements
- [ ] Real-time social media integration
- [ ] User authentication and saved searches
- [ ] Advanced filtering and sorting
- [ ] Export timeline as PDF
- [ ] Mobile app
- [ ] API for third-party integrations

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

---

## 🌟 The Vision

**Ojo isn't just a tool** - it's a movement to democratize the understanding of human potential. By making every journey visible and learnable, we inspire the next generation of innovators, leaders, and changemakers.

Because **knowing where someone is today is useful**, but **knowing how they reached there is inspiring**.

---

**Live Demo**: [https://ojo-frontend-347356418076.us-central1.run.app](https://ojo-frontend-347356418076.us-central1.run.app)

*Built with ❤️ for everyone who's ever wondered "How did they get there?"*
