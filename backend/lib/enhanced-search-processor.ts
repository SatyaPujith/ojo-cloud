import { GeminiAIService } from './gemini-ai-service';
import { ProfileScraper } from './profile-scraper';
import { PersonSearchResult } from './person-search-types';

export interface EnhancedPersonProfile {
  id: string;
  name: string;
  profession: string;
  confidence: number;
  sources: Array<{
    platform: string;
    url: string;
    title: string;
    snippet: string;
  }>;
  previewData: {
    profileImage?: string;
    location?: string;
    company?: string;
    title?: string;
    bio?: string;
    platforms: string[];
    snippet: string;
  };
  scrapedData?: any;
  isProcessed: boolean;
}

export class EnhancedSearchProcessor {
  private geminiAI: GeminiAIService;
  private profileScraper: ProfileScraper;

  constructor() {
    this.geminiAI = new GeminiAIService();
    this.profileScraper = new ProfileScraper();
  }

  /**
   * Process raw search results into refined person profiles
   */
  async processSearchResults(query: string, rawResults: PersonSearchResult[]): Promise<EnhancedPersonProfile[]> {
    console.log(`Processing ${rawResults.length} raw search results for: ${query}`);

    // Step 1: Use AI to analyze and group results by person
    const personGroups = await this.groupResultsByPerson(query, rawResults);
    
    // Step 2: Create enhanced profiles for each person group
    const enhancedProfiles: EnhancedPersonProfile[] = [];
    
    for (const group of personGroups) {
      try {
        const enhancedProfile = await this.createEnhancedProfile(group);
        enhancedProfiles.push(enhancedProfile);
      } catch (error) {
        console.error('Error creating enhanced profile:', error);
      }
    }

    console.log(`Created ${enhancedProfiles.length} enhanced person profiles`);
    return enhancedProfiles;
  }

  /**
   * Use AI to group search results by person
   */
  private async groupResultsByPerson(query: string, results: PersonSearchResult[]): Promise<Array<{
    personName: string;
    confidence: number;
    results: PersonSearchResult[];
    aiAnalysis: any;
  }>> {
    console.log('Using AI to group search results by person...');

    try {
      // Prepare data for AI analysis
      const searchResults = results.map(result => ({
        title: result.name,
        snippet: result.previewData.snippet || '',
        url: result.previewData.sourceUrl || '',
        source: result.primarySource
      }));

      // Use AI to analyze and group results
      const aiAnalysis = await this.geminiAI.analyzePersonData({
        searchQuery: query,
        searchResults,
        detailedSources: searchResults.map(r => ({
          ...r,
          extractedDates: this.extractDatesFromText(r.snippet),
          extractedEvents: this.extractEventsFromText(r.snippet)
        }))
      });

      // Only group if AI is very confident and there are few results
      if (aiAnalysis.isSamePerson && aiAnalysis.confidence > 0.95 && results.length <= 3) {
        return [{
          personName: aiAnalysis.unifiedProfile.name,
          confidence: aiAnalysis.confidence,
          results: results,
          aiAnalysis: aiAnalysis
        }];
      }

      // If AI says different persons, try to create logical groups
      return await this.createPersonGroupsFromResults(query, results);

    } catch (error) {
      console.error('AI grouping failed, using fallback grouping:', error);
      return await this.createPersonGroupsFromResults(query, results);
    }
  }

  /**
   * Create person groups using heuristic analysis
   */
  private async createPersonGroupsFromResults(query: string, results: PersonSearchResult[]): Promise<Array<{
    personName: string;
    confidence: number;
    results: PersonSearchResult[];
    aiAnalysis: any;
  }>> {
    const groups = new Map<string, PersonSearchResult[]>();

    // Group by similar names and contexts
    for (const result of results) {
      const groupKey = this.createGroupKey(result, query);
      
      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
      }
      groups.get(groupKey)!.push(result);
    }

    // Convert to person groups
    const personGroups = Array.from(groups.entries()).map(([key, groupResults]) => ({
      personName: this.extractPersonNameFromGroup(groupResults, query),
      confidence: 0.8,
      results: groupResults,
      aiAnalysis: null
    }));

