"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchWikipedia = exports.extractTimelineEvents = exports.getWikipediaFullText = exports.getWikidataIsHuman = exports.getWikidataDOB = exports.getWikipediaSummary = exports.searchWikipediaCandidates = void 0;
async function searchWikipediaCandidates(query) {
    console.log(`Starting Wikipedia search for: ${query}`);
    try {
        const api = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=6&srsearch=${encodeURIComponent(query)}`;
        console.log('Wikipedia API URL:', api);
        const resp = await fetch(api, { cache: 'no-store' });
        if (!resp.ok) {
            console.error('Wikipedia API error:', resp.status, resp.statusText);
            return [];
        }
        const data = await resp.json();
        const results = (data?.query?.search || []);
        console.log(`Wikipedia API returned ${results.length} raw results`);
        // Filter to likely person pages only and titles that actually contain the query token
        const disallowed = /(discography|election|album|film|soundtrack|season|episode|legislative|list of)/i;
        const firstToken = query.trim().toLowerCase().split(/\s+/)[0];
        const filteredResults = results
            .filter((r) => r.ns === 0 && !disallowed.test(r.title || ''))
            .filter((r) => {
            const titleLc = String(r.title || '').toLowerCase();
            const words = titleLc.split(/[^a-z0-9]+/);
            return words.includes(firstToken);
        })
            .map((r) => {
            const title = r.title;
            const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s/g, '_'))}`;
            const snippet = (r.snippet || '').replace(/<\/?span[^>]*>/g, '').replace(/<[^>]+>/g, '');
            const similarity = Math.max(0, 1 - (r.index || 0) * 0.1);
            return {
                name: title,
                descriptor: r.title,
                source_url: url,
                snippet,
                similarity_score: similarity,
            };
        });
        console.log(`Wikipedia search completed. Found ${filteredResults.length} candidates for: ${query}`);
        if (filteredResults.length > 0) {
            console.log('First Wikipedia result:', filteredResults[0]);
        }
        return filteredResults;
    }
    catch (error) {
        console.error('Wikipedia search error:', error);
        return [];
    }
}
exports.searchWikipediaCandidates = searchWikipediaCandidates;
async function getWikipediaSummary(title) {
    const api = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const resp = await fetch(api, { cache: 'no-store' });
    if (!resp.ok)
        return null;
    const data = await resp.json();
    const url = data?.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s/g, '_'))}`;
    const image = data?.thumbnail?.source ? { url: data.thumbnail.source } : undefined;
    const wikidataId = data?.wikibase_item;
    return { extract: data?.extract || '', url, image, wikidataId };
}
exports.getWikipediaSummary = getWikipediaSummary;
async function getWikidataDOB(wikidataId) {
    try {
        const api = `https://www.wikidata.org/wiki/Special:EntityData/${encodeURIComponent(wikidataId)}.json`;
        const resp = await fetch(api, { cache: 'no-store' });
        if (!resp.ok)
            return null;
        const data = await resp.json();
        const entity = data?.entities?.[wikidataId];
        const p569 = entity?.claims?.P569?.[0]?.mainsnak?.datavalue?.value?.time;
        if (!p569)
            return null;
        // Format like +1972-06-10T00:00:00Z -> 1972-06-10
        const match = p569.match(/([+-]?\d{4}-\d{2}-\d{2})/);
        if (!match)
            return null;
        const iso = match[1].replace('+', '');
        return iso;
    }
    catch {
        return null;
    }
}
exports.getWikidataDOB = getWikidataDOB;
async function getWikidataIsHuman(wikidataId) {
    try {
        const api = `https://www.wikidata.org/wiki/Special:EntityData/${encodeURIComponent(wikidataId)}.json`;
        const resp = await fetch(api, { cache: 'no-store' });
        if (!resp.ok)
            return false;
        const data = await resp.json();
        const entity = data?.entities?.[wikidataId];
        const instanceClaims = entity?.claims?.P31 || [];
        // Q5 is human
        return instanceClaims.some((c) => c?.mainsnak?.datavalue?.value?.id === 'Q5');
    }
    catch {
        return false;
    }
}
exports.getWikidataIsHuman = getWikidataIsHuman;
async function getWikipediaFullText(title) {
    try {
        const api = `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&exintro=false&explaintext=true&titles=${encodeURIComponent(title)}`;
        const resp = await fetch(api, { cache: 'no-store' });
        if (!resp.ok)
            return null;
        const data = await resp.json();
        const pages = data?.query?.pages || {};
        const page = Object.values(pages)[0];
        return page?.extract || null;
    }
    catch {
        return null;
    }
}
exports.getWikipediaFullText = getWikipediaFullText;
async function extractTimelineEvents(fullText, personName) {
    const events = [];
    const lines = fullText.split('\n').filter(line => line.trim());
    for (const line of lines) {
        // Look for year patterns and career/education keywords
        const yearMatch = line.match(/(\d{4})/);
        if (!yearMatch)
            continue;
        const year = yearMatch[1];
        const lowerLine = line.toLowerCase();
        // Education events
        if (lowerLine.includes('graduated') || lowerLine.includes('degree') || lowerLine.includes('university') || lowerLine.includes('college') || lowerLine.includes('studied')) {
            events.push({
                date: `${year}-01-01`,
                event_text: line.trim(),
                categories: ['education'],
                source_snippet: line.trim().substring(0, 100),
                confidence: 0.8
            });
        }
        // Career events
        if (lowerLine.includes('joined') || lowerLine.includes('founded') || lowerLine.includes('started') || lowerLine.includes('became') || lowerLine.includes('appointed') || lowerLine.includes('ceo') || lowerLine.includes('director') || lowerLine.includes('president')) {
            events.push({
                date: `${year}-01-01`,
                event_text: line.trim(),
                categories: ['career'],
                source_snippet: line.trim().substring(0, 100),
                confidence: 0.8
            });
        }
        // Awards and recognition
        if (lowerLine.includes('award') || lowerLine.includes('honor') || lowerLine.includes('recognition') || lowerLine.includes('prize') || lowerLine.includes('medal')) {
            events.push({
                date: `${year}-01-01`,
                event_text: line.trim(),
                categories: ['award'],
                source_snippet: line.trim().substring(0, 100),
                confidence: 0.8
            });
        }
        // Personal milestones
        if (lowerLine.includes('married') || lowerLine.includes('birth') || lowerLine.includes('death') || lowerLine.includes('retired')) {
            events.push({
                date: `${year}-01-01`,
                event_text: line.trim(),
                categories: ['personal'],
                source_snippet: line.trim().substring(0, 100),
                confidence: 0.8
            });
        }
    }
    return events.slice(0, 10); // Limit to top 10 events
}
exports.extractTimelineEvents = extractTimelineEvents;
/**
 * Search Wikipedia for comprehensive person data
 */
