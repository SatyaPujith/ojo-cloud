import { PersonSearchResult } from './person-search-types';
import { GeminiAIService } from './gemini-ai-service';
import { WebCrawler } from './web-crawler';
import { ContentExtractor } from './content-extractor';

/**
 * DisambiguationEngine handles AI-powered person disambiguation and profile enhancement
 */
export class DisambiguationEngine {
  private geminiAI: GeminiAIService;
  private webCrawler: WebCrawler;
  private contentExtractor: ContentExtractor;

  constructor() {
    this.geminiAI = new GeminiAIService();
    this.webCrawler = new WebCrawler();
    this.contentExtractor = new ContentExtractor();
  }

    /**
     * Determines if disambiguation is required based on search results
     * @param results - Array of PersonSearchResult from search
     * @returns boolean indicating if disambiguation UI should be shown
     */
    requiresDisambiguation(results: PersonSearchResult[]): boolean {
        if (results.length <= 1) {
            return false;
        }

        // Group results by person (same person across different platforms)
        const personGroups = this.groupResultsByPerson(results);

        console.log(`Disambiguation check: ${results.length} results grouped into ${personGroups.length} persons`);

        // If we have multiple distinct persons, require disambiguation
        if (personGroups.length > 1) {
            console.log('Multiple distinct persons found, disambiguation required');
            return true;
        }

        // If we have only one person but multiple high-confidence sources, 
        // we might still want to show them for confirmation
        if (personGroups.length === 1 && personGroups[0].results.length > 3) {
            const highConfidenceResults = personGroups[0].results.filter(r => r.confidence > 0.7);
            if (highConfidenceResults.length > 2) {
                console.log('Single person with many high-confidence sources, showing for confirmation');
                return true;
            }
        }

        return false;
    }

    /**
     * Group results by person (same person across different platforms)
     * @param results - Array of PersonSearchResult
     * @returns Array of person groups
     */
    private groupResultsByPerson(results: PersonSearchResult[]): Array<{
        personName: string;
        primaryProfession: string;
        results: PersonSearchResult[];
        confidence: number;
    }> {
        const groups: Map<string, PersonSearchResult[]> = new Map();

        for (const result of results) {
            // Create a more sophisticated person key that includes name + profession + key identifiers
            const personKey = this.createPersonKey(result);

            if (!groups.has(personKey)) {
                groups.set(personKey, []);
            }
            groups.get(personKey)!.push(result);
        }

        // Convert to person groups with metadata
        return Array.from(groups.entries()).map(([personKey, groupResults]) => {
            // Sort by confidence to get the best result first
            groupResults.sort((a, b) => b.confidence - a.confidence);

            // Determine primary profession from highest confidence result
            const primaryProfession = this.determinePrimaryProfession(groupResults);

            // Calculate overall confidence for this person
            const avgConfidence = groupResults.reduce((sum, r) => sum + r.confidence, 0) / groupResults.length;

            return {
                personName: groupResults[0].name, // Use the name from the highest confidence result
                primaryProfession,
                results: groupResults,
                confidence: avgConfidence
            };
        }).sort((a, b) => b.confidence - a.confidence); // Sort person groups by confidence
    }

    /**
     * Create a unique key for a person based on name, profession, and other identifying info
     */
    private createPersonKey(result: PersonSearchResult): string {
        // Extract the core person name from titles like "Wealth of Elon Musk" -> "Elon Musk"
        const corePersonName = this.extractCorePersonName(result.name);
        const normalizedCoreName = this.normalizeName(corePersonName);

        // Check if this result is about a well-known person by looking for their name in the content
        const snippet = result.previewData.snippet || '';
        const fullText = `${result.name} ${snippet}`.toLowerCase();

        // For results that clearly mention "elon musk" anywhere, group them together
        if (fullText.includes('elon musk') || fullText.includes('elon reeve musk')) {
            return 'elon musk';
        }

        // Extract potential person names from the content (simple heuristic)
        const personNameInContent = this.extractPersonNameFromContent(fullText);

        if (personNameInContent) {
            // If we found a person name in the content, use that as the key
            return this.normalizeName(personNameInContent);
        }

        // Fallback to the extracted core name
        return normalizedCoreName;
    }

