import { WebCrawler } from './web-crawler';
import { ContentExtractor } from './content-extractor';

export interface CollectedSourceData {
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
}

export interface ComprehensiveDataCollection {
  query: string;
  totalSources: number;
  collectedSources: CollectedSourceData[];
  rawSearchResults: any[];
}

export class ComprehensiveDataCollector {
  private webCrawler: WebCrawler;
  private contentExtractor: ContentExtractor;

  constructor() {
    this.webCrawler = new WebCrawler();
    this.contentExtractor = new ContentExtractor();
  }

  /**
   * Collect comprehensive data from ALL Google search results
   */
  async collectAllData(query: string): Promise<ComprehensiveDataCollection> {
    console.log(`🔍 Starting comprehensive data collection for: ${query}`);

    // Step 1: Get all search results from multi-source
    const { searchAllSources } = await import('./multi-source');
    const rawResults = await searchAllSources(query);
    
    console.log(`📊 Found ${rawResults.length} raw search results`);

    // Step 2: Collect detailed content from each source
    const collectedSources: CollectedSourceData[] = [];
    
    for (let i = 0; i < rawResults.length; i++) {
      const result = rawResults[i];
      console.log(`📥 Collecting data from source ${i + 1}/${rawResults.length}: ${result.source_url}`);
      
      try {
        const sourceData = await this.collectFromSingleSource(result);
        collectedSources.push(sourceData);
      } catch (error) {
        console.warn(`⚠️ Failed to collect from ${result.source_url}:`, error);
        // Add basic data even if scraping fails
        collectedSources.push({
          url: result.source_url,
          title: result.name,
          snippet: result.snippet,
          platform: result.source_type,
          error: error instanceof Error ? error.message : 'Collection failed'
        });
      }
    }

    console.log(`✅ Successfully collected data from ${collectedSources.length} sources`);

    return {
      query,
      totalSources: rawResults.length,
      collectedSources,
      rawSearchResults: rawResults
    };
  }

  /**
   * Collect detailed data from a single source
   */
  private async collectFromSingleSource(result: any): Promise<CollectedSourceData> {
    const sourceData: CollectedSourceData = {
      url: result.source_url,
      title: result.name,
      snippet: result.snippet,
      platform: result.source_type
    };

    try {
      // Try to scrape full content
      console.log(`🌐 Scraping content from: ${result.source_url}`);
      const scrapingJob = {
        url: result.source_url,
        targetSelectors: [
          { selector: 'body', required: false },
          { selector: 'main', required: false },
          { selector: '.content', required: false }
        ],
        priority: 5,
        retryCount: this.isSocialMediaSite(result.url) ? 1 : 2, // Fewer retries for social media
        timeout: this.isSocialMediaSite(result.url) ? 5000 : 10000, // Shorter timeout for social media
        respectRobots: !this.isSocialMediaSite(result.url), // Skip robots.txt for social media
        delay: 1000
      };
      
      let scrapingResult;
      try {
        scrapingResult = await this.webCrawler.crawl(scrapingJob);
      } catch (scrapingError) {
        const errorMessage = scrapingError instanceof Error ? scrapingError.message : String(scrapingError);
        console.warn(`⚠️ Scraping failed for ${result.url}, using snippet only:`, errorMessage);
        scrapingResult = { success: false, content: null };
      }
      
      const html = scrapingResult.success && scrapingResult.content ? scrapingResult.content.text : null;
      
      const htmlString = typeof html === 'string' ? html : String(html || '');
      if (htmlString && htmlString.trim().length > 0) {
        // Extract clean text content
        sourceData.fullContent = htmlString;
        sourceData.extractedText = this.extractCleanText(htmlString);
        
        // Extract dates and events
        sourceData.dates = this.extractDates(sourceData.extractedText);
        sourceData.events = this.extractEvents(sourceData.extractedText);
        
        // Extract personal information
        sourceData.personalInfo = this.extractPersonalInfo(sourceData.extractedText, result.name);
        
        console.log(`✅ Successfully scraped ${sourceData.extractedText.length} chars from ${result.source_url}`);
      } else {
        console.log(`⚠️ No content scraped from ${result.source_url}, using snippet only`);
        sourceData.extractedText = result.snippet;
        sourceData.dates = this.extractDates(result.snippet);
        sourceData.events = this.extractEvents(result.snippet);
      }

    } catch (error) {
      console.warn(`❌ Error scraping ${result.source_url}:`, error);
      // Fallback to snippet data
      sourceData.extractedText = result.snippet;
      sourceData.dates = this.extractDates(result.snippet);
      sourceData.events = this.extractEvents(result.snippet);
      sourceData.error = error instanceof Error ? error.message : 'Scraping failed';
    }

    return sourceData;
  }

  /**
   * Extract clean text from HTML
   */
  private extractCleanText(html: string): string {
    try {
      // Remove script and style tags
      let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
      text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
      
      // Remove HTML tags
      text = text.replace(/<[^>]+>/g, ' ');
      
      // Clean up whitespace
      text = text.replace(/\s+/g, ' ').trim();
      
      // Limit length to prevent overwhelming AI
      return text.substring(0, 5000);
    } catch (error) {
      console.warn('Error extracting clean text:', error);
      return html.substring(0, 1000);
    }
  }

