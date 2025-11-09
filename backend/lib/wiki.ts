export interface WikiCandidate {
  name: string;
  descriptor: string;
  source_url: string;
  snippet: string;
  similarity_score: number;
}

export async function searchWikipediaCandidates(query: string): Promise<WikiCandidate[]> {
  console.log(`Starting Wikipedia search for: ${query}`);

  try {
    // Try multiple search strategies for better results
    const searchQueries = [
      query, // Original query
      query.replace(/\s+III$/, ''), // Remove "III" suffix (e.g., "William Henry Gates III" -> "William Henry Gates")
      query.replace(/\s+Jr\.?$/, ''), // Remove "Jr" suffix
      query.replace(/\s+Sr\.?$/, ''), // Remove "Sr" suffix
      // Common name mappings
      query.replace(/^William Henry Gates III$/i, 'Bill Gates'),
      query.replace(/^William Henry Gates$/i, 'Bill Gates'),
      query.replace(/^Elon Reeve Musk$/i, 'Elon Musk'),
      query.replace(/^Satya Narayana Nadella$/i, 'Satya Nadella'),
      query.replace(/^Steven Paul Jobs$/i, 'Steve Jobs'),
      query.replace(/^Mark Elliot Zuckerberg$/i, 'Mark Zuckerberg'),
      // Try just first and last name for long names
      query.split(' ').length > 2 ? `${query.split(' ')[0]} ${query.split(' ').slice(-1)[0]}` : null
    ].filter(q => q && q.trim()).filter((q, index, arr) => arr.indexOf(q) === index); // Remove duplicates and nulls

    let allResults: WikiCandidate[] = [];

    for (const searchQuery of searchQueries) {
      const api = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=6&srsearch=${encodeURIComponent(searchQuery as string)}`;
      console.log(`Wikipedia API URL for "${searchQuery}":`, api);

      const resp = await fetch(api, { 
        cache: 'no-store',
        signal: AbortSignal.timeout(10000) // 10 second timeout
      });

      if (!resp.ok) {
        console.error(`Wikipedia API error for "${searchQuery}":`, resp.status, resp.statusText);
        continue;
      }

      const data = await resp.json();
      const results = (data?.query?.search || []) as any[];

      console.log(`Wikipedia API returned ${results.length} raw results for "${searchQuery}"`);

      // Filter to likely person pages only and titles that actually contain the query token
      const disallowed = /(discography|election|album|film|soundtrack|season|episode|legislative|list of|disambiguation)/i;
      const firstToken = (searchQuery as string).trim().toLowerCase().split(/\s+/)[0];

      const filteredResults = results
        .filter((r) => r.ns === 0 && !disallowed.test(r.title || ''))
        .filter((r) => {
          const titleLc = String(r.title || '').toLowerCase();
          const words = titleLc.split(/[^a-z0-9]+/);
          return words.includes(firstToken) || titleLc.includes('bill gates');
        })
        .map((r) => {
          const title = r.title as string;
          const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s/g, '_'))}`;
          const snippet = (r.snippet || '').replace(/<\/?span[^>]*>/g, '').replace(/<[^>]+>/g, '');
          const similarity = Math.max(0, 1 - (r.index || 0) * 0.1);
          return {
            name: title,
            descriptor: r.title,
            source_url: url,
            snippet,
            similarity_score: similarity,
          } as WikiCandidate;
        });

      allResults.push(...filteredResults);

      // If we found good results, prioritize them
      if (filteredResults.length > 0) {
        console.log(`Found ${filteredResults.length} candidates for "${searchQuery}"`);
        break; // Use the first successful search
      }
    }

    // Remove duplicates and sort by similarity
    const uniqueResults = allResults.filter((result, index, arr) => 
      arr.findIndex(r => r.source_url === result.source_url) === index
    ).sort((a, b) => b.similarity_score - a.similarity_score);

    console.log(`Wikipedia search completed. Found ${uniqueResults.length} candidates for: ${query}`);
    if (uniqueResults.length > 0) {
      console.log('First Wikipedia result:', uniqueResults[0]);
    }

    return uniqueResults;
  } catch (error) {
    console.error('Wikipedia search error:', error);
    return [];
  }
}