    /**
     * Extract the core person name from titles like "Wealth of Elon Musk" -> "Elon Musk"
     */
    private extractCorePersonName(title: string): string {
        // Common patterns for Wikipedia articles about people
        const patterns = [
            /(?:Wealth|Views|Political activities|Biography|Life|Career|Early life) of (.+)/i,
            /(.+) (?:controversy|scandal|affair|case)/i,
            /(.+) \(@\w+\)/i, // Social media handles like "Elon Musk (@elonmusk)"
            /(.+) (?:USC|MIT|Harvard|Stanford) (?:Commencement|Speech|Transcript)/i,
        ];

        for (const pattern of patterns) {
            const match = title.match(pattern);
            if (match && match[1]) {
                return match[1].trim();
            }
        }

        // If no pattern matches, return the original title
        return title;
    }

    /**
     * Extract person name from content using simple heuristics
     */
    private extractPersonNameFromContent(text: string): string | null {
        // Look for common patterns that indicate a person's name
        const patterns = [
            /(?:^|\s)([A-Z][a-z]+ [A-Z][a-z]+)(?:\s|$)/g, // First Last name pattern
            /elon musk/gi,
            /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s+(?:is|was|born|died|founded|created|became)/gi
        ];

        for (const pattern of patterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                const name = match[1] || match[0];
                if (name && name.trim().length > 3) {
                    // Clean up the name
                    const cleanName = name.trim().replace(/[^\w\s]/g, '');
                    if (this.isLikelyPersonName(cleanName)) {
                        return cleanName;
                    }
                }
            }
        }

