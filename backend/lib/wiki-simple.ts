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
    const api = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=6&srsearch=${encodeURIComponent(query)}`;
    console.log('Wikipedia API URL:', api);
    
    const resp = await fetch(api, { cache: 'no-store' });
    
    if (!resp.ok) {
      console.error('Wikipedia API error:', resp.status, resp.statusText);
      return [];
    }
    
    const data = await resp.json();
    const results = (data?.query?.search || []) as any[];
    
    console.log(`Wikipedia API returned ${results.length} raw results`);
    
    // Simple filtering - just exclude obvious non-person pages
    const disallowed = /(discography|election|album|film|soundtrack|season|episode|legislative|list of|disambiguation|category:|template:|file:|user:|talk:|wikipedia:|help:|portal:|draft:|media:|special:|project:)/i;
    
    // Very targeted concept filtering - only obvious non-person concepts
    const obviousConcepts = /(^concept$|^meaning$|^definition$|^etymology$|^word$|^term$|philosophy of|mythology|^deity$|^festival$|^celebration$|^theory$|^law$|^principle$|^method$|^technique$|^system$|^device$|^tool$|^instrument$|^element$|^chemical$|^formula$|^equation$)/i;
    
    const firstToken = query.trim().toLowerCase().split(/\s+/)[0];
    
    const filteredResults = results
      .filter((r) => r.ns === 0 && !disallowed.test(r.title || ''))
      .filter((r) => {
        const titleLc = String(r.title || '').toLowerCase();
        const snippetLc = String(r.snippet || '').toLowerCase();
        
        // Must contain the query token
        const words = titleLc.split(/[^a-z0-9]+/);
        const hasQueryToken = words.includes(firstToken);
        
        // Only filter out very obvious concepts
        const isObviousConcept = obviousConcepts.test(titleLc);
        
        console.log(`🔍 Checking: "${r.title}"`);
        console.log(`  - Has query token: ${hasQueryToken}`);
        console.log(`  - Is obvious concept: ${isObviousConcept}`);
        
        // Include if it has the query token and isn't an obvious concept
        const shouldInclude = hasQueryToken && !isObviousConcept;
        console.log(`  - Should include: ${shouldInclude}`);
        
        return shouldInclude;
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
      
    console.log(`Wikipedia search completed. Found ${filteredResults.length} candidates for: ${query}`);
    if (filteredResults.length > 0) {
      console.log('First Wikipedia result:', filteredResults[0]);
    }
    
    return filteredResults;
  } catch (error) {
    console.error('Wikipedia search error:', error);
    return [];
  }
}