  /**
   * Extract dates from text
   */
  private extractDates(text: string): string[] {
    if (!text) return [];
    
    const datePatterns = [
      /\b(\d{4})\b/g, // Years
      /\b(\d{1,2}\/\d{1,2}\/\d{4})\b/g, // MM/DD/YYYY
      /\b(\d{1,2}-\d{1,2}-\d{4})\b/g, // MM-DD-YYYY
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/gi, // Month DD, YYYY
      /\b(\d{1,2}\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b/gi, // DD Month YYYY
    ];
    
    const dates: string[] = [];
    datePatterns.forEach(pattern => {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        dates.push(match[0]);
      }
    });
    
    return [...new Set(dates)].slice(0, 20); // Limit and remove duplicates
  }

  /**
   * Extract events from text - Enhanced for detailed timeline generation
   */
  private extractEvents(text: string): string[] {
    if (!text) return [];
    
    const eventPatterns = [
      // Life events
      /\b(born|birth|died|death|married|divorced|moved|relocated)\s+[^.!?]*[.!?]/gi,
      
      // Education events
      /\b(graduated|studied|enrolled|admitted|degree|diploma|certification|course|training)\s+[^.!?]*[.!?]/gi,
      
      // Career events
      /\b(joined|hired|promoted|appointed|elected|resigned|retired|founded|co-founded|started|launched|created)\s+[^.!?]*[.!?]/gi,
      
      // Achievement events
      /\b(won|achieved|awarded|received|honored|recognized|certified|completed|published|released)\s+[^.!?]*[.!?]/gi,
      
      // Project and work events
      /\b(hackathon|competition|contest|project|internship|job|position|role|startup|company|business)\s+[^.!?]*[.!?]/gi,
      
      // Temporal events with years
      /\bIn\s+\d{4}[^.!?]*[.!?]/gi,
      /\b\d{4}:\s*[^.!?]*[.!?]/gi,
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}[^.!?]*[.!?]/gi,
      
      // Professional milestones
      /\b(promoted|became|appointed as|selected as|chosen as|named as)\s+[^.!?]*[.!?]/gi,
      
      // Educational institutions
      /\b(university|college|institute|school|academy)\s+[^.!?]*[.!?]/gi,
      
      // Technology and skills
      /\b(developed|built|designed|implemented|created|programmed)\s+[^.!?]*[.!?]/gi,
      
      // Social and community events
      /\b(member|volunteer|participant|speaker|presenter|organizer)\s+[^.!?]*[.!?]/gi,
      
      // Publications and content
      /\b(wrote|authored|published|posted|shared|contributed)\s+[^.!?]*[.!?]/gi,
      
      // Awards and recognition
      /\b(winner|finalist|recipient|holder|bearer)\s+[^.!?]*[.!?]/gi
    ];
    
    const events: string[] = [];
    const seenEvents = new Set<string>();
    
