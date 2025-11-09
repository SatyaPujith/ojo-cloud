import { WebCrawler } from './web-crawler';
import { ContentExtractor } from './content-extractor';

export interface ScrapedProfileData {
  personalInfo: {
    name?: string;
    title?: string;
    location?: string;
    bio?: string;
    email?: string;
    phone?: string;
    dateOfBirth?: string;
  };
  professionalInfo: {
    currentPosition?: string;
    company?: string;
    experience?: Array<{
      title: string;
      company: string;
      duration: string;
      description?: string;
      startDate?: string;
      endDate?: string;
    }>;
    skills?: string[];
    education?: Array<{
      institution: string;
      degree?: string;
      field?: string;
      year?: string;
      duration?: string;
    }>;
  };
  projects?: Array<{
    name: string;
    description?: string;
    technologies?: string[];
    url?: string;
    startDate?: string;
    endDate?: string;
    achievements?: string[];
  }>;
  achievements?: Array<{
    title: string;
    description?: string;
    date?: string;
    organization?: string;
    type: 'hackathon' | 'award' | 'certification' | 'publication' | 'other';
  }>;
  socialLinks?: Array<{
    platform: string;
    url: string;
    username?: string;
  }>;
  extractedDates?: string[];
  extractedEvents?: string[];
  rawContent?: string;
}

export class ProfileScraper {
  private webCrawler: WebCrawler;
  private contentExtractor: ContentExtractor;

  constructor() {
    this.webCrawler = new WebCrawler();
    this.contentExtractor = new ContentExtractor();
  }

  /**
   * Scrape comprehensive profile data from multiple sources
   */
  async scrapeProfileData(urls: string[]): Promise<ScrapedProfileData> {
    console.log(`Scraping profile data from ${urls.length} URLs`);
    
    const aggregatedData: ScrapedProfileData = {
      personalInfo: {},
      professionalInfo: {
        experience: [],
        skills: [],
        education: []
      },
      projects: [],
      achievements: [],
      socialLinks: [],
      extractedDates: [],
      extractedEvents: []
    };

    for (const url of urls) {
      try {
        console.log(`Scraping: ${url}`);
        const platformData = await this.scrapeFromUrl(url);
        this.mergeProfileData(aggregatedData, platformData);
      } catch (error) {
        console.warn(`Failed to scrape ${url}:`, error);
      }
    }

    return aggregatedData;
  }

  /**
   * Scrape data from a specific URL
   */
  private async scrapeFromUrl(url: string): Promise<ScrapedProfileData> {
    const platform = this.identifyPlatform(url);
    console.log(`Identified platform: ${platform} for URL: ${url}`);

    try {
      const scrapingJob = {
        url: url,
        targetSelectors: [
          { selector: 'body', required: false },
          { selector: 'main', required: false },
          { selector: '.profile', required: false }
        ],
        priority: 5,
        retryCount: 2,
        timeout: 10000,
        respectRobots: true,
        delay: 1000
      };
      const scrapingResult = await this.webCrawler.crawl(scrapingJob);
      const html = scrapingResult.success && scrapingResult.content ? scrapingResult.content.text : null;
      
      if (!html || html.trim().length === 0) {
        console.warn(`No content retrieved from ${url}`);
        return this.createEmptyProfile();
      }

      switch (platform) {
        case 'linkedin':
          return await this.scrapeLinkedInProfile(html, url);
        case 'github':
          return await this.scrapeGitHubProfile(html, url);
        case 'portfolio':
          return await this.scrapePortfolioSite(html, url);
        default:
          return await this.scrapeGenericProfile(html, url);
      }
    } catch (error) {
      console.error(`Error scraping ${url}:`, error);
      return this.createEmptyProfile();
    }
  }

  /**
   * Scrape LinkedIn profile data
   */
  private async scrapeLinkedInProfile(html: string, url: string): Promise<ScrapedProfileData> {
    console.log('Scraping LinkedIn profile...');
    
    const profile: ScrapedProfileData = this.createEmptyProfile();
    
    try {
      // Extract name
      const nameMatch = html.match(/<h1[^>]*class="[^"]*pv-text-details__left-panel[^"]*"[^>]*>([^<]+)</i) ||
                       html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
      if (nameMatch) {
        profile.personalInfo.name = nameMatch[1].trim();
      }

      // Extract title/headline
      const titleMatch = html.match(/<div[^>]*class="[^"]*pv-text-details__left-panel[^"]*"[^>]*>.*?<div[^>]*>([^<]+)</i) ||
                        html.match(/class="[^"]*headline[^"]*"[^>]*>([^<]+)</i);
      if (titleMatch) {
        profile.personalInfo.title = titleMatch[1].trim();
      }

      // Extract location
      const locationMatch = html.match(/class="[^"]*pv-text-details__left-panel[^"]*"[^>]*>.*?location[^>]*>([^<]+)</i) ||
                           html.match(/location[^>]*>([^<]+)</i);
      if (locationMatch) {
        profile.personalInfo.location = locationMatch[1].trim();
      }

      // Extract experience section
      const experienceSection = html.match(/experience-section[\s\S]*?(?=<section|$)/i);
      if (experienceSection) {
        profile.professionalInfo.experience = this.extractExperienceFromHTML(experienceSection[0]);
      }

      // Extract education section
      const educationSection = html.match(/education-section[\s\S]*?(?=<section|$)/i);
      if (educationSection) {
        profile.professionalInfo.education = this.extractEducationFromHTML(educationSection[0]);
      }

      // Extract skills
      const skillsSection = html.match(/skills-section[\s\S]*?(?=<section|$)/i);
      if (skillsSection) {
        profile.professionalInfo.skills = this.extractSkillsFromHTML(skillsSection[0]);
      }

      // Extract dates and events
      profile.extractedDates = this.extractDatesFromText(html);
      profile.extractedEvents = this.extractEventsFromText(html);
      profile.rawContent = html.substring(0, 5000); // Store first 5000 chars

    } catch (error) {
      console.error('Error parsing LinkedIn profile:', error);
    }

    return profile;
  }

