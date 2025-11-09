export interface PersonAnalysisRequest {
  searchQuery: string;
  searchResults: Array<{
    title: string;
    snippet: string;
    url: string;
    source: string;
  }>;
  detailedSources?: Array<{
    title: string;
    snippet: string;
    url: string;
    source: string;
    fullContent?: string;
    extractedDates?: string[];
    extractedEvents?: string[];
  }>;
  comprehensiveSourceData?: Array<{
    url: string;
    title: string;
    snippet: string;
    platform: string;
    fullContent?: string;
    extractedText?: string;
    dates?: string[];
    events?: string[];
    personalInfo?: any;
    error?: string;
  }>;
  wikipediaData?: {
    extract: string;
    fullText?: string;
    timeline?: Array<{
      date: string;
      event_text: string;
      categories: string[];
    }>;
  };
  timelineGenerationMode?: boolean;
  customPrompt?: string;
}

export interface PersonAnalysisResponse {
  isSamePerson: boolean;
  confidence: number;
  unifiedProfile: {
    name: string;
    dateOfBirth?: string;
    placeOfBirth?: string;
    occupation: string;
    currentPosition?: string;
    companies: string[];
    education: Array<{
      institution: string;
      degree?: string;
      year?: string;
    }>;
    achievements: Array<{
      title: string;
      date?: string;
      description: string;
    }>;
    timeline: Array<{
      date: string;
      title: string;
      description: string;
      detailedDescription: string;
      category: 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone';
      source: string;
      confidence: number;
      relatedCompanies?: string[];
      relatedPeople?: string[];
      impact?: string;
    }>;
  };
  reasoning: string;
}