    eventPatterns.forEach(pattern => {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        const event = match[0].trim();
        const normalizedEvent = event.toLowerCase();
        
        // Filter for quality events
        if (event.length > 15 && 
            event.length < 300 && 
            !seenEvents.has(normalizedEvent) &&
            !event.includes('http') &&
            !event.includes('www.') &&
            event.split(' ').length >= 3) {
          events.push(event);
          seenEvents.add(normalizedEvent);
        }
      }
    });
    
    // Also extract sentence-based events that contain dates
    const dateEventPattern = /[^.!?]*(?:\d{4}|\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b)[^.!?]*[.!?]/gi;
    const dateMatches = text.matchAll(dateEventPattern);
    for (const match of dateMatches) {
      const event = match[0].trim();
      const normalizedEvent = event.toLowerCase();
      
      if (event.length > 20 && 
          event.length < 300 && 
          !seenEvents.has(normalizedEvent) &&
          !event.includes('http') &&
          event.split(' ').length >= 4) {
        events.push(event);
        seenEvents.add(normalizedEvent);
      }
    }
    
    return events.slice(0, 25); // Increased limit for more comprehensive timeline
  }

  /**
   * Extract personal information from text - Enhanced for comprehensive timeline data
   */
  private extractPersonalInfo(text: string, personName: string): any {
    const info: any = {};
    
    try {
      // Extract education with more patterns
      const educationPatterns = [
        /(?:studied|graduated|degree|bachelor|master|phd|doctorate|diploma|certificate)\s+[^.!?]*[.!?]/gi,
        /(?:university|college|institute|school|academy)\s+[^.!?]*[.!?]/gi,
        /(?:B\.?Tech|B\.?E|M\.?Tech|M\.?E|MBA|MS|PhD|B\.?A|M\.?A|B\.?Sc|M\.?Sc)\s+[^.!?]*[.!?]/gi
      ];
      info.education = [];
      educationPatterns.forEach(pattern => {
        const matches = text.matchAll(pattern);
        for (const match of matches) {
          const edu = match[0].trim();
          if (edu.length > 10 && edu.length < 200) {
            info.education.push(edu);
          }
        }
      });
      
      // Extract work experience with more patterns
      const workPatterns = [
        /(?:works?|working|employed|job|position|role|title)\s+[^.!?]*[.!?]/gi,
        /(?:company|corporation|startup|firm|organization)\s+[^.!?]*[.!?]/gi,
        /(?:engineer|developer|manager|director|ceo|cto|founder|co-founder)\s+[^.!?]*[.!?]/gi,
        /(?:joined|hired|promoted|appointed)\s+[^.!?]*[.!?]/gi
      ];
      info.work = [];
      workPatterns.forEach(pattern => {
        const matches = text.matchAll(pattern);
        for (const match of matches) {
          const work = match[0].trim();
          if (work.length > 10 && work.length < 200) {
            info.work.push(work);
          }
        }
      });
      
      // Extract skills/technologies with more comprehensive patterns
      const skillPatterns = [
        /(?:skills?|technologies|programming|languages?|tools?|frameworks?|libraries?)\s*:?\s*[^.!?]*[.!?]/gi,
        /(?:python|javascript|java|react|node|angular|vue|typescript|c\+\+|c#|go|rust|swift)\s+[^.!?]*[.!?]/gi,
        /(?:aws|azure|gcp|docker|kubernetes|git|github|gitlab)\s+[^.!?]*[.!?]/gi,
        /(?:machine learning|artificial intelligence|data science|web development|mobile development)\s+[^.!?]*[.!?]/gi
      ];
      info.skills = [];
      skillPatterns.forEach(pattern => {
        const matches = text.matchAll(pattern);
        for (const match of matches) {
          const skill = match[0].trim();
          if (skill.length > 5 && skill.length < 150) {
            info.skills.push(skill);
          }
        }
      });
      
      // Extract achievements with more comprehensive patterns
      const achievementPatterns = [
        /(?:won|achieved|awarded|recognized|certified|completed|received|honored)\s+[^.!?]*[.!?]/gi,
        /(?:hackathon|competition|contest|award|prize|medal|trophy|recognition)\s+[^.!?]*[.!?]/gi,
        /(?:first place|second place|third place|winner|finalist|champion)\s+[^.!?]*[.!?]/gi,
        /(?:published|authored|wrote|contributed)\s+[^.!?]*[.!?]/gi
      ];
      info.achievements = [];
      achievementPatterns.forEach(pattern => {
        const matches = text.matchAll(pattern);
        for (const match of matches) {
          const achievement = match[0].trim();
          if (achievement.length > 10 && achievement.length < 200) {
            info.achievements.push(achievement);
          }
        }
      });
      
      // Extract projects and initiatives
      const projectPatterns = [
        /(?:project|initiative|startup|venture|application|app|website|platform)\s+[^.!?]*[.!?]/gi,
        /(?:developed|built|created|designed|implemented|launched)\s+[^.!?]*[.!?]/gi,
        /(?:github|repository|repo|open source|contribution)\s+[^.!?]*[.!?]/gi
      ];
      info.projects = [];
      projectPatterns.forEach(pattern => {
        const matches = text.matchAll(pattern);
        for (const match of matches) {
          const project = match[0].trim();
          if (project.length > 15 && project.length < 200) {
            info.projects.push(project);
          }
        }
      });
      
      // Extract social and community involvement
      const socialPatterns = [
        /(?:member|volunteer|participant|organizer|speaker|presenter)\s+[^.!?]*[.!?]/gi,
        /(?:community|society|club|organization|association|group)\s+[^.!?]*[.!?]/gi,
        /(?:mentor|mentorship|teaching|training|workshop)\s+[^.!?]*[.!?]/gi
      ];
      info.social = [];
      socialPatterns.forEach(pattern => {
        const matches = text.matchAll(pattern);
        for (const match of matches) {
          const social = match[0].trim();
          if (social.length > 10 && social.length < 200) {
            info.social.push(social);
          }
        }
      });
      
      // Extract personal details
      const personalPatterns = [
        /(?:born|birth|age|years old)\s+[^.!?]*[.!?]/gi,
        /(?:from|lives in|based in|located in|residing in)\s+[^.!?]*[.!?]/gi,
        /(?:interests?|hobbies|passion|passionate about)\s+[^.!?]*[.!?]/gi
      ];
      info.personal = [];
      personalPatterns.forEach(pattern => {
        const matches = text.matchAll(pattern);
        for (const match of matches) {
          const personal = match[0].trim();
          if (personal.length > 10 && personal.length < 200) {
            info.personal.push(personal);
          }
        }
      });
      
    } catch (error) {
      console.warn('Error extracting personal info:', error);
    }
    
    return info;
  }

  /**
   * Check if a URL is from a social media site that typically has SSL/scraping issues
   */
  private isSocialMediaSite(url: string): boolean {
    const socialMediaDomains = [
      'instagram.com',
      'facebook.com',
      'linkedin.com',
      'twitter.com',
      'x.com',
      'tiktok.com',
      'snapchat.com'
    ];
    
    try {
      const urlObj = new URL(url);
      return socialMediaDomains.some(domain => urlObj.hostname.includes(domain));
    } catch {
      return false;
    }
  }
}