export async function getWikipediaSummary(title: string): Promise<{ extract: string; url: string; image?: { url: string }; wikidataId?: string; } | null> {
  const api = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const resp = await fetch(api, { cache: 'no-store' });
  if (!resp.ok) return null;
  const data = await resp.json();
  const url = data?.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s/g, '_'))}`;
  const image = data?.thumbnail?.source ? { url: data.thumbnail.source as string } : undefined;
  const wikidataId = data?.wikibase_item as string | undefined;
  return { extract: data?.extract || '', url, image, wikidataId };
}

export async function getWikidataDOB(wikidataId: string): Promise<string | null> {
  try {
    const api = `https://www.wikidata.org/wiki/Special:EntityData/${encodeURIComponent(wikidataId)}.json`;
    const resp = await fetch(api, { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = await resp.json();
    const entity = data?.entities?.[wikidataId];
    const p569 = entity?.claims?.P569?.[0]?.mainsnak?.datavalue?.value?.time as string | undefined;
    if (!p569) return null;
    // Format like +1972-06-10T00:00:00Z -> 1972-06-10
    const match = p569.match(/([+-]?\d{4}-\d{2}-\d{2})/);
    if (!match) return null;
    const iso = match[1].replace('+', '');
    return iso;
  } catch {
    return null;
  }
}

export async function getWikidataIsHuman(wikidataId: string): Promise<boolean> {
  try {
    const api = `https://www.wikidata.org/wiki/Special:EntityData/${encodeURIComponent(wikidataId)}.json`;
    const resp = await fetch(api, { cache: 'no-store' });
    if (!resp.ok) return false;
    const data = await resp.json();
    const entity = data?.entities?.[wikidataId];
    const instanceClaims = entity?.claims?.P31 || [];
    // Q5 is human
    return instanceClaims.some((c: any) => c?.mainsnak?.datavalue?.value?.id === 'Q5');
  } catch {
    return false;
  }
}

export async function getWikipediaFullText(title: string): Promise<string | null> {
  try {
    const api = `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&exintro=false&explaintext=true&titles=${encodeURIComponent(title)}`;
    const resp = await fetch(api, { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = await resp.json();
    const pages = data?.query?.pages || {};
    const page = Object.values(pages)[0] as any;
    return page?.extract || null;
  } catch {
    return null;
  }
}

export async function extractTimelineEvents(fullText: string, personName: string): Promise<Array<{
  date: string;
  event_text: string;
  categories: string[];
  source_snippet: string;
  confidence: number;
}>> {
  const events = [];
  const lines = fullText.split('\n').filter(line => line.trim());

  for (const line of lines) {
    // Look for year patterns and career/education keywords
    const yearMatch = line.match(/(\d{4})/);
    if (!yearMatch) continue;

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

/**
 * Search Wikipedia for comprehensive person data
 */
export async function searchWikipedia(personName: string): Promise<Array<{
  url: string;
  extract: string;
  image?: { url: string };
  wikidataId?: string;
  fullText?: string;
  timeline?: Array<{
    date: string;
    event_text: string;
    categories: string[];
    source_snippet: string;
    confidence: number;
  }>;
}>> {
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
        if (!summary) continue;

        // Check if it's actually about a person
        if (summary.wikidataId) {
          const isHuman = await getWikidataIsHuman(summary.wikidataId);
          if (!isHuman) {
            console.log(`Skipping ${candidate.name} - not a person according to Wikidata`);
            continue;
          }
        } else {
          // If no Wikidata ID, check if it's a disambiguation page or clearly not a person
          const extract = summary.extract.toLowerCase();
          if (extract.includes('may refer to') || 
              extract.includes('disambiguation') ||
              extract.includes('is a list of') ||
              extract.includes('can refer to')) {
            console.log(`Skipping ${candidate.name} - appears to be a disambiguation page`);
            continue;
          }
          
          // For pages without Wikidata ID, use heuristics to detect if it's about a person
          const personIndicators = [
            'born', 'birth', 'died', 'death', 'american', 'businessman', 'entrepreneur',
            'founder', 'ceo', 'president', 'author', 'philanthropist', 'inventor',
            'engineer', 'developer', 'programmer', 'scientist', 'researcher'
          ];
          
          const hasPersonIndicators = personIndicators.some(indicator => 
            extract.includes(indicator)
          );
          
          if (!hasPersonIndicators) {
            console.log(`Skipping ${candidate.name} - doesn't appear to be about a person`);
            continue;
          }
        }

        // Get full text for timeline extraction
        const fullText = await getWikipediaFullText(candidate.name);
        let timeline: Array<{
          date: string;
          event_text: string;
          categories: string[];
          source_snippet: string;
          confidence: number;
        }> = [];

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

      } catch (error) {
        console.error(`Error processing Wikipedia candidate ${candidate.name}:`, error);
        continue;
      }
    }

    console.log(`Wikipedia search completed. Found ${results.length} comprehensive results`);
    return results;

  } catch (error) {
    console.error('Wikipedia search error:', error);
    return [];
  }
}