export class GeminiAIService {
  private apiKey: string;
  private baseUrl: string = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    this.apiKey = apiKey;
  }

  /**
   * Clean and sanitize JSON text for parsing
   */
  private cleanJsonText(text: string): string {
    return text
      .replace(/^[^{]*/, '')
      .replace(/[^}]*$/, '')
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .replace(/^\s*```\s*/, '')
      .replace(/\s*```\s*$/, '')
      .replace(/[\x00-\x1F\x7F-\x9F]/g, '') // Remove control characters
      .replace(/\n/g, '\\n') // Escape actual newlines
      .replace(/\r/g, '\\r') // Escape carriage returns
      .replace(/\t/g, '\\t') // Escape tabs
      .trim();
  }

  async analyzePersonData(request: PersonAnalysisRequest): Promise<PersonAnalysisResponse> {
    try {
      console.log(`Analyzing person data for: ${request.searchQuery}`);
      
      // Determine which prompt to use based on request type
      let prompt: string;
      if (request.timelineGenerationMode) {
        prompt = request.customPrompt || this.buildAnalysisPrompt(request);
      } else if (request.comprehensiveSourceData && request.comprehensiveSourceData.length > 0) {
        prompt = this.buildComprehensiveAnalysisPrompt(request);
      } else {
        prompt = this.buildAnalysisPrompt(request);
      }
      
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': this.apiKey
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: prompt
            }]
          }]
        })
      });

      if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!text) {
        throw new Error('No text response from Gemini API');
      }
      
      console.log('Gemini AI response received, parsing...');
      
      // Try different parsing methods based on request type
      let analysisResult;
      try {
        // First try enhanced timeline format
        analysisResult = this.parseEnhancedTimelineResponse(text);
        console.log(`Enhanced timeline analysis complete. Found ${analysisResult.enhancedTimeline?.length || 0} timeline events`);
      } catch (timelineError) {
        try {
          // Then try new format for multiple persons
          analysisResult = this.parseNewFormatResponse(text);
          console.log(`New format analysis complete. Found ${analysisResult.distinctPersonsFound} distinct persons`);
        } catch (newFormatError) {
          // Finally fall back to old format
          console.log('New format parsing failed, trying old format...');
          analysisResult = this.parseGeminiResponse(text);
          console.log(`Old format analysis complete. Same person: ${analysisResult.isSamePerson}, Timeline events: ${analysisResult.unifiedProfile.timeline.length}`);
        }
      }
      
      return analysisResult;
      
    } catch (error) {
      console.error('Gemini AI analysis error:', error);
      
      // Fallback response
      return {
        isSamePerson: true,
        confidence: 0.5,
        unifiedProfile: {
          name: request.searchQuery,
          occupation: 'Unknown',
          companies: [],
          education: [],
          achievements: [],
          timeline: []
        },
        reasoning: 'AI analysis failed, using fallback data'
      };
    }
  }

  private buildAnalysisPrompt(request: PersonAnalysisRequest): string {
    const searchResultsText = request.searchResults
      .map((result, index) => `
Result ${index + 1}:
Title: ${result.title}
Source: ${result.source}
URL: ${result.url}
Snippet: ${result.snippet}
`)
      .join('\n');

    const wikipediaText = request.wikipediaData ? `
Wikipedia Data:
Extract: ${request.wikipediaData.extract}
Timeline Events: ${request.wikipediaData.timeline?.map(t => `${t.date}: ${t.event_text}`).join('\n') || 'None'}
` : 'No Wikipedia data available.';

    return `
You are an expert at analyzing search results to determine if they all refer to the same person and creating comprehensive biographical timelines.

TASK: Analyze the following search results for "${request.searchQuery}" and determine:
1. Do ALL these results refer to the SAME person?
2. If yes, create a unified, comprehensive timeline of their life

SEARCH RESULTS:
${searchResultsText}

${wikipediaText}

DETAILED SOURCE ANALYSIS:
${this.buildDetailedSourcesText(request)}

COMPREHENSIVE SOURCE DATA:
${this.buildComprehensiveSourcesText(request)}

TIMELINE GENERATION REQUIREMENTS:
- Create COMPREHENSIVE timeline with UNIQUE events - NO DUPLICATES of the same achievement/event
- Extract EVERY DISTINCT life event, achievement, milestone, and activity from ALL sources
- If the same event (hackathon win, job start, graduation) is mentioned in multiple sources, create ONLY ONE timeline event
- Extract dates carefully - use the MOST ACCURATE date when sources conflict
- Verify years make chronological sense (no future dates, reasonable age progression)

WHAT TO EXTRACT (aim for 8-15 DISTINCT events):
- Education: Each degree, institution, course, certification, academic achievement
- Career: Each job, internship, company, role change, promotion (if clearly different dates)
- Projects: Each distinct project, hackathon, competition, app, website, research
- Achievements: Each award, recognition, certification, publication, patent
- Skills/Certifications: Programming languages learned, certifications earned, courses completed
- Social/Community: Leadership roles, volunteer work, community involvement, speaking engagements
- Personal Milestones: Birth, relocations, major life changes, family events
- Business/Entrepreneurship: Startups founded, investments, business ventures, partnerships
- Publications/Content: Articles written, blogs started, videos created, research published
- Technical Contributions: Open source contributions, GitHub projects, technical talks

DEDUPLICATION RULES:
- Same hackathon/competition mentioned multiple times = ONE event
- Same job/company mentioned multiple times = ONE event  
- Same project mentioned multiple times = ONE event
- BUT different projects, jobs, achievements = SEPARATE events

QUALITY GUIDELINES:
- Use the MOST RELIABLE date source (official records > news articles > social media)
- Include rich context and significance for each UNIQUE event
- Extract specific details: technologies used, impact achieved, recognition received

INSTRUCTIONS:
1. CAREFULLY analyze each result to determine if they refer to the SAME person or DIFFERENT people
2. Look for DISTINGUISHING details that indicate different individuals:
   - Different full names (e.g., "Botuku Satya Pujith" vs "Maddu Satya Pujith" vs "Satya Pujith P")
   - Different locations, companies, educational backgrounds
   - Different career paths, skills, or specializations
   - Different social media profiles or contact information
3. If results refer to DIFFERENT people, set isSamePerson to FALSE
4. If results refer to the SAME person, CREATE COMPREHENSIVE UNIQUE TIMELINE EVENTS:
   - EXTRACT EVERY DISTINCT event, achievement, project, job, education, skill from ALL sources
   - MERGE information from multiple sources about the SAME event into ONE timeline entry
   - If "RAISE YOGA HACK" is mentioned in 3 sources, create ONLY ONE event for it
   - If "Team Entrepreneurial" is mentioned multiple times, create ONLY ONE event
   - BUT if person participated in MULTIPLE different hackathons, create SEPARATE events for each
   - Use the MOST ACCURATE date when sources conflict (prefer official sources over social media)
   - VALIDATE dates for chronological consistency:
     * No birth years in the future
     * No education starting before reasonable age (typically 16+ for college)
     * No career events before education completion
     * Check that social media account creation dates aren't used as enrollment dates
   - Rich descriptions combining information from ALL sources mentioning the same event
   
   EXTRACT THESE AS SEPARATE EVENTS (if they exist):
   - Each different educational institution/degree
   - Each different job/internship/company
   - Each different project/hackathon/competition
   - Each different achievement/award/recognition
   - Each different skill/certification learned
   - Each different leadership role or community involvement
   - Each different publication or content creation
   - Each different business venture or startup involvement
   - Personal milestones: birth, major relocations, family events
   
5. BALANCE quantity and quality - aim for 8-15 DISTINCT, well-verified events covering different aspects of life
6. Be CONSERVATIVE about person matching - when in doubt, assume they are different people
7. Assign confidence scores based on source reliability and consistency
8. Make each timeline event detailed, engaging, and informative
9. CRITICAL DATE VALIDATION EXAMPLES:
   - If sources mention "joined Parul University" but show 2016 date, check if this is social media account creation vs actual enrollment
   - If hackathon win appears in 2024 and 2025, determine the ACTUAL event date (likely one year, not both)
   - If birth year is 2025 (future), estimate reasonable birth year based on education timeline
   - If education starts at age 5, correct to reasonable college age (18+)
10. DEDUPLICATION vs SEPARATE EVENTS EXAMPLES:
    
    MERGE THESE (same event, multiple sources):
    - "Winning team at RAISE YOGA HACK" + "Part of winning team at RAISE YOGA HACK" = ONE event
    - "Featured in Team Entrepreneurial" + "Mentioned in Team Entrepreneurial" = ONE event
    - "Started at Parul University" + "Enrolled at Parul University" = ONE event
    - Multiple social media posts about same achievement = ONE timeline event
    
    KEEP THESE SEPARATE (different events):
    - "RAISE YOGA HACK winner" + "HackVision participant" = TWO events (different competitions)
    - "Cartify app project" + "E-commerce website project" = TWO events (different projects)
    - "Python certification" + "JavaScript course completion" = TWO events (different skills)
    - "Internship at Company A" + "Job at Company B" = TWO events (different positions)
    - "B.Tech in Computer Science" + "Certification in AI/ML" = TWO events (different education)
    - "Leadership role in college club" + "Volunteer work at NGO" = TWO events (different activities)

RESPONSE FORMAT (JSON only, no other text):
{
  "isSamePerson": boolean,
  "confidence": number (0-1),
  "unifiedProfile": {
    "name": "Full name of the person",
    "dateOfBirth": "YYYY-MM-DD or null",
    "placeOfBirth": "Location or null",
    "occupation": "Primary occupation/profession",
    "currentPosition": "Current job title/role or null",
    "companies": ["Company1", "Company2"],
    "education": [
      {
        "institution": "University/School name",
        "degree": "Degree type or null",
        "year": "YYYY or null"
      }
    ],
    "achievements": [
      {
        "title": "Achievement title",
        "date": "YYYY-MM-DD or YYYY or null",
        "description": "Brief description"
      }
    ],
    "timeline": [
      {
        "date": "YYYY-MM-DD or YYYY-MM or YYYY",
        "title": "Concise event title",
        "description": "Brief description (1-2 sentences)",
        "detailedDescription": "Comprehensive description with context, impact, and significance (3-5 sentences)",
        "category": "birth|education|career|achievement|personal|milestone",
        "source": "wikipedia|google|linkedin|etc",
        "confidence": number (0-1),
        "relatedCompanies": ["Company1", "Company2"] (optional),
        "relatedPeople": ["Person1", "Person2"] (optional),
        "impact": "Brief description of the impact or significance" (optional)
      }
    ]
  },
  "reasoning": "Brief explanation of your analysis and decision"
}

IMPORTANT:
- Only return valid JSON
- Sort timeline chronologically (earliest first)
- Use specific dates when available, fall back to years
- Assign higher confidence to more reliable sources (Wikipedia > Official sites > News > Social media)
- If results refer to different people, set isSamePerson to false
`;
  }

  private buildComprehensiveSourcesText(request: PersonAnalysisRequest): string {
    if (!request.comprehensiveSourceData || request.comprehensiveSourceData.length === 0) {
      return 'No comprehensive source data available.';
    }

    return request.comprehensiveSourceData
      .map((source, index) => `
=== COMPREHENSIVE SOURCE ${index + 1} ===
Platform: ${source.platform}
URL: ${source.url}
Title: ${source.title}
Snippet: ${source.snippet}

FULL CONTENT EXTRACT:
${source.extractedText?.substring(0, 1200) || 'Content not available'}${source.extractedText && source.extractedText.length > 1200 ? '...' : ''}

EXTRACTED TIMELINE DATA:
Dates Found: ${source.dates?.join(', ') || 'None'}
Events Found: ${source.events?.join(' | ') || 'None'}

BIOGRAPHICAL INFORMATION:
${this.formatPersonalInfo(source.personalInfo)}

COLLECTION STATUS: ${source.error ? `Error: ${source.error}` : 'Successfully collected'}
`)
      .join('\n' + '='.repeat(50) + '\n');
  }

  private formatPersonalInfo(personalInfo: any): string {
    if (!personalInfo) return 'No personal information extracted';
    
    let formatted = '';
    
    if (personalInfo.education && personalInfo.education.length > 0) {
      formatted += `Education: ${personalInfo.education.join(' | ')}\n`;
    }
    
    if (personalInfo.work && personalInfo.work.length > 0) {
      formatted += `Work Experience: ${personalInfo.work.join(' | ')}\n`;
    }
    
    if (personalInfo.achievements && personalInfo.achievements.length > 0) {
      formatted += `Achievements: ${personalInfo.achievements.join(' | ')}\n`;
    }
    
    if (personalInfo.projects && personalInfo.projects.length > 0) {
      formatted += `Projects: ${personalInfo.projects.join(' | ')}\n`;
    }
    
    if (personalInfo.skills && personalInfo.skills.length > 0) {
      formatted += `Skills: ${personalInfo.skills.join(' | ')}\n`;
    }
    
    if (personalInfo.social && personalInfo.social.length > 0) {
      formatted += `Social/Community: ${personalInfo.social.join(' | ')}\n`;
    }
    
    if (personalInfo.personal && personalInfo.personal.length > 0) {
      formatted += `Personal Details: ${personalInfo.personal.join(' | ')}\n`;
    }
    
    return formatted || 'No structured personal information extracted';
  }

  private buildDetailedSourcesText(request: PersonAnalysisRequest): string {
    if (!request.detailedSources || request.detailedSources.length === 0) {
      return 'No detailed sources available.';
    }

    return request.detailedSources
      .map((source, index) => `
Detailed Source ${index + 1}:
Platform: ${source.source}
Title: ${source.title}
URL: ${source.url}
Content: ${source.snippet}
Extracted Dates: ${source.extractedDates?.join(', ') || 'None'}
Extracted Events: ${source.extractedEvents?.slice(0, 3).join(' | ') || 'None'}
${source.fullContent ? `Full Content Preview: ${source.fullContent.substring(0, 500)}...` : ''}
`)
      .join('\n');
  }

  private parseGeminiResponse(text: string): PersonAnalysisResponse {
    try {
      // Clean up the response text (remove any markdown formatting)
      const cleanText = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .replace(/^\s*```\s*/, '')
        .replace(/\s*```\s*$/, '')
        .trim();

      // Remove control characters before parsing
      const sanitizedText = cleanText.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
      const parsed = JSON.parse(sanitizedText);
      
      // Validate the response structure
      if (!parsed.hasOwnProperty('isSamePerson') || !parsed.hasOwnProperty('unifiedProfile')) {
        throw new Error('Invalid response structure from Gemini AI');
      }

      // Ensure timeline is sorted chronologically
      if (parsed.unifiedProfile.timeline) {
        parsed.unifiedProfile.timeline.sort((a: any, b: any) => {
          const dateA = new Date(a.date || '1900-01-01');
          const dateB = new Date(b.date || '1900-01-01');
          return dateA.getTime() - dateB.getTime();
        });
      }

      return parsed as PersonAnalysisResponse;
      
    } catch (error) {
      console.error('Failed to parse Gemini response:', error);
      console.error('Raw response:', text);
      
      throw new Error(`Failed to parse AI response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': this.apiKey
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: 'Hello, respond with just "OK"'
            }]
          }]
        })
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      return text?.trim().toLowerCase().includes('ok') || false;
    } catch (error) {
      console.error('Gemini AI connection test failed:', error);
      return false;
    }
  }

  /**
   * Build comprehensive analysis prompt for multiple person detection
   */
  private buildComprehensiveAnalysisPrompt(request: PersonAnalysisRequest): string {
    const sourcesData = (request.comprehensiveSourceData || []).map((source, index) => `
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

CRITICAL TASK: Analyze ALL the following sources for "${request.searchQuery}" and determine if they represent ONE person or MULTIPLE different persons.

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

4. For each DISTINCT person identified, create a comprehensive profile and DETAILED timeline with MANY events

TIMELINE GENERATION REQUIREMENTS:
- Extract EVERY possible life event, achievement, milestone from ALL sources
- Create 10-25 timeline events per person (when data is available)
- Include: education, career moves, projects, achievements, publications, awards, certifications, speaking engagements, community involvement
- Use specific dates when available, estimate years when not specified
- Make each event detailed and informative
- Remove duplicates but keep all unique events
- Sort chronologically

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
          "title": "Specific event title",
          "description": "Brief 1-2 sentence description",
          "detailedDescription": "Comprehensive 3-4 sentence description with context, significance, and impact",
          "category": "birth|education|career|achievement|personal|milestone|project|publication|award|certification|speaking|community",
          "source": "platform name",
          "confidence": number (0-1),
          "relatedInfo": ["additional context", "related details", "people involved", "organizations"]
        }
      ]
    }
  ],
  "reasoning": "Detailed explanation of how you identified distinct persons, what distinguishing factors you found, and why you grouped or separated sources"
}

