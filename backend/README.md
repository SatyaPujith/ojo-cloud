# TIDB Backend

A Next.js API server for the OJO neural biography mapping system, featuring AI-powered data generation and TiDB database integration.

## 🚀 Features

- **AI-Powered Data Generation**: Gemini AI integration for biographical research
- **Multi-Source Data Aggregation**: Wikipedia, Wikidata, and web search integration
- **Vector Search**: Semantic search with embeddings
- **RESTful API**: Clean, documented endpoints
- **Database Integration**: TiDB (MySQL-compatible) for data storage
- **Real-time Processing**: Instant profile generation

## 🛠️ Tech Stack

- **Backend**: Next.js 15 + TypeScript
- **Database**: TiDB (MySQL-compatible)
- **AI**: Google Gemini API
- **API**: RESTful endpoints
- **Deployment**: Render

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- TiDB database instance
- Google Gemini API key

### Installation
```bash
# Clone the repository
git clone https://github.com/yourusername/tidb-backend.git
cd tidb-backend

# Install dependencies
npm install

# Start development server
npm run dev
```

### Environment Setup
Create a `.env` file:
```bash
# TiDB Database Configuration
DATABASE_URL=mysql://username:password@host:port/database
TIDB_HOST=your-tidb-host
TIDB_PORT=4000
TIDB_USERNAME=your-username
TIDB_PASSWORD=your-password
TIDB_DATABASE=people_insights

# AI Configuration
GEMINI_API_KEY=your-gemini-api-key
```

## 📡 API Endpoints

### Profiles
- `GET /api/search?q={query}` - Search for profiles
- `GET /api/profiles/{id}` - Get profile details
- `GET /api/profiles/{id}/events` - Get profile timeline events
- `POST /api/profiles/create-from-wikipedia` - Create profile from Wikipedia

### Events
- `GET /api/profiles/{id}/events` - Get all events for a profile
- `GET /api/profiles/{id}/download` - Download profile as PDF

## 📦 Deployment

### Render (Recommended)
1. Connect this repository to Render
2. Set build command: `npm run build`
3. Set start command: `npm start`
4. Add all environment variables in Render dashboard

## 🔗 Frontend Integration

This backend is designed to work with the OJO frontend:
- **Development**: `http://localhost:5173`
- **Production**: `https://ojo-frontend.netlify.app`