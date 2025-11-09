"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchPortfoliosAndWebsites = exports.searchInstagramPeople = exports.searchLinkedInPeople = exports.searchAllSources = exports.searchYouTubePeople = exports.searchGooglePeople = exports.searchFacebookPeople = void 0;
// Import Wikipedia function at the top
const wiki_1 = require("./wiki");
// Helper function to extract descriptor from title and snippet
function extractDescriptor(title, snippet) {
    // Try to extract a meaningful descriptor from the title or snippet
    const titleParts = title.split(' - ');
    if (titleParts.length > 1) {
        return titleParts[1].trim();
    }
    const titleParts2 = title.split(' | ');
    if (titleParts2.length > 1) {
        return titleParts2[1].trim();
    }
    // Look for professional titles in snippet
    const professionKeywords = [
        'CEO', 'CTO', 'Engineer', 'Developer', 'Manager', 'Director', 'President',
        'Founder', 'Professor', 'Doctor', 'Researcher', 'Analyst', 'Consultant',
        'Designer', 'Artist', 'Writer', 'Journalist', 'Actor', 'Musician'
    ];
    for (const keyword of professionKeywords) {
        if (snippet.toLowerCase().includes(keyword.toLowerCase())) {
            return keyword;
        }
    }
    // Fallback to domain-based descriptor
    return 'Professional Profile';
}
// Facebook search via Google (no API required)
async function searchFacebookPeople(query) {
    const candidates = [];
    try {
        const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
        const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
        if (!apiKey || !searchEngineId) {
            console.log('Google Search API not configured - skipping Facebook search');
            return candidates;
        }
        console.log(`Starting Facebook search for: ${query}`);
        // Search specifically for Facebook profiles - better queries
        const searchQueries = [
            `"${query}" facebook profile`,
            `"${query}" facebook.com`,
            `${query} facebook`,
            `"${query}" site:facebook.com/people/`,
            `"${query}" site:facebook.com -inurl:posts -inurl:photos`
        ];
        for (const searchQuery of searchQueries) {
            try {
                const api = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(searchQuery)}&num=5`;
                const response = await fetch(api, { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    const items = data.items || [];
                    console.log(`Facebook search query "${searchQuery}" returned ${items.length} items`);
                    items.forEach((item, index) => {
                        const url = item.link;
                        const title = item.title;
                        const snippet = item.snippet;
                        const queryLower = query.toLowerCase();
                        const titleLower = title.toLowerCase();
                        const snippetLower = snippet.toLowerCase();
                        // Must be Facebook profile and contain the person's name
                        if (url.includes('facebook.com/') &&
                            !url.includes('/posts/') && !url.includes('/photos/') && !url.includes('/videos/') &&
                            !url.includes('/events/') && !url.includes('/groups/') &&
                            (titleLower.includes(queryLower) || snippetLower.includes(queryLower))) {
                            const candidate = {
                                name: title.replace(/ - Facebook$/, '').replace(/ \| Facebook$/, '').trim(),
                                descriptor: 'Facebook Profile',
                                source_url: url,
                                snippet: snippet,
                                similarity_score: Math.max(0, 1 - index * 0.1),
                                source_type: 'facebook',
                                verified: false,
                                confidence: 0.7
                            };
                            console.log(`Found Facebook candidate:`, candidate.name);
                            candidates.push(candidate);
                        }
                    });
                }
                else {
                    console.error(`Facebook search API error for query "${searchQuery}":`, response.status, response.statusText);
                }
            }
            catch (queryError) {
                console.error(`Error in Facebook search query "${searchQuery}":`, queryError);
            }
        }
    }
    catch (error) {
        console.error('Facebook search error:', error);
    }
    console.log(`Facebook search completed. Found ${candidates.length} candidates for: ${query}`);
    return candidates;
}
exports.searchFacebookPeople = searchFacebookPeople;
// Google Custom Search API - Enhanced for all people (celebrities and common people)
async function searchGooglePeople(query) {
    const candidates = [];
    try {
        const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
        const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
        console.log('Google Search API configuration:', {
            hasApiKey: !!apiKey,
            hasSearchEngineId: !!searchEngineId,
            query
        });
        if (!apiKey || !searchEngineId) {
            console.log('Google Search API not configured - skipping Google search');
            return candidates;
        }
        // Enhanced search queries for better coverage of both celebrities and common people
        const searchQueries = [
            `"${query}"`,
            `"${query}" portfolio`,
            `"${query}" website`,
            `"${query}" profile`,
            `"${query}" about`,
            `"${query}" resume`,
            `"${query}" biography`,
            `"${query}" developer`,
            `"${query}" engineer`,
            `"${query}" student`,
            `"${query}" linkedin`,
            `"${query}" github`,
            `"${query}" twitter`,
            `"${query}" medium`,
            `"${query}" projects`,
            `${query} personal site`, // Personal sites
        ];
        console.log(`Starting Google search with ${searchQueries.length} queries for: ${query}`);
        for (let i = 0; i < searchQueries.length; i++) {
            const searchQuery = searchQueries[i];
            try {
                const api = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(searchQuery)}&num=5`;
                console.log(`Google Search Query ${i + 1}/${searchQueries.length}: ${searchQuery}`);
                const response = await fetch(api, { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    const items = data.items || [];
                    console.log(`Google Search Query ${i + 1} returned ${items.length} items`);
                    items.forEach((item, index) => {
                        const url = item.link;
                        const title = item.title;
                        const snippet = item.snippet;
                        const queryLower = query.toLowerCase();
                        // More lenient person detection - check if the name appears in title or snippet
                        const titleLower = title.toLowerCase();
                        const snippetLower = snippet.toLowerCase();
                        // Check if the query name appears in the content
                        const nameWords = queryLower.split(' ');
                        const hasNameInTitle = nameWords.some(word => titleLower.includes(word));
                        const hasNameInSnippet = nameWords.some(word => snippetLower.includes(word));
                        if (hasNameInTitle || hasNameInSnippet) {
                            // Determine source type based on URL
                            let sourceType = 'google';
                            if (url.includes('linkedin.com'))
                                sourceType = 'linkedin';
                            else if (url.includes('github.com'))
                                sourceType = 'github';
                            else if (url.includes('twitter.com'))
                                sourceType = 'twitter';
                            else if (url.includes('facebook.com'))
                                sourceType = 'facebook';
                            else if (url.includes('instagram.com'))
                                sourceType = 'instagram';
                            else if (url.includes('medium.com'))
                                sourceType = 'medium';
                            else if (url.includes('dev.to'))
                                sourceType = 'devto';
                            else if (url.includes('stackoverflow.com'))
                                sourceType = 'stackoverflow';
                            else if (url.includes('quora.com'))
                                sourceType = 'quora';
                            else if (url.includes('behance.net'))
                                sourceType = 'behance';
                            else if (url.includes('dribbble.com'))
                                sourceType = 'dribbble';
                            else if (url.includes('about.me'))
                                sourceType = 'aboutme';
                            else if (url.includes('geeksforgeeks.org'))
                                sourceType = 'geeksforgeeks';
                            else if (url.includes('.edu'))
                                sourceType = 'education';
                            // Calculate confidence based on name match quality
                            let confidence = 0.6;
                            if (titleLower.includes(queryLower))
                                confidence = 0.9;
                            else if (snippetLower.includes(queryLower))
                                confidence = 0.8;
                            else if (hasNameInTitle && hasNameInSnippet)
                                confidence = 0.7;
                            const candidate = {
                                name: title.replace(/ - .*$/, '').replace(/ \| .*$/, '').trim(),
                                descriptor: extractDescriptor(title, snippet),
                                source_url: url,
                                snippet: snippet,
                                similarity_score: Math.max(0, 1 - index * 0.1),
                                source_type: sourceType,
                                verified: sourceType === 'linkedin' || sourceType === 'github',
                                confidence: confidence
                            };
                            console.log(`Found candidate from ${sourceType}:`, candidate.name);
                            candidates.push(candidate);
                        }
                    });
                }
                else {
                    console.error(`Google Search API error for query "${searchQuery}":`, response.status, response.statusText);
                    const errorData = await response.text();
                    console.error('Error details:', errorData);
                }
            }
            catch (queryError) {
                console.error(`Error in Google search query "${searchQuery}":`, queryError);
            }
            // Add small delay between requests to avoid rate limiting
            if (i < searchQueries.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
    }
    catch (error) {
        console.error('Google Search API error:', error);
    }
    console.log(`Google search completed. Found ${candidates.length} candidates for: ${query}`);
    return candidates;
}
exports.searchGooglePeople = searchGooglePeople;
// YouTube Data API - Only for actual people
async function searchYouTubePeople(query) {
    const candidates = [];
    try {
        const apiKey = process.env.YOUTUBE_API_KEY;
        if (!apiKey) {
            console.log('YouTube API key not configured - skipping YouTube search');
            return candidates;
        }
        // Search for videos about the person, not channels
        const api = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query + ' interview biography documentary')}&type=video&key=${apiKey}&maxResults=10`;
        const response = await fetch(api, { cache: 'no-store' });
        if (response.ok) {
            const data = await response.json();
            const items = data.items || [];
            // Filter for videos that mention the person in title/description
            const personVideos = items.filter((item) => {
                const title = item.snippet.title.toLowerCase();
                const description = item.snippet.description.toLowerCase();
                const queryLower = query.toLowerCase();
                // Must contain the person's name and be about them
                const hasPersonName = title.includes(queryLower) || description.includes(queryLower);
                const isAboutPerson = title.includes('interview') || title.includes('biography') ||
                    title.includes('documentary') || title.includes('profile') ||
                    description.includes('interview') || description.includes('biography');
                // Exclude TV shows, news channels, etc.
                const isNotMedia = !title.includes('tv') && !title.includes('channel') &&
                    !title.includes('show') && !title.includes('news') &&
                    !title.includes('media') && !title.includes('network');
                return hasPersonName && isAboutPerson && isNotMedia;
            });
            personVideos.slice(0, 3).forEach((item, index) => {
                const video = item.snippet;
                candidates.push({
                    name: query,
                    descriptor: 'YouTube Video',
                    source_url: `https://youtube.com/watch?v=${item.id.videoId}`,
                    snippet: video.title,
                    similarity_score: Math.max(0, 1 - index * 0.1),
                    source_type: 'youtube',
                    profile_image: video.thumbnails?.default?.url,
                    verified: false,
                    confidence: 0.5
                });
            });
        }
    }
    catch (error) {
        console.error('YouTube API error:', error);
    }
    return candidates;
}
exports.searchYouTubePeople = searchYouTubePeople;
// Unified multi-source search - Only actual people
async function searchAllSources(query) {
    console.log('=== STARTING MULTI-SOURCE SEARCH ===');
    console.log('Query:', query);
    console.log('Timestamp:', new Date().toISOString());
    try {
        console.log('Calling all search functions...');
        const [wikipediaResults, facebookResults, googleResults, youtubeResults, linkedinResults, instagramResults, portfolioResults] = await Promise.all([
            (0, wiki_1.searchWikipediaCandidates)(query).catch(err => {
                console.error('Wikipedia search failed:', err);
                return [];
            }),
            searchFacebookPeople(query).catch(err => {
                console.error('Facebook search failed:', err);
                return [];
            }),
            searchGooglePeople(query).catch(err => {
                console.error('Google search failed:', err);
                return [];
            }),
            searchYouTubePeople(query).catch(err => {
                console.error('YouTube search failed:', err);
                return [];
            }),
            searchLinkedInPeople(query).catch(err => {
                console.error('LinkedIn search failed:', err);
                return [];
            }),
            searchInstagramPeople(query).catch(err => {
                console.error('Instagram search failed:', err);
                return [];
            }),
            searchPortfoliosAndWebsites(query).catch(err => {
                console.error('Portfolio search failed:', err);
                return [];
            })
        ]);
        console.log('=== SEARCH RESULTS SUMMARY ===');
        console.log('Wikipedia results:', wikipediaResults.length);
        console.log('Facebook results:', facebookResults.length);
        console.log('Google results:', googleResults.length);
        console.log('YouTube results:', youtubeResults.length);
        console.log('LinkedIn results:', linkedinResults.length);
        console.log('Instagram results:', instagramResults.length);
        console.log('Portfolio results:', portfolioResults.length);
        // Log first result from each source for debugging
        if (wikipediaResults.length > 0)
            console.log('First Wikipedia result:', wikipediaResults[0]);
        if (facebookResults.length > 0)
            console.log('First Facebook result:', facebookResults[0]);
        if (googleResults.length > 0)
            console.log('First Google result:', googleResults[0]);
        if (youtubeResults.length > 0)
            console.log('First YouTube result:', youtubeResults[0]);
        if (linkedinResults.length > 0)
            console.log('First LinkedIn result:', linkedinResults[0]);
        if (instagramResults.length > 0)
            console.log('First Instagram result:', instagramResults[0]);
        if (portfolioResults.length > 0)
            console.log('First Portfolio result:', portfolioResults[0]);
        // Combine and deduplicate results
        const allCandidates = [
            ...wikipediaResults.map(r => ({ ...r, source_type: 'wikipedia', verified: true, confidence: 0.9 })),
            ...portfolioResults,
            ...facebookResults,
            ...googleResults,
            ...youtubeResults,
            ...linkedinResults,
            ...instagramResults
        ];
        console.log(`Total candidates before filtering: ${allCandidates.length}`);
        // Additional filtering to ensure only people (more lenient)
        const peopleOnly = allCandidates.filter(candidate => {
            const name = candidate.name.toLowerCase();
            const snippet = candidate.snippet.toLowerCase();
            // Only exclude very obvious non-people content
            const isNotPerson = name.includes('tv channel') ||
                name.includes('news network') ||
                name.includes('media company') ||
                name.includes('organization website') ||
                snippet.includes('tv channel') ||
                snippet.includes('news network');
            return !isNotPerson;
        });
        console.log(`Candidates after people filtering: ${peopleOnly.length}`);
        // Deduplicate by name similarity and source URL
        const deduplicated = deduplicateCandidates(peopleOnly);
        console.log(`After deduplication: ${deduplicated.length} candidates`);
        // Sort by confidence and similarity, prioritize Wikipedia, limit to unique people
        const finalResults = deduplicated
            .sort((a, b) => {
            // Wikipedia results get priority
            if (a.source_type === 'wikipedia' && b.source_type !== 'wikipedia')
                return -1;
            if (b.source_type === 'wikipedia' && a.source_type !== 'wikipedia')
                return 1;
            const scoreA = (a.confidence * 0.6) + (a.similarity_score * 0.4);
            const scoreB = (b.confidence * 0.6) + (b.similarity_score * 0.4);
            return scoreB - scoreA;
        })
            .slice(0, 10); // Return top 10 unique people candidates
        // If we have very few results, try a basic fallback search
        if (finalResults.length < 2) {
            console.log('Few results found, trying fallback basic search...');
            try {
                const fallbackResults = await performBasicFallbackSearch(query);
                finalResults.push(...fallbackResults);
                console.log(`Added ${fallbackResults.length} fallback results`);
            }
            catch (fallbackError) {
                console.error('Fallback search failed:', fallbackError);
            }
        }
        console.log('=== FINAL SEARCH RESULTS ===');
        console.log(`Returning ${finalResults.length} candidates for query: ${query}`);
        finalResults.forEach((candidate, index) => {
            console.log(`${index + 1}. ${candidate.name} (${candidate.source_type}) - Confidence: ${candidate.confidence}`);
        });
        console.log('=== END MULTI-SOURCE SEARCH ===');
        return finalResults;
    }
    catch (error) {
        console.error('Error in searchAllSources:', error);
        return [];
    }
}
exports.searchAllSources = searchAllSources;
// Enhanced deduplication logic - eliminate duplicates and non-people
function deduplicateCandidates(candidates) {
    const seen = new Set();
    const result = [];
    for (const candidate of candidates) {
        const name = candidate.name.toLowerCase().trim();
        const snippet = candidate.snippet.toLowerCase();
        // Skip if it's clearly not a person
        const isNotPerson = name.includes('cinematic universe') ||
            name.includes('universe') ||
            name.includes('franchise') ||
            name.includes('media') ||
            name.includes('tv') ||
            name.includes('channel') ||
            name.includes('show') ||
            name.includes('news') ||
            name.includes('company') ||
            name.includes('organization') ||
            snippet.includes('franchise') ||
            snippet.includes('media franchise') ||
            snippet.includes('shared universe');
        if (isNotPerson)
            continue;
        // Create a normalized key for deduplication
        const normalizedName = name.replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
        const key = `${normalizedName}-${candidate.source_type}`;
        // Check if we already have this person from a different source
        const existingIndex = result.findIndex(r => {
            const existingName = r.name.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
            return existingName === normalizedName;
        });
        if (existingIndex >= 0) {
            // Keep the higher confidence result
            if (candidate.confidence > result[existingIndex].confidence) {
                result[existingIndex] = candidate;
            }
        }
        else if (!seen.has(key)) {
            seen.add(key);
            result.push(candidate);
        }
    }
    return result;
}
// LinkedIn search via Google (no API required)
async function searchLinkedInPeople(query) {
    const candidates = [];
    try {
        const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
        const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
        if (!apiKey || !searchEngineId) {
            console.log('Google Search API not configured - skipping LinkedIn search');
            return candidates;
        }
        console.log(`Starting LinkedIn search for: ${query}`);
        // Search specifically for LinkedIn profiles - better queries
        const searchQueries = [
            `"${query}" linkedin profile`,
            `"${query}" linkedin.com`,
            `${query} linkedin`,
            `"${query}" site:linkedin.com/in/`,
            `"${query}" professional profile linkedin`
        ];
        for (const searchQuery of searchQueries) {
            try {
                const api = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(searchQuery)}&num=5`;
                const response = await fetch(api, { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    const items = data.items || [];
                    console.log(`LinkedIn search query "${searchQuery}" returned ${items.length} items`);
                    items.forEach((item, index) => {
                        const url = item.link;
                        const title = item.title;
                        const snippet = item.snippet;
                        const queryLower = query.toLowerCase();
                        const titleLower = title.toLowerCase();
                        const snippetLower = snippet.toLowerCase();
                        // Must be LinkedIn profile and contain the person's name
                        if (url.includes('linkedin.com/in/') &&
                            (titleLower.includes(queryLower) || snippetLower.includes(queryLower))) {
                            // Extract professional title from LinkedIn title
                            const professionalTitle = title.replace(/ - LinkedIn$/, '').replace(/^[^-]+ - /, '').trim();
                            const candidate = {
                                name: title.split(' - ')[0].trim(),
                                descriptor: professionalTitle || 'LinkedIn Professional',
                                source_url: url,
                                snippet: snippet,
                                similarity_score: Math.max(0, 1 - index * 0.1),
                                source_type: 'linkedin',
                                verified: true,
                                confidence: 0.8
                            };
                            console.log(`Found LinkedIn candidate:`, candidate.name);
                            candidates.push(candidate);
                        }
                    });
                }
                else {
                    console.error(`LinkedIn search API error for query "${searchQuery}":`, response.status, response.statusText);
                }
            }
            catch (queryError) {
                console.error(`Error in LinkedIn search query "${searchQuery}":`, queryError);
            }
        }
    }
    catch (error) {
        console.error('LinkedIn search error:', error);
    }
    console.log(`LinkedIn search completed. Found ${candidates.length} candidates for: ${query}`);
    return candidates;
}
exports.searchLinkedInPeople = searchLinkedInPeople;
// Instagram search via Google (no API required)
async function searchInstagramPeople(query) {
    const candidates = [];
    try {
        const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
        const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
        if (!apiKey || !searchEngineId) {
            console.log('Google Search API not configured - skipping Instagram search');
            return candidates;
        }
        // Search specifically for Instagram profiles - better queries
        const searchQueries = [
            `"${query}" instagram profile`,
            `"${query}" instagram.com`,
            `${query} instagram`,
            `"${query}" site:instagram.com -inurl:/p/ -inurl:/reel/`,
            `"${query}" instagram account`
        ];
        for (const searchQuery of searchQueries) {
            const api = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(searchQuery)}&num=5`;
            const response = await fetch(api, { cache: 'no-store' });
            if (response.ok) {
                const data = await response.json();
                const items = data.items || [];
                items.forEach((item, index) => {
                    const url = item.link;
                    const title = item.title.toLowerCase();
                    const snippet = item.snippet.toLowerCase();
                    const queryLower = query.toLowerCase();
                    // Must be Instagram profile and contain the person's name
                    if (url.includes('instagram.com/') &&
                        !url.includes('/p/') && !url.includes('/reel/') && !url.includes('/tv/') &&
                        (title.includes(queryLower) || snippet.includes(queryLower))) {
                        // Extract Instagram username from URL
                        const instagramMatch = url.match(/instagram\.com\/([^\/\?]+)/);
                        const username = instagramMatch ? instagramMatch[1] : 'unknown';
                        candidates.push({
                            name: item.title.replace(/ - .*$/, '').trim(),
                            descriptor: `Instagram Profile`,
                            source_url: url,
                            snippet: item.snippet,
                            similarity_score: Math.max(0, 1 - index * 0.1),
                            source_type: 'instagram',
                            verified: false,
                            confidence: 0.7
                        });
                    }
                });
            }
        }
    }
    catch (error) {
        console.error('Instagram search error:', error);
    }
    return candidates;
}
exports.searchInstagramPeople = searchInstagramPeople;
// Portfolio and personal website search
async function searchPortfoliosAndWebsites(query) {
    const candidates = [];
    try {
        const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
        const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
        if (!apiKey || !searchEngineId) {
            console.log('Google Search API not configured - skipping portfolio search');
            return candidates;
        }
        console.log(`Starting portfolio search for: ${query}`);
        // Specific queries for finding portfolios and personal websites
        const portfolioQueries = [
            `"${query}" portfolio`,
            `"${query}" personal website`,
            `"${query}" developer portfolio`,
            `"${query}" projects showcase`,
            `"${query}" resume website`,
            `"${query}" about me`,
            `${query} site:github.io`,
            `${query} site:netlify.app`,
            `${query} site:vercel.app`,
            `${query} site:herokuapp.com`,
            `${query} filetype:pdf resume`, // PDF resumes
        ];
        for (const searchQuery of portfolioQueries) {
            try {
                const api = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(searchQuery)}&num=5`;
                const response = await fetch(api, { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    const items = data.items || [];
                    console.log(`Portfolio search query "${searchQuery}" returned ${items.length} items`);
                    items.forEach((item, index) => {
                        const url = item.link;
                        const title = item.title;
                        const snippet = item.snippet;
                        const queryLower = query.toLowerCase();
                        const titleLower = title.toLowerCase();
                        const snippetLower = snippet.toLowerCase();
                        // Check if this looks like a personal portfolio/website
                        const portfolioIndicators = [
                            'portfolio', 'personal website', 'about me', 'resume', 'cv',
                            'projects', 'developer', 'engineer', 'student', 'designer'
                        ];
                        const hasPortfolioIndicators = portfolioIndicators.some(indicator => titleLower.includes(indicator) || snippetLower.includes(indicator));
                        const hasPersonName = titleLower.includes(queryLower) || snippetLower.includes(queryLower);
                        if (hasPersonName && (hasPortfolioIndicators || url.includes('github.io') || url.includes('netlify.app') || url.includes('vercel.app'))) {
                            const candidate = {
                                name: title.split(' - ')[0].split(' | ')[0].trim(),
                                descriptor: 'Personal Portfolio/Website',
                                source_url: url,
                                snippet: snippet,
                                similarity_score: Math.max(0, 1 - index * 0.1),
                                source_type: 'google',
                                verified: false,
                                confidence: 0.8 // High confidence for portfolios
                            };
                            console.log(`Found portfolio candidate:`, candidate.name);
                            candidates.push(candidate);
                        }
                    });
                }
                else {
                    console.error(`Portfolio search API error for query "${searchQuery}":`, response.status, response.statusText);
                }
            }
            catch (queryError) {
                console.error(`Error in portfolio search query "${searchQuery}":`, queryError);
            }
        }
    }
    catch (error) {
        console.error('Portfolio search error:', error);
    }
    console.log(`Portfolio search completed. Found ${candidates.length} candidates for: ${query}`);
    return candidates;
}
exports.searchPortfoliosAndWebsites = searchPortfoliosAndWebsites;
// Basic fallback search function
async function performBasicFallbackSearch(query) {
    const candidates = [];
    try {
        const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
        const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
        if (!apiKey || !searchEngineId) {
            return candidates;
        }
        console.log('Performing basic fallback search for:', query);
        // Very basic search - just the name
        const api = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(`"${query}"`)}&num=10`;
        const response = await fetch(api, { cache: 'no-store' });
        if (response.ok) {
            const data = await response.json();
            const items = data.items || [];
            console.log(`Fallback search returned ${items.length} items`);
            items.forEach((item, index) => {
                const url = item.link;
                const title = item.title;
                const snippet = item.snippet;
                const queryLower = query.toLowerCase();
                // Very basic check - just see if the name appears
                if (title.toLowerCase().includes(queryLower) || snippet.toLowerCase().includes(queryLower)) {
                    candidates.push({
                        name: title.split(' - ')[0].trim(),
                        descriptor: 'Web Search Result',
                        source_url: url,
                        snippet: snippet,
                        similarity_score: Math.max(0, 1 - index * 0.1),
                        source_type: 'google',
                        verified: false,
                        confidence: 0.4 // Lower confidence for fallback results
                    });
                }
            });
        }
    }
    catch (error) {
        console.error('Fallback search error:', error);
    }
    return candidates.slice(0, 3); // Limit fallback results
}