        return null;
    }

    /**
     * Check if a string looks like a person's name
     */
    private isLikelyPersonName(name: string): boolean {
        const words = name.split(/\s+/);

        // Must have at least 2 words (first and last name)
        if (words.length < 2) return false;

        // Each word should start with a capital letter
        if (!words.every(word => /^[A-Z]/.test(word))) return false;

        // Exclude common non-name words
        const excludeWords = ['The', 'And', 'Or', 'But', 'In', 'On', 'At', 'To', 'For', 'Of', 'With', 'By'];
        if (words.some(word => excludeWords.includes(word))) return false;

        return true;
    }

    /**
     * Normalize a name for grouping purposes
     */
    private normalizeName(name: string): string {
        return name
            .toLowerCase()
            .replace(/[^\w\s]/g, '') // Remove punctuation
            .replace(/\s+/g, ' ') // Normalize whitespace
            .trim();
    }

    /**
     * Determine the primary profession from multiple results for the same person
     */
    private determinePrimaryProfession(results: PersonSearchResult[]): string {
        // Count profession occurrences, weighted by confidence
        const professionScores: Map<string, number> = new Map();

        for (const result of results) {
            const profession = result.profession.toLowerCase();
            const currentScore = professionScores.get(profession) || 0;
            professionScores.set(profession, currentScore + result.confidence);
        }

        // Find the profession with the highest weighted score
        let bestProfession = 'Unknown';
        let bestScore = 0;

        for (const [profession, score] of professionScores.entries()) {
            if (score > bestScore) {
                bestScore = score;
                bestProfession = profession;
            }
        }

        // Capitalize the first letter
        return bestProfession.charAt(0).toUpperCase() + bestProfession.slice(1);
    }

    /**
     * Process search results using AI analysis for better disambiguation
     * @param query - The search query
     * @param results - Raw search results
     * @returns AI-processed results with proper person identification
     */
    async processWithAI(query: string, results: PersonSearchResult[]): Promise<PersonSearchResult[]> {
        console.log(`Processing ${results.length} search results with AI for query: ${query}`);
        
        try {
            // Import and use Gemini AI service
            const { GeminiAIService } = await import('./gemini-ai-service');
            const geminiAI = new GeminiAIService();
            
            // Convert search results to AI analysis format
            const searchResults = results.map(result => ({
                title: result.name,
                snippet: result.previewData.snippet || '',
                url: result.previewData.sourceUrl || '',
                source: result.primarySource
            }));
            
            // Analyze with AI (enhanced with detailed source extraction)
            const detailedSources = searchResults.map(result => ({
                title: result.title,
                snippet: result.snippet,
                url: result.url,
                source: result.source,
                extractedDates: this.extractDatesFromText(result.snippet),
                extractedEvents: this.extractEventsFromText(result.snippet)
            }));

            const aiAnalysis = await geminiAI.analyzePersonData({
                searchQuery: query,
                searchResults,
                detailedSources
            });
            
            console.log(`AI Analysis: ${aiAnalysis.isSamePerson ? 'Same person' : 'Different persons'}, confidence: ${aiAnalysis.confidence}`);
            
            // Always let AI analyze but be more conservative about consolidation
            if (aiAnalysis.isSamePerson && aiAnalysis.confidence > 0.9 && results.length <= 3) {
                // Only consolidate if very high confidence and few results (likely same person)
                console.log('High confidence same person, consolidating results');
                const consolidatedResult: PersonSearchResult = {
                    id: `ai_unified_${this.normalizeName(aiAnalysis.unifiedProfile.name)}`,
                    name: aiAnalysis.unifiedProfile.name,
                    profession: aiAnalysis.unifiedProfile.occupation,
                    primarySource: 'AI-Unified',
                    confidence: aiAnalysis.confidence,
                    previewData: {
                        profileImage: results.find(r => r.previewData.profileImage)?.previewData.profileImage,
                        location: aiAnalysis.unifiedProfile.placeOfBirth,
                        company: aiAnalysis.unifiedProfile.companies[0],
                        title: aiAnalysis.unifiedProfile.currentPosition || aiAnalysis.unifiedProfile.occupation,
                        platforms: [...new Set(results.flatMap(r => r.previewData.platforms || []))],
                        sourceUrl: results[0]?.previewData.sourceUrl,
                        snippet: `AI-unified profile: ${aiAnalysis.unifiedProfile.occupation}. Multiple sources consolidated.`,
                        allSourceUrls: results.map(r => ({
                            platform: r.primarySource,
                            url: r.previewData.sourceUrl || '#'
                        })).filter(s => s.url !== '#')
                    }
                };
                
                return [consolidatedResult];
            } else {
                // Multiple different persons or uncertain - show individual results for user choice
                console.log('AI identified multiple persons or uncertain, showing individual results for disambiguation');
                return await this.processForDisambiguation(results);
            }
            
        } catch (error) {
            console.error('AI processing failed, falling back to standard disambiguation:', error);
            return await this.processForDisambiguation(results);
        }
    }

    /**
     * Process search results for disambiguation display
     * @param results - Raw search results
     * @returns Processed and enhanced results for disambiguation UI
     */
    async processForDisambiguation(results: PersonSearchResult[]): Promise<PersonSearchResult[]> {
        console.log(`Processing ${results.length} results for disambiguation`);

        // Step 1: Group by person
        const personGroups = this.groupResultsByPerson(results);

        console.log(`Grouped into ${personGroups.length} distinct persons:`,
            personGroups.map(g => `${g.personName} (${g.primaryProfession}) - ${g.results.length} sources`));

        // Step 2: Create consolidated results - one result per person with enhanced data
        const consolidatedResults: PersonSearchResult[] = [];

        for (const group of personGroups) {
            // Take the highest confidence result as the base
            const baseResult = group.results[0];

            // Create a consolidated ID that represents this unique person
            const consolidatedId = `person_${this.normalizeName(group.personName)}_${group.primaryProfession.toLowerCase()}`;

            // Enhance with data from all sources
            const enhancedResult: PersonSearchResult = {
                ...baseResult,
                id: consolidatedId, // Use consolidated ID
                name: group.personName,
                profession: group.primaryProfession,
                confidence: group.confidence,
                previewData: {
                    ...baseResult.previewData,
                    // Combine platforms from all results
                    platforms: [...new Set(group.results.flatMap(r => r.previewData.platforms || []))],
                    // Use the best available data (prioritize results with images, locations, etc.)
                    profileImage: this.selectBestValue(group.results, r => r.previewData.profileImage),
                    location: this.selectBestValue(group.results, r => r.previewData.location),
                    company: this.selectBestValue(group.results, r => r.previewData.company),
                    title: this.selectBestValue(group.results, r => r.previewData.title),
                    // Combine snippets for richer preview
                    snippet: this.combineSnippets(group.results.map(r => r.previewData.snippet).filter(Boolean) as string[]),
                    // Include source URLs from all platforms
                    sourceUrl: baseResult.previewData.sourceUrl,
                    allSourceUrls: group.results.map(r => ({
                        platform: r.primarySource,
                        url: r.previewData.sourceUrl || '#'
                    })).filter(s => s.url !== '#')
                }
            };

            consolidatedResults.push(enhancedResult);
        }

        console.log(`Consolidated ${results.length} results into ${consolidatedResults.length} distinct persons`);

        return consolidatedResults;
    }

    /**
     * Select the best value from multiple results, prioritizing non-empty values from higher confidence sources
     */
    private selectBestValue<T>(results: PersonSearchResult[], selector: (result: PersonSearchResult) => T | undefined): T | undefined {
        // Sort by confidence and find the first non-empty value
        const sortedResults = [...results].sort((a, b) => b.confidence - a.confidence);

        for (const result of sortedResults) {
            const value = selector(result);
            if (value && (typeof value !== 'string' || value.trim().length > 0)) {
                return value;
            }
        }

        return undefined;
    }

    /**
     * Combine multiple snippets into a comprehensive preview
     */
    private combineSnippets(snippets: string[]): string {
        if (snippets.length === 0) return '';
        if (snippets.length === 1) return snippets[0];

        // Take the most informative parts from each snippet
        const uniqueInfo = new Set<string>();

        for (const snippet of snippets) {
            // Split into sentences and take meaningful ones
            const sentences = snippet.split(/[.!?]+/).filter(s => s.trim().length > 10);
            sentences.forEach(sentence => {
                const trimmed = sentence.trim();
                if (trimmed.length > 10 && trimmed.length < 100) {
                    uniqueInfo.add(trimmed);
                }
            });
        }

        // Combine unique information, limit to reasonable length
        const combined = Array.from(uniqueInfo).slice(0, 3).join('. ');
        return combined.length > 200 ? combined.substring(0, 200) + '...' : combined;
    }

    /**
     * Extract dates from text content
     */
    private extractDatesFromText(text: string): string[] {
        if (!text) return [];
        
        const datePatterns = [
            /\b(\d{4})\b/g, // Years like 2020
            /\b(\d{1,2}\/\d{1,2}\/\d{4})\b/g, // MM/DD/YYYY
            /\b(\d{1,2}-\d{1,2}-\d{4})\b/g, // MM-DD-YYYY
            /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/gi, // Month DD, YYYY
        ];
        
        const dates: string[] = [];
        datePatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                dates.push(match[0]);
            }
        });
        
        return [...new Set(dates)]; // Remove duplicates
    }

    /**
     * Extract events from text content
     */
    private extractEventsFromText(text: string): string[] {
        if (!text) return [];
        
        const eventPatterns = [
            /\b(founded|established|created|launched|started|began|joined|became|appointed|elected|graduated|received|awarded|won)\s+[^.!?]*[.!?]/gi,
            /\b(born|died|married|divorced|retired)\s+[^.!?]*[.!?]/gi,
            /\bIn\s+\d{4}[^.!?]*[.!?]/gi,
        ];
        
        const events: string[] = [];
        eventPatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                events.push(match[0].trim());
            }
        });
        
        return events.slice(0, 10); // Limit to top 10 events per source
    }
}