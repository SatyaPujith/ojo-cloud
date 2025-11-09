FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --legacy-peer-deps

# Copy application files
COPY . .

# Set dummy env vars for build (they won't be used at runtime)
ENV GOOGLE_SEARCH_API_KEY=dummy \
    GOOGLE_SEARCH_ENGINE_ID=dummy \
    GEMINI_API_KEY=dummy \
    TIDB_HOST=dummy \
    TIDB_USERNAME=dummy \
    TIDB_PASSWORD=dummy \
    TIDB_DATABASE=dummy \
    ELASTICSEARCH_NODE=http://dummy:9200 \
    ELASTICSEARCH_API_KEY=dummy

# Build the application
RUN npm run build

# Expose port
EXPOSE 8080

# Set environment variable for port
ENV PORT=8080

# Start the application
CMD ["npm", "start"]
