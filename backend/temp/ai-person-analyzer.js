"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AIPersonAnalyzer = void 0;
const gemini_ai_service_1 = require("./gemini-ai-service");
class AIPersonAnalyzer {
    constructor() {
        this.geminiAI = new gemini_ai_service_1.GeminiAIService();
    }
    /**
     * Generate comprehensive timeline for a specific selected person
     */
    async generateComprehensiveTimeline(personData, additionalSources) {
        console.log(`🕒 Generating comprehensive timeline for: ${personData.name}`);
        try {
            // Combine existing sources with any additional sources
            const allSources = [...personData.sources, ...(additionalSources || [])];
            // Create a focused data collection for this specific person
            const focusedDataCollection = {
                query: personData.name,
                totalSources: allSources.length,
                collectedSources: allSources,
                rawSearchResults: []
            };
            // Build a specialized prompt for timeline generation
            const timelinePrompt = this.buildTimelineGenerationPrompt(focusedDataCollection, personData);
            console.log('🧠 Sending person data to AI for comprehensive timeline generation...');
            const aiResponse = await this.geminiAI.analyzePersonData({
                searchQuery: personData.name,
                searchResults: [],
                comprehensiveSourceData: allSources,
                timelineGenerationMode: true,
                customPrompt: timelinePrompt
            });
            // Process the response to extract enhanced timeline
            const enhancedTimeline = this.extractEnhancedTimeline(aiResponse, personData);
            // Return updated person with comprehensive timeline
            return {
                ...personData,
                comprehensiveTimeline: enhancedTimeline,
                confidence: Math.min(personData.confidence + 0.1, 1.0) // Slightly increase confidence
            };
        }
        catch (error) {
            console.error('❌ Timeline generation failed:', error);
            // Return original person data if timeline generation fails
            return personData;
        }
    }
    /**
     * Analyze all collected data to identify distinct persons and create comprehensive timelines
     */
    async analyzeAllData(dataCollection) {
        console.log(`🤖 Starting AI analysis of ${dataCollection.collectedSources.length} sources for: ${dataCollection.query}`);
        try {
            // Step 1: Prepare comprehensive data for AI analysis
            const analysisPrompt = this.buildComprehensiveAnalysisPrompt(dataCollection);
            // Step 2: Get AI analysis
            console.log('🧠 Sending comprehensive data to Gemini AI...');
            const aiResponse = await this.geminiAI.analyzePersonData({
                searchQuery: dataCollection.query,
                searchResults: [],
                comprehensiveSourceData: dataCollection.collectedSources
            });
            // Step 3: Process AI response into structured format
            const analysisResult = await this.processAIResponse(aiResponse, dataCollection);
            console.log(`✅ AI analysis complete: Found ${analysisResult.distinctPersonsFound} distinct persons`);
            return analysisResult;
        }
        catch (error) {
            console.error('❌ AI analysis failed:', error);
            // Fallback: Create basic analysis
            return this.createFallbackAnalysis(dataCollection);
        }
    }
    /**
     * Build comprehensive analysis prompt for AI
     */
    buildComprehensiveAnalysisPrompt(dataCollection) {
        const sourcesData = dataCollection.collectedSources.map((source, index) => `
SOURCE ${index + 1}:
Platform: ${source.platform}
URL: ${source.url}
Title: ${source.title}
Snippet: ${source.snippet}
Full Content: ${source.extractedText?.substring(0, 1000) || 'Not available'}...
Extracted Dates: ${source.dates?.join(', ') || 'None'}
Extracted Events: ${source.events?.slice(0, 3).join(' | ') || 'None'}
Personal Info: ${JSON.stringify(source.personalInfo || {}).substring(0, 200)}
${source.error ? `Error: ${source.error}` : ''}
`).join('\n---\n');
        return `
You are an expert at analyzing multiple data sources to identify distinct persons and create comprehensive biographical timelines.

CRITICAL TASK: Analyze ALL the following sources for "${dataCollection.query}" and determine if they represent ONE person or MULTIPLE different persons.

SOURCES TO ANALYZE:
${sourcesData}

ANALYSIS INSTRUCTIONS:
1. CAREFULLY examine each source to determine if they refer to the same person or different people
2. Look for DISTINGUISHING FACTORS that indicate DIFFERENT persons:
   - Different FULL NAMES (e.g., "Botuku Satya Pujith" vs "Maddu Satya Pujith" vs "Satya Pujith Reddy")
   - Different LOCATIONS/CITIES (e.g., one in Hyderabad, another in Mumbai)
   - Different COMPANIES/ORGANIZATIONS (e.g., one at Google, another at Microsoft)
   - Different EDUCATIONAL BACKGROUNDS (e.g., one from IIT Delhi, another from NIT Warangal)
   - Different CAREER PATHS (e.g., one is a software engineer, another is a doctor)
   - Different TIME PERIODS (e.g., one graduated in 2015, another in 2020)
   - Different SPECIALIZATIONS (e.g., one in AI/ML, another in web development)
   - Different AGES/BIRTH YEARS (if mentioned)

3. GROUPING RULES:
   - Only group sources if you are HIGHLY CONFIDENT they refer to the same individual
   - If there's ANY doubt about whether sources refer to the same person, treat them as DIFFERENT persons
   - Look for EXACT matches in key details (full name, company, education, location)
   - Be especially careful with common names like "Satya", "Raj", "Amit" etc.

4. For each DISTINCT person identified, create a comprehensive profile and timeline

RESPONSE FORMAT (JSON only):
{
  "distinctPersonsFound": number,
  "persons": [
    {
      "name": "Full refined name with distinguishing details",
      "confidence": number (0-1),
      "sourceIndices": [1, 3, 5], // Which sources belong to this person (1-based indexing)
      "distinguishingFactors": ["Key factors that make this person unique"],
      "refinedProfile": {
        "name": "Clean full name",
        "profession": "Primary profession/occupation",
        "location": "Primary location/city",
        "company": "Current/main company or organization",
        "education": "Educational background if available",
        "bio": "Comprehensive 2-3 sentence biography highlighting unique aspects",
        "profileImage": "URL if found in sources"
      },
      "timeline": [
        {
          "date": "YYYY-MM-DD or YYYY-MM or YYYY",
          "title": "Event title",
          "description": "Brief description",
          "detailedDescription": "Comprehensive description with context and significance",
          "category": "birth|education|career|achievement|personal|milestone",
          "source": "platform name",
          "confidence": number (0-1),
          "relatedInfo": ["additional context", "related details"]
        }
      ]
    }
  ],
  "reasoning": "Detailed explanation of how you identified distinct persons, what distinguishing factors you found, and why you grouped or separated sources"
}

CRITICAL REQUIREMENTS:
- DEFAULT TO MULTIPLE PERSONS: If you find ANY distinguishing factors, treat as different persons
- REQUIRE STRONG EVIDENCE to group sources as the same person
- For common names (like "${dataCollection.query}"), be EXTRA CAREFUL about distinguishing between different individuals
- Include distinguishing factors in the person name when possible (e.g., "Satya Pujith (Software Engineer, Hyderabad)" vs "Satya Pujith (Student, Mumbai)")
- Create separate timeline entries for each distinct person
- Provide clear reasoning for your decisions
`;
    }
    /**
     * Process AI response into structured format
     */
    async processAIResponse(aiResponse, dataCollection) {
        try {
            console.log('Processing AI response:', typeof aiResponse, Object.keys(aiResponse || {}));
            // Check if AI provided structured response
            if (aiResponse.unifiedProfile && aiResponse.isSamePerson) {
                // AI determined it's the same person - create single consolidated person
                console.log('AI determined all sources refer to the same person');
                // Extract the best name from AI response or fallback to query
                const extractedName = aiResponse.unifiedProfile.name ||
                    dataCollection.collectedSources[0]?.personalInfo?.name ||
                    dataCollection.query;
                // Extract profession with better fallback
                const extractedProfession = aiResponse.unifiedProfile.occupation ||
                    this.extractProfessionFromSources(dataCollection.collectedSources) ||
                    'Professional';
                const consolidatedPerson = {
                    id: `ai_analyzed_${this.normalizeId(extractedName)}`,
                    name: extractedName,
                    confidence: aiResponse.confidence || 0.9,
                    sources: dataCollection.collectedSources,
                    refinedProfile: {
                        name: extractedName,
                        profession: extractedProfession,
                        location: aiResponse.unifiedProfile.placeOfBirth,
                        company: aiResponse.unifiedProfile.companies?.[0],
                        bio: `${extractedName} - ${extractedProfession}. Comprehensive profile from ${dataCollection.collectedSources.length} sources.`,
                        profileImage: dataCollection.collectedSources.find(s => s.personalInfo?.profileImage)?.personalInfo?.profileImage
                    },
                    comprehensiveTimeline: (aiResponse.unifiedProfile.timeline || []).map((event) => ({
                        date: event.date,
                        title: event.title,
                        description: event.description,
                        detailedDescription: event.detailedDescription || event.description,
                        category: event.category,
                        source: event.source,
                        confidence: event.confidence || 0.8,
                        relatedInfo: event.relatedInfo
                    }))
                };
                return {
                    query: dataCollection.query,
                    totalSourcesAnalyzed: dataCollection.collectedSources.length,
                    distinctPersonsFound: 1,
                    persons: [consolidatedPerson],
                    aiReasoning: aiResponse.reasoning || 'AI determined all sources refer to the same person'
                };
            }
            // PRIORITY: Check for new structured response format with multiple persons
            if (aiResponse.persons && Array.isArray(aiResponse.persons) && aiResponse.distinctPersonsFound) {
                console.log(`🎯 AI identified ${aiResponse.distinctPersonsFound} distinct persons`);
                const persons = [];
                for (const aiPerson of aiResponse.persons) {
                    // Get sources for this person using 1-based indexing
                    const personSources = (aiPerson.sourceIndices || [])
                        .map((index) => dataCollection.collectedSources[index - 1])
                        .filter((source) => source);
                    if (personSources.length === 0) {
                        console.warn(`⚠️ No sources found for person: ${aiPerson.name}`);
                        continue;
                    }
                    const analyzedPerson = {
                        id: `ai_analyzed_${this.normalizeId(aiPerson.name)}`,
                        name: aiPerson.name,
                        confidence: aiPerson.confidence || 0.8,
                        sources: personSources,
                        refinedProfile: {
                            name: aiPerson.refinedProfile?.name || aiPerson.name,
                            profession: aiPerson.refinedProfile?.profession || this.extractProfessionFromSources(personSources) || 'Professional',
                            location: aiPerson.refinedProfile?.location,
                            company: aiPerson.refinedProfile?.company,
                            bio: aiPerson.refinedProfile?.bio || `${aiPerson.name} - ${aiPerson.refinedProfile?.profession || 'Professional'}. Profile from ${personSources.length} sources.`,
                            profileImage: aiPerson.refinedProfile?.profileImage || personSources.find((s) => s.personalInfo?.profileImage)?.personalInfo?.profileImage
                        },
                        comprehensiveTimeline: (aiPerson.timeline || []).map((event) => ({
                            date: event.date,
                            title: event.title,
                            description: event.description,
                            detailedDescription: event.detailedDescription || event.description,
                            category: event.category,
                            source: event.source,
                            confidence: event.confidence || 0.8,
                            relatedInfo: event.relatedInfo
                        }))
                    };
                    persons.push(analyzedPerson);
                    console.log(`✅ Created person: ${aiPerson.name} with ${personSources.length} sources`);
                }
                if (persons.length > 0) {
                    return {
                        query: dataCollection.query,
                        totalSourcesAnalyzed: dataCollection.collectedSources.length,
                        distinctPersonsFound: persons.length,
                        persons,
                        aiReasoning: aiResponse.reasoning || `AI identified ${persons.length} distinct persons based on distinguishing factors`
                    };
                }
            }
            // If no structured response, use enhanced fallback analysis
            console.log('⚠️ No structured AI response, using enhanced fallback analysis');
            return this.createEnhancedFallbackAnalysis(dataCollection);
        }
        catch (error) {
            console.error('❌ Error processing AI response:', error);
            return this.createEnhancedFallbackAnalysis(dataCollection);
        }
    }
    /**
     * Create fallback analysis if AI fails (redirects to enhanced version)
     */
    createFallbackAnalysis(dataCollection) {
        return this.createEnhancedFallbackAnalysis(dataCollection);
    }
    // Helper methods
    /**
     * Extract person name from sources when title is not helpful
     */
    extractNameFromSources(sources, query) {
        for (const source of sources) {
            // Try to extract name from snippet
            const snippet = source.extractedText || source.snippet || '';
            // Look for the query name in the snippet
            const queryLower = query.toLowerCase();
            const snippetLower = snippet.toLowerCase();
            if (snippetLower.includes(queryLower)) {
                // Try to extract the exact name from the snippet
                const sentences = snippet.split(/[.!?]+/);
                for (const sentence of sentences) {
                    if (sentence.toLowerCase().includes(queryLower)) {
                        // Look for name patterns in this sentence
                        const namePatterns = [
                            // Pattern: "LASTNAME FIRSTNAME MIDDLENAME" (common in official documents)
                            new RegExp(`([A-Z]{2,}\\s+[A-Z]{2,}\\s+[A-Z]{2,})`, 'g'),
                            // Pattern: "Firstname Lastname" 
                            new RegExp(`([A-Z][a-z]+\\s+[A-Z][a-z]+(?:\\s+[A-Z][a-z]+)*)`, 'g')
                        ];
                        for (const pattern of namePatterns) {
                            const matches = sentence.match(pattern);
                            if (matches) {
                                for (const match of matches) {
                                    const matchLower = match.toLowerCase();
                                    const queryWords = queryLower.split(' ');
                                    // Strict matching: ALL query words must be present AND in similar order
                                    const matchContainsQuery = queryWords.every(word => matchLower.includes(word));
                                    // Additional check: ensure it's not a different person with similar name parts
                                    const isExactMatch = matchLower === queryLower ||
                                        this.calculateNameSimilarity(match, query) > 0.8;
                                    if (matchContainsQuery && isExactMatch) {
                                        // Convert to proper case if it's all caps
                                        if (match === match.toUpperCase()) {
                                            return match.split(' ')
                                                .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
                                                .join(' ');
                                        }
                                        return match.trim();
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        // Fallback to the original query
        return query;
    }
    /**
     * Extract profession from source data when AI doesn't provide it
     */
    extractProfessionFromSources(sources) {
        for (const source of sources) {
            // Look for profession indicators in extracted text
            const text = (source.extractedText || source.snippet || '').toLowerCase();
            const title = (source.title || '').toLowerCase();
            // Check title first for obvious profession indicators
            if (title.includes('judge') || title.includes('justice'))
                return 'Judge';
            if (title.includes('doctor') || title.includes('dr.'))
                return 'Doctor';
            if (title.includes('professor') || title.includes('prof.'))
                return 'Professor';
            if (title.includes('engineer'))
                return 'Engineer';
            if (title.includes('lawyer') || title.includes('advocate'))
                return 'Lawyer';
            if (title.includes('politician'))
                return 'Politician';
            if (title.includes('actor') || title.includes('actress'))
                return 'Actor';
            if (title.includes('singer'))
                return 'Singer';
            if (title.includes('writer') || title.includes('author'))
                return 'Writer';
            if (title.includes('ceo'))
                return 'CEO';
            if (title.includes('director'))
                return 'Director';
            if (title.includes('manager'))
                return 'Manager';
            if (title.includes('founder'))
                return 'Founder';
            if (title.includes('student'))
                return 'Student';
            if (title.includes('researcher'))
                return 'Researcher';
            // Check for government/official positions
            if (title.includes('bar council') || title.includes('high court'))
                return 'Legal Professional';
            if (title.includes('government') || title.includes('official'))
                return 'Government Official';
            if (title.includes('police') || title.includes('officer'))
                return 'Police Officer';
            // Look for profession patterns in text
            const professionPatterns = [
                /is (?:a|an) ([^.]+?)(?:\.|,|who|and)/,
                /works as (?:a|an) ([^.]+?)(?:\.|,|at)/,
                /(?:ceo|president|director|manager|founder) of ([^.]+?)(?:\.|,)/,
                /profession[al]*[:\s]+([^.]+?)(?:\.|,)/,
                /occupation[:\s]+([^.]+?)(?:\.|,)/
            ];
            for (const pattern of professionPatterns) {
                const match = text.match(pattern);
                if (match && match[1]) {
                    const profession = match[1].trim();
                    // Clean up and capitalize
                    return profession.split(' ')
                        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                        .join(' ');
                }
            }
            // Check URL for platform-specific professions
            const url = (source.url || '').toLowerCase();
            if (url.includes('linkedin'))
                return 'Professional';
            if (url.includes('github'))
                return 'Developer';
            if (url.includes('twitter') || url.includes('instagram'))
                return 'Social Media Profile';
            if (url.includes('facebook'))
                return 'Facebook Profile';
            if (url.includes('youtube'))
                return 'Content Creator';
        }
        return null;
    }
    /**
     * Calculate similarity between two names to avoid false matches
     */
    calculateNameSimilarity(name1, name2) {
        const n1 = name1.toLowerCase().trim();
        const n2 = name2.toLowerCase().trim();
        if (n1 === n2)
            return 1.0;
        const words1 = n1.split(/\s+/);
        const words2 = n2.split(/\s+/);
        // If different number of words, lower similarity
        if (Math.abs(words1.length - words2.length) > 1)
            return 0.3;
        // Count exact word matches
        let exactMatches = 0;
        for (const word1 of words1) {
            if (words2.includes(word1)) {
                exactMatches++;
            }
        }
        // Calculate similarity based on exact word matches
        const maxWords = Math.max(words1.length, words2.length);
        return exactMatches / maxWords;
    }
    normalizeId(name) {
        return name.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, '_');
    }
    extractPersonKey(title, query) {
        // If title is generic or unhelpful, use the query name directly
        if (!title || title.toLowerCase() === 'untitled' || title.trim() === '') {
            return query;
        }
        // Try to extract person name from title
        const words = title.split(/\s+/);
        const queryWords = query.toLowerCase().split(/\s+/);
        // Find words that match the query
        const matchingWords = words.filter(word => queryWords.some(qw => word.toLowerCase().includes(qw.toLowerCase())));
        // If we found matching words, use them; otherwise use the original query
        return matchingWords.length > 0 ? matchingWords.join(' ') : query;
    }
    createBasicTimeline(sources) {
        const timeline = [];
        for (const source of sources) {
            if (source.events) {
                source.events.forEach(event => {
                    const dates = source.dates || [];
                    const eventDate = dates.length > 0 ? dates[0] : new Date().getFullYear().toString();
                    timeline.push({
                        date: eventDate,
                        title: event.substring(0, 50) + (event.length > 50 ? '...' : ''),
                        description: event,
                        detailedDescription: event,
                        category: 'milestone',
                        source: source.platform,
                        confidence: 0.6
                    });
                });
            }
        }
        return timeline.slice(0, 10); // Limit timeline events
    }
    /**
     * Create enhanced fallback analysis that's better at detecting multiple persons
     */
    createEnhancedFallbackAnalysis(dataCollection) {
        console.log('🔄 Creating enhanced fallback analysis...');
        // Enhanced grouping that looks for distinguishing factors
        const personGroups = new Map();
        for (const source of dataCollection.collectedSources) {
            // Create a more detailed key that includes distinguishing factors
            const key = this.createDetailedPersonKey(source, dataCollection.query);
            if (!personGroups.has(key)) {
                personGroups.set(key, []);
            }
            personGroups.get(key).push(source);
        }
        const persons = Array.from(personGroups.entries()).map(([key, sources]) => {
            // Try to extract better name and profession from sources
            const extractedName = this.extractNameFromSources(sources, dataCollection.query);
            const extractedProfession = this.extractProfessionFromSources(sources) || 'Professional';
            const extractedLocation = this.extractLocationFromSources(sources);
            const extractedCompany = this.extractCompanyFromSources(sources);
            // Create a more descriptive name if we have distinguishing info
            let displayName = extractedName;
            const distinguishingInfo = [];
            if (extractedProfession && extractedProfession !== 'Professional') {
                distinguishingInfo.push(extractedProfession);
            }
            if (extractedLocation) {
                distinguishingInfo.push(extractedLocation);
            }
            if (extractedCompany) {
                distinguishingInfo.push(extractedCompany);
            }
            if (distinguishingInfo.length > 0) {
                displayName = `${extractedName} (${distinguishingInfo.join(', ')})`;
            }
            return {
                id: `enhanced_fallback_${this.normalizeId(displayName)}`,
                name: displayName,
                confidence: 0.7,
                sources,
                refinedProfile: {
                    name: extractedName,
                    profession: extractedProfession,
                    location: extractedLocation,
                    company: extractedCompany,
                    bio: `${extractedName} - ${extractedProfession}${extractedLocation ? ` based in ${extractedLocation}` : ''}. Profile found across ${sources.length} sources.`,
                    profileImage: sources.find(s => s.personalInfo?.profileImage)?.personalInfo?.profileImage
                },
                comprehensiveTimeline: this.createBasicTimeline(sources)
            };
        });
        return {
            query: dataCollection.query,
            totalSourcesAnalyzed: dataCollection.collectedSources.length,
            distinctPersonsFound: persons.length,
            persons,
            aiReasoning: `Enhanced fallback analysis identified ${persons.length} distinct persons based on distinguishing factors in source data`
        };
    }
    /**
     * Create a detailed person key that includes distinguishing factors
     */
    createDetailedPersonKey(source, query) {
        const text = (source.extractedText || source.snippet || '').toLowerCase();
        const title = (source.title || '').toLowerCase();
        // Extract key distinguishing factors
        const factors = [];
        // Add base name
        factors.push(query.toLowerCase());
        // Look for company/organization mentions
        const companyPatterns = [
            /(?:at|with|from|works for|employed by|company|organization)\s+([A-Z][a-zA-Z\s&]+?)(?:\s|,|\.|$)/g,
            /([A-Z][a-zA-Z\s&]+?)\s+(?:company|corp|inc|ltd|llc|technologies|tech|solutions)/gi
        ];
        for (const pattern of companyPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                if (match[1] && match[1].length > 2 && match[1].length < 30) {
                    factors.push(`company:${match[1].trim().toLowerCase()}`);
                    break; // Only take first company match
                }
            }
        }
        // Look for location mentions
        const locationPatterns = [
            /(?:from|in|at|based in|located in|lives in)\s+([A-Z][a-zA-Z\s]+?)(?:\s|,|\.|$)/g,
            /([A-Z][a-zA-Z\s]+?)\s+(?:city|state|country|university|college|institute)/gi
        ];
        for (const pattern of locationPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                if (match[1] && match[1].length > 2 && match[1].length < 20) {
                    factors.push(`location:${match[1].trim().toLowerCase()}`);
                    break; // Only take first location match
                }
            }
        }
        // Look for education mentions
        const educationPatterns = [
            /(IIT|NIT|MIT|Stanford|Harvard|Cambridge|Oxford|University of [A-Z][a-zA-Z\s]+)/gi,
            /([A-Z][a-zA-Z\s]+?)\s+(?:University|College|Institute|School)/gi
        ];
        for (const pattern of educationPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                if (match[0] && match[0].length > 3 && match[0].length < 30) {
                    factors.push(`education:${match[0].trim().toLowerCase()}`);
                    break; // Only take first education match
                }
            }
        }
        // Look for profession/role mentions
        const professionPatterns = [
            /(?:software engineer|data scientist|product manager|ceo|cto|founder|developer|designer|analyst|consultant|researcher|student)/gi
        ];
        for (const pattern of professionPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                factors.push(`profession:${match[0].toLowerCase()}`);
                break; // Only take first profession match
            }
        }
        // Create unique key from factors
        return factors.slice(0, 4).join('|'); // Limit to 4 factors to avoid over-segmentation
    }
    /**
     * Extract location from sources
     */
    extractLocationFromSources(sources) {
        for (const source of sources) {
            const text = (source.extractedText || source.snippet || '').toLowerCase();
            const locationPatterns = [
                /(?:from|in|at|based in|located in|lives in)\s+([A-Z][a-zA-Z\s]+?)(?:\s|,|\.|$)/g,
                /([A-Z][a-zA-Z\s]+?)\s+(?:city|state|country)/gi
            ];
            for (const pattern of locationPatterns) {
                const matches = text.matchAll(pattern);
                for (const match of matches) {
                    if (match[1] && match[1].length > 2 && match[1].length < 20) {
                        return match[1].trim();
                    }
                }
            }
        }
        return undefined;
    }
    /**
     * Extract company from sources
     */
    extractCompanyFromSources(sources) {
        for (const source of sources) {
            const text = (source.extractedText || source.snippet || '').toLowerCase();
            const companyPatterns = [
                /(?:at|with|from|works for|employed by|company|organization)\s+([A-Z][a-zA-Z\s&]+?)(?:\s|,|\.|$)/g,
                /([A-Z][a-zA-Z\s&]+?)\s+(?:company|corp|inc|ltd|llc|technologies|tech|solutions)/gi
            ];
            for (const pattern of companyPatterns) {
                const matches = text.matchAll(pattern);
                for (const match of matches) {
                    if (match[1] && match[1].length > 2 && match[1].length < 30) {
                        return match[1].trim();
                    }
                }
            }
        }
        return undefined;
    }
    /**
     * Build specialized prompt for comprehensive timeline generation
     */
    buildTimelineGenerationPrompt(dataCollection, personData) {
        const sourcesData = dataCollection.collectedSources.map((source, index) => `
SOURCE ${index + 1}:
Platform: ${source.platform}
URL: ${source.url}
Title: ${source.title}
Snippet: ${source.snippet}
Full Content: ${source.extractedText?.substring(0, 2000) || 'Not available'}...
Extracted Dates: ${source.dates?.join(', ') || 'None'}
Extracted Events: ${source.events?.join(' | ') || 'None'}
Personal Info: ${JSON.stringify(source.personalInfo || {}).substring(0, 300)}
`).join('\n---\n');
        return `
You are an expert biographical researcher tasked with creating the most comprehensive timeline possible for a specific person.

PERSON: ${personData.name}
KNOWN INFO: ${personData.refinedProfile.profession} at ${personData.refinedProfile.company || 'Unknown'}, based in ${personData.refinedProfile.location || 'Unknown'}

TASK: Create an extremely detailed timeline with 15-30 events from ALL available sources.

SOURCES TO ANALYZE:
${sourcesData}

COMPREHENSIVE TIMELINE REQUIREMENTS:
1. Extract EVERY possible life event, no matter how small
2. Include ALL of these categories:
   - Birth and early life
   - Education (schools, degrees, courses, certifications)
   - Career progression (jobs, internships, promotions, role changes)
   - Projects and work (specific projects, apps, websites, research)
   - Achievements and awards (competitions, recognitions, honors)
   - Publications and content (articles, papers, blogs, videos)
   - Speaking and community (conferences, meetups, volunteering)
   - Skills and certifications (programming languages, tools, courses)
   - Personal milestones (relocations, major life changes)
   - Business ventures (startups, investments, partnerships)

3. DETAILED DESCRIPTIONS: Each event should have:
   - Specific title describing what happened
   - Brief 1-2 sentence description
   - Detailed 3-4 sentence description with context and significance
   - Proper date (use specific dates when available, estimate years when not)
   - Appropriate category
   - Source platform
   - High confidence score for verified information

4. EXTRACT FROM WIKIPEDIA: If Wikipedia data is present, extract MANY events from it:
   - Birth details and early life
   - Each educational institution and degree
   - Every job and career move
   - All achievements, awards, and recognitions
   - Publications, research, and notable work
   - Personal life milestones
   - Any controversies or significant events

5. NO DUPLICATES: Combine similar events but keep all unique information

RESPONSE FORMAT (JSON only):
{
  "enhancedTimeline": [
    {
      "date": "YYYY-MM-DD or YYYY-MM or YYYY",
      "title": "Specific, descriptive event title",
      "description": "Brief 1-2 sentence summary",
      "detailedDescription": "Comprehensive 3-4 sentence description with context, significance, impact, and any relevant details",
      "category": "birth|education|career|achievement|personal|milestone|project|publication|award|certification|speaking|community",
      "source": "platform name",
      "confidence": number (0.8-1.0),
      "relatedInfo": ["additional context", "people involved", "organizations", "technologies used"]
    }
  ],
  "totalEvents": number,
  "reasoning": "Brief explanation of timeline creation process and sources used"
}

CRITICAL: Aim for 15-30 detailed, unique events. Be thorough and extract everything possible!
`;
    }
    /**
     * Extract enhanced timeline from AI response
     */
    extractEnhancedTimeline(aiResponse, personData) {
        try {
            // Try to extract enhanced timeline from new format
            if (aiResponse.enhancedTimeline && Array.isArray(aiResponse.enhancedTimeline)) {
                console.log(`✅ Extracted ${aiResponse.enhancedTimeline.length} enhanced timeline events`);
                return aiResponse.enhancedTimeline.sort((a, b) => {
                    const dateA = new Date(a.date || '1900-01-01');
                    const dateB = new Date(b.date || '1900-01-01');
                    return dateA.getTime() - dateB.getTime();
                });
            }
            // Fallback: try to extract from persons array
            if (aiResponse.persons && Array.isArray(aiResponse.persons) && aiResponse.persons.length > 0) {
                const firstPerson = aiResponse.persons[0];
                if (firstPerson.timeline && Array.isArray(firstPerson.timeline)) {
                    console.log(`✅ Extracted ${firstPerson.timeline.length} timeline events from persons array`);
                    return firstPerson.timeline;
                }
            }
            // Fallback: try old format
            if (aiResponse.unifiedProfile && aiResponse.unifiedProfile.timeline) {
                console.log(`✅ Extracted ${aiResponse.unifiedProfile.timeline.length} timeline events from unified profile`);
                return aiResponse.unifiedProfile.timeline;
            }
            console.warn('⚠️ No timeline found in AI response, using existing timeline');
            return personData.comprehensiveTimeline || [];
        }
        catch (error) {
            console.error('❌ Error extracting enhanced timeline:', error);
            return personData.comprehensiveTimeline || [];
        }
    }
}
exports.AIPersonAnalyzer = AIPersonAnalyzer;