    return personGroups;
  }

  /**
   * Create enhanced profile from person group
   */
  private async createEnhancedProfile(group: {
    personName: string;
    confidence: number;
    results: PersonSearchResult[];
    aiAnalysis: any;
  }): Promise<EnhancedPersonProfile> {
    console.log(`Creating enhanced profile for: ${group.personName}`);

    // Collect all sources
    const sources = group.results.map(result => ({
      platform: result.primarySource,
      url: result.previewData.sourceUrl || '',
      title: result.name,
      snippet: result.previewData.snippet || ''
    }));

    // Determine primary profession and details
    const primaryResult = group.results[0];
    const profession = this.determineProfession(group.results);
    const location = this.determineLocation(group.results);
    const company = this.determineCompany(group.results);

    // Create enhanced bio from AI analysis or sources
    const enhancedBio = group.aiAnalysis 
      ? `${profession}. ${group.aiAnalysis.unifiedProfile.occupation}. Multiple sources available for comprehensive timeline.`
      : `${profession}. Profile found across ${sources.length} sources including ${sources.map(s => s.platform).join(', ')}.`;

    // Get best profile image
    const profileImage = group.results.find(r => r.previewData.profileImage)?.previewData.profileImage;

    return {
      id: `enhanced_${this.normalizeId(group.personName)}`,
      name: group.personName,
      profession: profession,
      confidence: group.confidence,
      sources: sources,
      previewData: {
        profileImage,
        location,
        company,
        title: profession,
        bio: enhancedBio,
        platforms: [...new Set(sources.map(s => s.platform))],
        snippet: enhancedBio
      },
      isProcessed: true
    };
  }

  /**
   * Generate comprehensive timeline for selected person
   */
  async generateComprehensiveTimeline(profile: EnhancedPersonProfile): Promise<any> {
    console.log(`Generating comprehensive timeline for: ${profile.name}`);

    try {
      // Step 1: Scrape data from all sources
      const scrapableUrls = profile.sources
        .filter(source => source.url && source.url !== '' && source.url !== '#')
        .map(source => source.url);

      let scrapedData = null;
      if (scrapableUrls.length > 0) {
        console.log(`Scraping data from ${scrapableUrls.length} URLs...`);
        scrapedData = await this.profileScraper.scrapeProfileData(scrapableUrls);
      }

      // Step 2: Use AI to create comprehensive timeline
      const timelineRequest = {
        searchQuery: profile.name,
        searchResults: profile.sources.map(s => ({
          title: s.title,
          snippet: s.snippet,
          url: s.url,
          source: s.platform
        })),
        detailedSources: profile.sources.map(s => ({
          title: s.title,
          snippet: s.snippet,
          url: s.url,
          source: s.platform,
          extractedDates: this.extractDatesFromText(s.snippet),
          extractedEvents: this.extractEventsFromText(s.snippet)
        })),
        scrapedProfileData: scrapedData
      };

      // Generate enhanced timeline with AI
      const aiAnalysis = await this.geminiAI.analyzePersonData(timelineRequest);

      // Combine AI timeline with scraped data timeline
      const comprehensiveTimeline = await this.combineTimelines(aiAnalysis, scrapedData);

      return {
        personalInfo: {
          name: profile.name,
          title: scrapedData?.personalInfo.title || profile.profession,
          location: scrapedData?.personalInfo.location || profile.previewData.location,
          bio: scrapedData?.personalInfo.bio || profile.previewData.bio,
          email: scrapedData?.personalInfo.email,
          dateOfBirth: scrapedData?.personalInfo.dateOfBirth
        },
        professionalInfo: {
          currentRole: scrapedData?.professionalInfo.currentPosition || profile.profession,
          company: scrapedData?.professionalInfo.company || profile.previewData.company,
          experience: scrapedData?.professionalInfo.experience || [],
          skills: scrapedData?.professionalInfo.skills || [],
          education: scrapedData?.professionalInfo.education || []
        },
        timeline: comprehensiveTimeline,
        projects: scrapedData?.projects || [],
        achievements: scrapedData?.achievements || [],
        sources: profile.sources.map(s => ({
          platform: s.platform,
          url: s.url,
          credibility: { score: 0.8, factors: ['web_scraping'], verificationStatus: 'unverified' },
          lastUpdated: new Date(),
          dataPoints: ['profile_data']
        }))
      };

    } catch (error) {
      console.error('Error generating comprehensive timeline:', error);
      throw error;
    }
  }

  // Helper methods
  private createGroupKey(result: PersonSearchResult, query: string): string {
    const name = result.name.toLowerCase();
    const snippet = result.previewData.snippet?.toLowerCase() || '';
    
    // Create a more specific key that includes context
    const nameWords = name.split(/\s+/).filter(word => word.length > 2);
    const contextWords = snippet.split(/\s+/).filter(word => 
      word.length > 3 && !['the', 'and', 'for', 'with', 'from'].includes(word)
    ).slice(0, 3);
    
    // Combine name and context for more specific grouping
    const key = [...nameWords, ...contextWords].join('_');
    
    return key || name || 'unknown';
  }

  private extractPersonNameFromGroup(results: PersonSearchResult[], query: string): string {
    // Find the most complete name from the group
    const names = results.map(r => r.name).filter(name => name.length > 0);
    
    // Prefer longer, more complete names
    names.sort((a, b) => b.length - a.length);
    
    return names[0] || query;
  }

  private determineProfession(results: PersonSearchResult[]): string {
    const professions = results.map(r => r.profession).filter(p => p && p !== 'Unknown');
    
    // Count profession occurrences
    const professionCounts = new Map<string, number>();
    professions.forEach(prof => {
      professionCounts.set(prof, (professionCounts.get(prof) || 0) + 1);
    });
    
    // Return most common profession
    let mostCommon = 'Professional';
    let maxCount = 0;
    
    for (const [prof, count] of professionCounts.entries()) {
      if (count > maxCount) {
        maxCount = count;
        mostCommon = prof;
      }
    }
    
    return mostCommon;
  }

  private determineLocation(results: PersonSearchResult[]): string | undefined {
    const locations = results
      .map(r => r.previewData.location)
      .filter(loc => loc && loc.length > 0);
    
    return locations[0];
  }

  private determineCompany(results: PersonSearchResult[]): string | undefined {
    const companies = results
      .map(r => r.previewData.company)
      .filter(comp => comp && comp.length > 0);
    
    return companies[0];
  }

  private normalizeId(name: string): string {
    return name.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, '_');
  }

  private async combineTimelines(aiAnalysis: any, scrapedData: any): Promise<any[]> {
    const timeline: any[] = [];

    // Add AI-generated timeline events
    if (aiAnalysis.unifiedProfile.timeline) {
      timeline.push(...aiAnalysis.unifiedProfile.timeline);
    }

    // Add scraped data timeline events
    if (scrapedData) {
      // Add education events
      if (scrapedData.professionalInfo?.education) {
        scrapedData.professionalInfo.education.forEach((edu: any) => {
          if (edu.year) {
            timeline.push({
              date: `${edu.year}-01-01`,
              title: `Education at ${edu.institution}`,
              description: `${edu.degree || 'Studied'} at ${edu.institution}`,
              detailedDescription: `Completed ${edu.degree || 'studies'} in ${edu.field || 'various subjects'} at ${edu.institution}. This educational milestone provided essential knowledge and skills for professional development.`,
              category: 'education',
              source: 'scraped_profile',
              confidence: 0.9
            });
          }
        });
      }

      // Add project events
      if (scrapedData.projects) {
        scrapedData.projects.forEach((project: any) => {
          const year = project.startDate ? new Date(project.startDate).getFullYear() : new Date().getFullYear();
          timeline.push({
            date: `${year}-01-01`,
            title: `Project: ${project.name}`,
            description: `Developed ${project.name}`,
            detailedDescription: `Created and developed ${project.name}. ${project.description || 'This project demonstrates technical expertise and innovation.'} ${project.technologies ? `Technologies used: ${project.technologies.join(', ')}.` : ''}`,
            category: 'milestone',
            source: 'scraped_profile',
            confidence: 0.8
          });
        });
      }

      // Add achievement events
      if (scrapedData.achievements) {
        scrapedData.achievements.forEach((achievement: any) => {
          const year = achievement.date ? new Date(achievement.date).getFullYear() : new Date().getFullYear();
          timeline.push({
            date: achievement.date || `${year}-01-01`,
            title: achievement.title,
            description: achievement.description || achievement.title,
            detailedDescription: `${achievement.title}. ${achievement.description || 'This achievement showcases excellence and recognition in the field.'} ${achievement.organization ? `Recognized by ${achievement.organization}.` : ''}`,
            category: 'achievement',
            source: 'scraped_profile',
            confidence: 0.9
          });
        });
      }
    }

    // Sort timeline chronologically and remove duplicates
    const uniqueTimeline = timeline.filter((event, index, self) => 
      index === self.findIndex(e => e.date === event.date && e.title === event.title)
    );

    return uniqueTimeline.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }

  private extractDatesFromText(text: string): string[] {
    if (!text) return [];
    
    const datePatterns = [
      /\b(\d{4})\b/g,
      /\b(\d{1,2}\/\d{1,2}\/\d{4})\b/g,
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/gi,
    ];
    
    const dates: string[] = [];
    datePatterns.forEach(pattern => {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        dates.push(match[0]);
      }
    });
    
    return [...new Set(dates)];
  }

  private extractEventsFromText(text: string): string[] {
    if (!text) return [];
    
    const eventPatterns = [
      /\b(won|achieved|completed|graduated|joined|founded|created|developed|built|launched)\s+[^.!?]*[.!?]/gi,
      /\b(hackathon|competition|award|prize|certification|degree|project)\s+[^.!?]*[.!?]/gi,
    ];
    
    const events: string[] = [];
    eventPatterns.forEach(pattern => {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        events.push(match[0].trim());
      }
    });
    
    return events.slice(0, 10);
  }
}