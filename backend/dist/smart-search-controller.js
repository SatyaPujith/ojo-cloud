"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSmartSearchController = exports.SmartSearchController = void 0;
const wiki_1 = require("./wiki");
const multi_source_1 = require("./multi-source");
/**
 * Smart Search Controller - Implements intelligent search strategy
 */
class SmartSearchController {
    /**
     * Main search function with intelligent strategy
     */
    async searchPerson(query) {
        console.log('🧠 Smart Search Controller starting for:', query);
        // Step 1: Check if this is a common name that needs disambiguation
        const isCommonName = this.isCommonName(query);
        console.log(`📝 Query analysis: "${query}"`);
        console.log(`👥 Common name detected: ${isCommonName}`);
        // Step 2: Search Wikipedia first
        console.log('📚 Step 1: Searching Wikipedia...');
        const wikipediaResults = await (0, wiki_1.searchWikipedia)(query);
        console.log(`📖 Wikipedia search results: ${wikipediaResults.length} found`);
        if (wikipediaResults.length > 0) {
            console.log(`✅ Found ${wikipediaResults.length} Wikipedia results`);
            // If we found Wikipedia results and it's not a common name, use Wikipedia directly
            if (!isCommonName && wikipediaResults.length === 1) {
                console.log('🎯 Strategy: Wikipedia Direct (single result, not common name)');
                return {
                    strategy: 'wikipedia-direct',
                    candidates: [{
                            name: query,
                            descriptor: 'Wikipedia Biography',
                            source_url: wikipediaResults[0].url,
                            snippet: wikipediaResults[0].extract,
                            similarity_score: 1.0,
                            source_type: 'wikipedia',
                            verified: true,
                            confidence: 0.95,
                            image_url: wikipediaResults[0].image?.url,
                            isWikipediaPerson: true,
                            wikipediaData: wikipediaResults[0]
                        }],
                    wikipediaResults,
                    requiresDisambiguation: false,
                    commonNameDetected: isCommonName,
                    searchQuery: query
                };
            }
            // Check if first Wikipedia result is an exact match for the query
            const firstResult = wikipediaResults[0];
            const extractedName = this.extractPersonNameFromWikipedia(firstResult?.extract || '', query);
            // Check for exact match using multiple criteria
            const isExactMatch = firstResult && (extractedName.toLowerCase() === query.toLowerCase() ||
                firstResult.url.toLowerCase().includes(query.toLowerCase().replace(/\s+/g, '_')) ||
                this.isNameVariation(extractedName, query));
            // For famous people, if we have a clear exact match, use direct Wikipedia strategy
            // even if there are multiple results (like Bill Gates + Bill Gates Sr.)
            if (isExactMatch && !isCommonName) {
                console.log('🎯 Strategy: Wikipedia Direct (exact match found)');
                // Only return the exact match result, not all Wikipedia results
                const mainCandidate = {
                    name: this.extractPersonNameFromWikipedia(firstResult.extract, query),
                    descriptor: 'Wikipedia Biography',
                    source_url: firstResult.url,
                    snippet: firstResult.extract.substring(0, 200) + '...',
                    similarity_score: 1.0,
                    source_type: 'wikipedia',
                    verified: true,
                    confidence: 0.95,
                    image_url: firstResult.image?.url,
                    isWikipediaPerson: true,
                    wikipediaData: firstResult
                };
                return {
                    strategy: 'wikipedia-direct',
                    candidates: [mainCandidate],
                    wikipediaResults: [firstResult],
                    commonNameDetected: isCommonName,
                    requiresDisambiguation: false,
                    searchQuery: query
                };
            }
            // Check if we have a clear primary result even with multiple Wikipedia results
            const hasClearPrimary = wikipediaResults.length > 1 &&
                wikipediaResults[0].url.toLowerCase().includes(query.toLowerCase().replace(/\s+/g, '_'));
            // Only use disambiguation for common names OR when we don't have a clear primary result
            if (isCommonName && !hasClearPrimary) {
                console.log('🔀 Strategy: Disambiguation (common name detected)');
                // Get additional candidates from multi-source for disambiguation
                const multiSourceResults = await (0, multi_source_1.searchAllSources)(query);
                // Combine Wikipedia and multi-source results
                const allCandidates = [
                    ...wikipediaResults.map((wiki, index) => ({
                        name: this.extractPersonNameFromWikipedia(wiki.extract, query),
                        descriptor: 'Wikipedia Biography',
                        source_url: wiki.url,
                        snippet: wiki.extract,
                        similarity_score: Math.max(0, 1 - index * 0.1),
                        source_type: 'wikipedia',
                        verified: true,
                        confidence: 0.95,
                        image_url: wiki.image?.url,
                        isWikipediaPerson: true,
                        wikipediaData: wiki
                    })),
                    ...multiSourceResults.slice(0, 5).map(result => ({
                        ...result,
                        isWikipediaPerson: false
                    }))
                ];
                return {
                    strategy: 'disambiguation',
                    candidates: allCandidates,
                    wikipediaResults,
                    requiresDisambiguation: true,
                    commonNameDetected: isCommonName,
                    searchQuery: query
                };
            }
            // For non-common names with Wikipedia results, use Wikipedia direct strategy
            console.log('🎯 Strategy: Wikipedia Direct (non-common name with Wikipedia results)');
            const candidates = wikipediaResults.map((wiki, index) => ({
                name: this.extractPersonNameFromWikipedia(wiki.extract, query),
                descriptor: 'Wikipedia Biography',
                source_url: wiki.url,
                snippet: wiki.extract.substring(0, 200) + '...',
                similarity_score: Math.max(0, 1 - index * 0.1),
                source_type: 'wikipedia',
                verified: true,
                confidence: Math.max(0.9 - index * 0.1, 0.7),
                image_url: wiki.image?.url,
                isWikipediaPerson: true,
                wikipediaData: wiki
            }));
            return {
                strategy: 'wikipedia-direct',
                candidates,
                wikipediaResults,
                commonNameDetected: isCommonName,
                requiresDisambiguation: false,
                searchQuery: query
            };
        }
        // Step 3: No Wikipedia results or single non-common name result - use multi-source
        console.log('🌐 Step 2: No suitable Wikipedia results, using multi-source search...');
        const multiSourceResults = await (0, multi_source_1.searchAllSources)(query);
        if (multiSourceResults.length === 0) {
            console.log('❌ No results found from any source');
            return {
                strategy: 'multi-source',
                candidates: [],
                requiresDisambiguation: false,
                commonNameDetected: isCommonName,
                searchQuery: query
            };
        }
        // If we have multiple results or it's a common name, require disambiguation
        const requiresDisambiguation = multiSourceResults.length > 1 || isCommonName;
        console.log(`🎯 Strategy: Multi-source (${multiSourceResults.length} results, disambiguation: ${requiresDisambiguation})`);
        return {
            strategy: 'multi-source',
            candidates: multiSourceResults.map(result => ({
                ...result,
                isWikipediaPerson: false
            })),
            requiresDisambiguation,
            commonNameDetected: isCommonName,
            searchQuery: query
        };
    }
    /**
     * Check if a name is common and likely needs disambiguation
     */
    isCommonName(query) {
        // Only very common first names that definitely need disambiguation
        const veryCommonFirstNames = [
            // Indian very common names
            'satya', 'sai', 'raj', 'kumar', 'singh', 'sharma', 'gupta', 'patel', 'reddy', 'rao',
            'krishna', 'rama', 'rahul', 'amit', 'rohit', 'rajesh', 'suresh', 'mahesh', 'ganesh',
            // Western very common names  
            'john', 'james', 'robert', 'michael', 'william', 'david', 'richard', 'joseph',
            'thomas', 'charles', 'daniel', 'matthew', 'mark', 'paul', 'andrew', 'joshua',
            'brian', 'george', 'ryan', 'jacob', 'gary', 'nicholas', 'eric', 'jonathan',
            'stephen', 'larry', 'justin', 'scott', 'brandon', 'benjamin', 'samuel',
            // Female very common names
            'mary', 'patricia', 'jennifer', 'linda', 'elizabeth', 'barbara', 'susan',
            'jessica', 'sarah', 'karen', 'nancy', 'lisa', 'betty', 'helen', 'sandra',
            'donna', 'carol', 'ruth', 'sharon', 'michelle', 'laura', 'kimberly', 'deborah'
        ];
        const queryLower = query.toLowerCase().trim();
        const words = queryLower.split(' ');
        // Only consider it common if:
        // 1. It's a single word (first name only) that's very common, OR
        // 2. The first name is very common AND the full name is short (2 words or less)
        if (words.length === 1) {
            return veryCommonFirstNames.includes(words[0]);
        }
        else if (words.length === 2) {
            return veryCommonFirstNames.includes(words[0]);
        }
        // For longer names (3+ words), don't consider them common
        // This allows "Satya Nadella" to use Wikipedia direct, but "Satya" alone would need disambiguation
        return false;
    }
    /**
     * Check if two names are variations of each other (e.g., Bill vs William)
     */
    isNameVariation(name1, name2) {
        const commonVariations = {
            'william': ['bill', 'billy', 'will'],
            'robert': ['bob', 'bobby', 'rob', 'robbie'],
            'richard': ['rick', 'ricky', 'dick'],
            'michael': ['mike', 'micky'],
            'christopher': ['chris'],
            'anthony': ['tony'],
            'matthew': ['matt'],
            'andrew': ['andy'],
            'benjamin': ['ben'],
            'alexander': ['alex'],
            'jonathan': ['jon'],
            'nicholas': ['nick'],
            'elizabeth': ['liz', 'beth', 'betty'],
            'jennifer': ['jen', 'jenny'],
            'patricia': ['pat', 'patty'],
            'margaret': ['meg', 'maggie'],
            'catherine': ['kate', 'cathy'],
            'stephanie': ['steph']
        };
        const words1 = name1.toLowerCase().split(/\s+/);
        const words2 = name2.toLowerCase().split(/\s+/);
        // Check if any word in name1 has a variation that matches any word in name2
        for (const word1 of words1) {
            for (const word2 of words2) {
                if (word1 === word2)
                    continue; // Already exact match
                // Check if word1 is a variation of word2
                const variations1 = commonVariations[word1] || [];
                const variations2 = commonVariations[word2] || [];
                if (variations1.includes(word2) || variations2.includes(word1)) {
                    return true;
                }
            }
        }
        return false;
    }
    /**
     * Extract person name from Wikipedia extract
     */
    extractPersonNameFromWikipedia(extract, fallbackName) {
        // Try to extract the full name from the first sentence
        const firstSentence = extract.split('.')[0];
        const nameMatch = firstSentence.match(/^([A-Z][a-z]+ (?:[A-Z][a-z]+ )*[A-Z][a-z]+)/);
        if (nameMatch) {
            return nameMatch[1];
        }
        // Fallback to the search query
        return fallbackName;
    }
    /**
     * Validate that a Wikipedia result is actually about a person
     */
    async validateWikipediaPerson(wikidataId) {
        if (!wikidataId) {
            return true; // Assume it's a person if no Wikidata ID
        }
        try {
            return await (0, wiki_1.getWikidataIsHuman)(wikidataId);
        }
        catch (error) {
            console.warn('Failed to validate Wikidata person:', error);
            return true; // Assume it's a person if validation fails
        }
    }
}
exports.SmartSearchController = SmartSearchController;
/**
 * Factory function to create smart search controller
 */
function createSmartSearchController() {
    return new SmartSearchController();
}
exports.createSmartSearchController = createSmartSearchController;