CRITICAL REQUIREMENTS:
- DEFAULT TO MULTIPLE PERSONS: If you find ANY distinguishing factors, treat as different persons
- REQUIRE STRONG EVIDENCE to group sources as the same person
- For common names (like "${request.searchQuery}"), be EXTRA CAREFUL about distinguishing between different individuals
- Include distinguishing factors in the person name when possible (e.g., "Satya Pujith (Software Engineer, Hyderabad)" vs "Satya Pujith (Student, Mumbai)")
- Create separate timeline entries for each distinct person
- Provide clear reasoning for your decisions
`;
  }

  /**
   * Parse enhanced timeline response format
   */
  private parseEnhancedTimelineResponse(text: string): any {
    try {
      // Clean up the response text (remove any markdown formatting)
      const cleanText = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .replace(/^\s*```\s*/, '')
        .replace(/\s*```\s*$/, '')
        .trim();

      // Remove control characters before parsing
      const sanitizedText = cleanText.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
      const parsed = JSON.parse(sanitizedText);
      
      // Validate the enhanced timeline response structure
      if (!parsed.hasOwnProperty('enhancedTimeline') || !Array.isArray(parsed.enhancedTimeline)) {
        throw new Error('Invalid enhanced timeline response structure from Gemini AI');
      }

      // Ensure timeline is sorted chronologically
      if (parsed.enhancedTimeline && Array.isArray(parsed.enhancedTimeline)) {
        parsed.enhancedTimeline.sort((a: any, b: any) => {
          const dateA = new Date(a.date || '1900-01-01');
          const dateB = new Date(b.date || '1900-01-01');
          return dateA.getTime() - dateB.getTime();
        });
      }

      return parsed;
      
    } catch (error) {
      console.error('Failed to parse enhanced timeline Gemini response:', error);
      console.error('Raw response:', text);
      
      throw new Error(`Failed to parse enhanced timeline AI response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Parse new format response for multiple person detection
   */
  private parseNewFormatResponse(text: string): any {
    try {
      // Clean up the response text (remove any markdown formatting)
      const cleanText = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .replace(/^\s*```\s*/, '')
        .replace(/\s*```\s*$/, '')
        .trim();

      // Remove control characters before parsing
      const sanitizedText = cleanText.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
      const parsed = JSON.parse(sanitizedText);
      
      // Validate the new response structure
      if (!parsed.hasOwnProperty('distinctPersonsFound') || !parsed.hasOwnProperty('persons')) {
        throw new Error('Invalid new format response structure from Gemini AI');
      }

      // Ensure timeline is sorted chronologically for each person
      if (parsed.persons && Array.isArray(parsed.persons)) {
        parsed.persons.forEach((person: any) => {
          if (person.timeline && Array.isArray(person.timeline)) {
            person.timeline.sort((a: any, b: any) => {
              const dateA = new Date(a.date || '1900-01-01');
              const dateB = new Date(b.date || '1900-01-01');
              return dateA.getTime() - dateB.getTime();
            });
          }
        });
      }

      return parsed;
      
    } catch (error) {
      console.error('Failed to parse new format Gemini response:', error);
      console.error('Raw response:', text);
      
      throw new Error(`Failed to parse new format AI response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}