  /**
   * Scrape GitHub profile data
   */
  private async scrapeGitHubProfile(html: string, url: string): Promise<ScrapedProfileData> {
    console.log('Scraping GitHub profile...');
    
    const profile: ScrapedProfileData = this.createEmptyProfile();
    
    try {
      // Extract name
      const nameMatch = html.match(/<span[^>]*class="[^"]*p-name[^"]*"[^>]*>([^<]+)</i) ||
                       html.match(/class="[^"]*vcard-fullname[^"]*"[^>]*>([^<]+)</i);
      if (nameMatch) {
        profile.personalInfo.name = nameMatch[1].trim();
      }

      // Extract bio
      const bioMatch = html.match(/<div[^>]*class="[^"]*p-note[^"]*"[^>]*>([^<]+)</i) ||
                      html.match(/class="[^"]*user-profile-bio[^"]*"[^>]*>([^<]+)</i);
      if (bioMatch) {
        profile.personalInfo.bio = bioMatch[1].trim();
      }

      // Extract location
      const locationMatch = html.match(/<span[^>]*class="[^"]*p-label[^"]*"[^>]*>([^<]+)</i);
      if (locationMatch) {
        profile.personalInfo.location = locationMatch[1].trim();
      }

      // Extract repositories/projects
      const repoMatches = html.matchAll(/<a[^>]*href="\/[^\/]+\/([^"\/]+)"[^>]*>[\s\S]*?<p[^>]*>([^<]*)</gi);
      for (const match of repoMatches) {
        if (match[1] && match[2]) {
          profile.projects?.push({
            name: match[1].trim(),
            description: match[2].trim(),
            url: `https://github.com${match[0].match(/href="([^"]+)"/)?.[1] || ''}`,
            type: 'repository'
          } as any);
        }
      }

      // Extract contribution activity
      const contributionMatch = html.match(/(\d+)\s+contributions/i);
      if (contributionMatch) {
        profile.achievements?.push({
          title: `${contributionMatch[1]} GitHub Contributions`,
          description: `Active contributor with ${contributionMatch[1]} contributions`,
          type: 'other'
        });
      }

      profile.extractedDates = this.extractDatesFromText(html);
      profile.extractedEvents = this.extractEventsFromText(html);
      profile.rawContent = html.substring(0, 5000);

    } catch (error) {
      console.error('Error parsing GitHub profile:', error);
    }