async function searchWikipedia(personName) {
    try {
        console.log(`Searching Wikipedia for comprehensive data on: ${personName}`);
        // Step 1: Search for candidates
        const candidates = await searchWikipediaCandidates(personName);
        if (candidates.length === 0) {
            console.log('No Wikipedia candidates found');
            return [];
        }
        const results = [];
        // Step 2: Get detailed data for the best candidates (limit to top 2)
        for (const candidate of candidates.slice(0, 2)) {
            try {
                // Get summary
                const summary = await getWikipediaSummary(candidate.name);
                if (!summary)
                    continue;
                // Check if it's actually about a person
                if (summary.wikidataId) {
                    const isHuman = await getWikidataIsHuman(summary.wikidataId);
                    if (!isHuman) {
                        console.log(`Skipping ${candidate.name} - not a person according to Wikidata`);
                        continue;
                    }
                }
                // Get full text for timeline extraction
                const fullText = await getWikipediaFullText(candidate.name);
                let timeline = [];
                if (fullText) {
                    timeline = await extractTimelineEvents(fullText, personName);
                    console.log(`Extracted ${timeline.length} timeline events for ${candidate.name}`);
                }
                results.push({
                    url: summary.url,
                    extract: summary.extract,
                    image: summary.image,
                    wikidataId: summary.wikidataId,
                    fullText: fullText || undefined,
                    timeline
                });
            }
            catch (error) {
                console.error(`Error processing Wikipedia candidate ${candidate.name}:`, error);
                continue;
            }
        }
        console.log(`Wikipedia search completed. Found ${results.length} comprehensive results`);
        return results;
    }
    catch (error) {
        console.error('Wikipedia search error:', error);
        return [];
    }
}
exports.searchWikipedia = searchWikipedia;