    return profile;
  }

  /**
   * Scrape portfolio website data
   */
  private async scrapePortfolioSite(html: string, url: string): Promise<ScrapedProfileData> {
    console.log('Scraping portfolio website...');
    
    const profile: ScrapedProfileData = this.createEmptyProfile();
    
    try {
      // Extract name from title or h1
      const nameMatch = html.match(/<title>([^<]+)</i) ||
                       html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
      if (nameMatch) {
        profile.personalInfo.name = nameMatch[1].replace(/\s*-\s*Portfolio|\s*Portfolio/i, '').trim();
      }

      // Extract bio/about section
      const bioMatch = html.match(/<section[^>]*(?:about|bio)[^>]*>[\s\S]*?<p[^>]*>([^<]+)</i) ||
                      html.match(/about[\s\S]*?<p[^>]*>([^<]+)</i);
      if (bioMatch) {
        profile.personalInfo.bio = bioMatch[1].trim();
      }

      // Extract projects section
      const projectsSection = html.match(/<section[^>]*(?:projects|work|portfolio)[^>]*>[\s\S]*?(?=<section|<footer|$)/i);
      if (projectsSection) {
        profile.projects = this.extractProjectsFromHTML(projectsSection[0]);
      }

      // Extract contact information
      const emailMatch = html.match(/mailto:([^"'\s>]+)/i);
      if (emailMatch) {
        profile.personalInfo.email = emailMatch[1];
      }

      // Extract social links
      const socialLinks = this.extractSocialLinksFromHTML(html);
      profile.socialLinks = socialLinks;

      profile.extractedDates = this.extractDatesFromText(html);
      profile.extractedEvents = this.extractEventsFromText(html);
      profile.rawContent = html.substring(0, 5000);

    } catch (error) {
      console.error('Error parsing portfolio site:', error);
    }

    return profile;
  }

  /**
   * Scrape generic profile data
   */
  private async scrapeGenericProfile(html: string, url: string): Promise<ScrapedProfileData> {
    console.log('Scraping generic profile...');
    
    const profile: ScrapedProfileData = this.createEmptyProfile();
    
    // Basic extraction for any website
    const titleMatch = html.match(/<title>([^<]+)</i);
    if (titleMatch) {
      profile.personalInfo.name = titleMatch[1].trim();
    }

    profile.extractedDates = this.extractDatesFromText(html);
    profile.extractedEvents = this.extractEventsFromText(html);
    profile.rawContent = html.substring(0, 3000);

    return profile;
  }

  // Helper methods
  private identifyPlatform(url: string): string {
    const urlLower = url.toLowerCase();
    if (urlLower.includes('linkedin.com')) return 'linkedin';
    if (urlLower.includes('github.com')) return 'github';
    if (urlLower.includes('portfolio') || urlLower.includes('personal') || 
        urlLower.match(/\.(dev|me|io|com\/~|github\.io)/)) return 'portfolio';
    return 'generic';
  }

  private createEmptyProfile(): ScrapedProfileData {
    return {
      personalInfo: {},
      professionalInfo: {
        experience: [],
        skills: [],
        education: []
      },
      projects: [],
      achievements: [],
      socialLinks: [],
      extractedDates: [],
      extractedEvents: []
    };
  }

  private mergeProfileData(target: ScrapedProfileData, source: ScrapedProfileData): void {
    // Merge personal info
    Object.assign(target.personalInfo, source.personalInfo);
    
    // Merge professional info
    if (source.professionalInfo.experience) {
      target.professionalInfo.experience?.push(...source.professionalInfo.experience);
    }
    if (source.professionalInfo.skills) {
      target.professionalInfo.skills?.push(...source.professionalInfo.skills);
    }
    if (source.professionalInfo.education) {
      target.professionalInfo.education?.push(...source.professionalInfo.education);
    }
    
    // Merge projects and achievements
    if (source.projects) target.projects?.push(...source.projects);
    if (source.achievements) target.achievements?.push(...source.achievements);
    if (source.socialLinks) target.socialLinks?.push(...source.socialLinks);
    if (source.extractedDates) target.extractedDates?.push(...source.extractedDates);
    if (source.extractedEvents) target.extractedEvents?.push(...source.extractedEvents);
  }

  // Text extraction helper methods
  private extractDatesFromText(text: string): string[] {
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
    
    return events.slice(0, 15);
  }

  private extractExperienceFromHTML(html: string): any[] {
    // Simplified experience extraction
    const experiences: any[] = [];
    const expMatches = html.matchAll(/<div[^>]*experience[^>]*>[\s\S]*?<h3[^>]*>([^<]+)[\s\S]*?<h4[^>]*>([^<]+)/gi);
    
    for (const match of expMatches) {
      experiences.push({
        title: match[1]?.trim(),
        company: match[2]?.trim(),
        duration: 'Not specified'
      });
    }
    
    return experiences;
  }

  private extractEducationFromHTML(html: string): any[] {
    const education: any[] = [];
    const eduMatches = html.matchAll(/<div[^>]*education[^>]*>[\s\S]*?<h3[^>]*>([^<]+)[\s\S]*?<h4[^>]*>([^<]+)/gi);
    
    for (const match of eduMatches) {
      education.push({
        institution: match[1]?.trim(),
        degree: match[2]?.trim()
      });
    }
    
    return education;
  }

  private extractSkillsFromHTML(html: string): string[] {
    const skills: string[] = [];
    const skillMatches = html.matchAll(/<span[^>]*skill[^>]*>([^<]+)/gi);
    
    for (const match of skillMatches) {
      skills.push(match[1].trim());
    }
    
    return skills;
  }

  private extractProjectsFromHTML(html: string): any[] {
    const projects: any[] = [];
    const projectMatches = html.matchAll(/<div[^>]*project[^>]*>[\s\S]*?<h[3-6][^>]*>([^<]+)[\s\S]*?<p[^>]*>([^<]+)/gi);
    
    for (const match of projectMatches) {
      projects.push({
        name: match[1]?.trim(),
        description: match[2]?.trim()
      });
    }
    
    return projects;
  }

  private extractSocialLinksFromHTML(html: string): any[] {
    const socialLinks: any[] = [];
    const linkMatches = html.matchAll(/<a[^>]*href="(https?:\/\/(?:www\.)?(linkedin|github|twitter|instagram|facebook)\.com[^"]*)"[^>]*>/gi);
    
    for (const match of linkMatches) {
      socialLinks.push({
        platform: match[2],
        url: match[1]
      });
    }
    
    return socialLinks;
  }
}