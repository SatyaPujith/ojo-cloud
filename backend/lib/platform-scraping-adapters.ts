import * as cheerio from 'cheerio';
import { WebCrawler } from './web-crawler';
import { ContentExtractor } from './content-extractor';
import { 
  PlatformAdapter, 
  PersonSearchResult, 
  Person, 
  PlatformProfile,
  WorkExperience,
  Achievement,
  Publication,
  Project,
  CredibilityScore
} from './person-search-types';
import { 
  ScrapingJob, 
  PlatformScrapingConfig, 
  ScrapingError, 
  ScrapingErrorType,
  ContentSelector
} from './web-scraping-types';

/**
 * Platform-specific scraping adapters for LinkedIn, GitHub, Google Scholar, and GeeksforGeeks
 * Each adapter implements the PlatformAdapter interface and handles platform-specific
 * data extraction patterns and anti-scraping measures
 */

// Base class for platform adapters
abstract class BasePlatformAdapter implements PlatformAdapter {
  protected crawler: WebCrawler;
  protected extractor: ContentExtractor;
  protected config: PlatformScrapingConfig;

  constructor(config: PlatformScrapingConfig) {
    this.config = config;
    this.crawler = new WebCrawler(config.antiScrapingConfig);
    this.extractor = new ContentExtractor();
    
    // Add platform-specific selectors to the extractor
    this.addPlatformSelectors();
  }

  abstract get platform(): string;
  abstract searchPerson(query: string): Promise<PersonSearchResult[]>;
  abstract fetchPersonData(identifier: string): Promise<Partial<Person>>;
  
  protected abstract addPlatformSelectors(): void;
  protected abstract buildProfileUrl(identifier: string): string;
  protected abstract extractPersonFromProfile(html: string, url: string): Partial<Person>;

  isAvailable(): boolean {
    return true; // All adapters are available by default
  }

  protected generateCredibilityScore(platform: string, hasVerification: boolean = false): CredibilityScore {
    const baseScores: Record<string, number> = {
      'linkedin': 0.9,
      'github': 0.8,
      'google-scholar': 0.85,
      'geeksforgeeks': 0.7
    };

    const score = (baseScores[platform] || 0.5) + (hasVerification ? 0.1 : 0);
    
    return {
      score: Math.min(score, 1.0),
      factors: [
        'Platform reputation',
        hasVerification ? 'Verified profile' : 'Unverified profile',
        'Data completeness'
      ],
      verificationStatus: hasVerification ? 'verified' : 'unverified'
    };
  }

  protected async scrapeProfile(url: string): Promise<string> {
    const selectors = Object.values(this.config.selectors)
      .flat()
      .filter(Boolean)
      .map(selector => ({
        selector: selector.selector,
        attribute: selector.attribute,
        required: selector.required ?? false
      }));

    const job: ScrapingJob = {
      url,
      targetSelectors: selectors,
      priority: 5,
      retryCount: 3,
      timeout: 15000,
      respectRobots: this.config.antiScrapingConfig.respectRobots,
      delay: this.config.antiScrapingConfig.minDelay
    };

    const result = await this.crawler.crawl(job);
    
    if (!result.success) {
      // Check if we have a degraded response with partial data
      if (result.degradedResponse) {
        console.warn(`Scraping failed with graceful degradation for ${url}:`, result.degradedResponse);
        
        // If we have alternative sources, we could try those
        if (result.degradedResponse.alternativeSources?.length) {
          console.info('Alternative sources available:', result.degradedResponse.alternativeSources);
        }
        
        // Return empty string to trigger fallback handling in the adapter
        return '';
      }
      
      throw ScrapingError.withRecovery(
        ScrapingErrorType.CONTENT_NOT_FOUND,
        result.error?.message || 'Failed to scrape profile',
        url
      );
    }

    if (!result.content) {
      throw ScrapingError.withRecovery(
        ScrapingErrorType.CONTENT_NOT_FOUND,
        'No content returned from scraping',
        url
      );
    }

    return result.content.text; // Return raw HTML for platform-specific parsing
  }
}

/**
 * LinkedIn Profile Scraper
 * Extracts public LinkedIn profile data including professional information,
 * experience, education, and skills
 */
class LinkedInAdapter extends BasePlatformAdapter {
  get platform(): string {
    return 'linkedin';
  }

  constructor() {
    const config: PlatformScrapingConfig = {
      platform: 'linkedin',
      baseUrl: 'https://www.linkedin.com',
      profileUrlPattern: /^https:\/\/(?:www\.)?linkedin\.com\/in\/([^\/]+)/,
      selectors: {
        name: { selector: '.text-heading-xlarge', required: true },
        title: { selector: '.text-body-medium.break-words', required: false },
        company: { selector: '.inline-show-more-text--is-collapsed .visually-hidden', required: false },
        location: { selector: '.text-body-small.inline.t-black--light.break-words', required: false },
        bio: { selector: '.display-flex.ph5.pv3 .inline-show-more-text', required: false },
        image: { selector: '.pv-top-card-profile-picture__image', attribute: 'src', required: false },
        experience: [
          { selector: '.pvs-list__paged-list-item .display-flex.flex-column.full-width', required: false }
        ],
        skills: { selector: '.pvs-list__paged-list-item .visually-hidden', required: false }
      },
      antiScrapingConfig: {
        userAgents: [
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        ],
        minDelay: 2000,
        maxDelay: 5000,
        maxConcurrent: 2,
        respectRobots: true,
        retryAttempts: 3,
        timeout: 15000
      }
    };
    super(config);
  }

  protected addPlatformSelectors(): void {
    this.extractor.addCustomSelectors('linkedin-name', [
      { selector: '.text-heading-xlarge', required: true },
      { selector: 'h1.text-heading-xlarge', required: false }
    ]);
    
    this.extractor.addCustomSelectors('linkedin-title', [
      { selector: '.text-body-medium.break-words', required: false },
      { selector: '.pv-text-details__left-panel .text-body-medium', required: false }
    ]);
  }

  async searchPerson(query: string): Promise<PersonSearchResult[]> {
    try {
      // LinkedIn search is limited due to anti-scraping measures
      // This would typically require LinkedIn API access or advanced scraping
      const searchUrl = `${this.config.baseUrl}/search/results/people/?keywords=${encodeURIComponent(query)}`;
      
      // For now, return empty results as LinkedIn search requires authentication
      console.warn('LinkedIn search requires authentication - returning empty results');
      return [];
      
    } catch (error) {
      console.error('LinkedIn search error:', error);
      return [];
    }
  }

  async fetchPersonData(profileUrl: string): Promise<Partial<Person>> {
    try {
      const html = await this.scrapeProfile(profileUrl);
      
      // Handle graceful degradation - return minimal data if scraping failed
      if (!html || html.trim().length === 0) {
        console.warn(`LinkedIn scraping failed for ${profileUrl}, returning minimal data`);
        return this.createFallbackPersonData(profileUrl);
      }
      
      return this.extractPersonFromProfile(html, profileUrl);
    } catch (error) {
      console.error('LinkedIn profile fetch error:', error);
      
      // Return fallback data instead of throwing
      if (error instanceof ScrapingError) {
        console.warn(`Returning fallback data for LinkedIn profile due to: ${error.message}`);
        return this.createFallbackPersonData(profileUrl);
      }
      
      throw error;
    }
  }

  /**
   * Create fallback person data when scraping fails
   */
  private createFallbackPersonData(profileUrl: string): Partial<Person> {
    const username = profileUrl.split('/in/')[1]?.split('/')[0] || 'unknown';
    
    return {
      name: username.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      socialPresence: {
        platforms: [{
          platform: 'linkedin',
          url: profileUrl,
          verified: false,
          profileData: {
            name: username,
            scrapingFailed: true,
            reason: 'Anti-scraping protection or access restrictions'
          }
        }]
      }
    };
  }

  protected buildProfileUrl(identifier: string): string {
    return `${this.config.baseUrl}/in/${identifier}`;
  }

  protected extractPersonFromProfile(html: string, url: string): Partial<Person> {
    const $ = cheerio.load(html);
    
    const name = this.extractor.extractSpecificData($, 'linkedin-name', url) || 
                 $('.text-heading-xlarge').first().text().trim();
    
    const title = this.extractor.extractSpecificData($, 'linkedin-title', url) ||
                  $('.text-body-medium.break-words').first().text().trim();
    
    const location = $('.text-body-small.inline.t-black--light.break-words').first().text().trim();
    const bio = $('.display-flex.ph5.pv3 .inline-show-more-text').first().text().trim();
    const profileImage = $('.pv-top-card-profile-picture__image').attr('src');

    // Extract experience
    const experience: WorkExperience[] = [];
    $('.pvs-list__paged-list-item .display-flex.flex-column.full-width').each((_, el) => {
      const jobTitle = $(el).find('.mr1.t-bold span').first().text().trim();
      const company = $(el).find('.t-14.t-normal span').first().text().trim();
      const duration = $(el).find('.t-14.t-normal.t-black--light span').first().text().trim();
      
      if (jobTitle && company) {
        experience.push({
          title: jobTitle,
          company: company,
          description: duration,
          startDate: undefined, // Would need more complex parsing
          endDate: undefined
        });
      }
    });

    // Extract skills
    const skills: string[] = [];
    $('.pvs-list__paged-list-item .visually-hidden').each((_, el) => {
      const skill = $(el).text().trim();
      if (skill && !skills.includes(skill)) {
        skills.push(skill);
      }
    });

    const platformProfile: PlatformProfile = {
      platform: 'linkedin',
      url: url,
      verified: $('.pv-member-badge').length > 0,
      profileData: {
        name,
        title,
        location,
        bio,
        profileImage
      }
    };

    return {
      name: name || 'Unknown',
      professionalInfo: {
        currentRole: title,
        experience: experience.length > 0 ? experience : undefined,
        skills: skills.length > 0 ? skills : undefined
      },
      personalInfo: {
        location: location || undefined
      },
      socialPresence: {
        platforms: [platformProfile]
      }
    };
  }
}

/**
 * GitHub Profile Scraper
 * Extracts GitHub profile data including repositories, contributions,
 * programming languages, and project information
 */
class GitHubAdapter extends BasePlatformAdapter {
  get platform(): string {
    return 'github';
  }

  constructor() {
    const config: PlatformScrapingConfig = {
      platform: 'github',
      baseUrl: 'https://github.com',
      profileUrlPattern: /^https:\/\/github\.com\/([^\/]+)$/,
      selectors: {
        name: { selector: '.p-name.vcard-fullname', required: true },
        bio: { selector: '.p-note.user-profile-bio', required: false },
        company: { selector: '.p-org', required: false },
        location: { selector: '.p-label', required: false },
        image: { selector: '.avatar.avatar-user', attribute: 'src', required: false },
        links: [
          { selector: '.Link--primary', attribute: 'href', required: false }
        ]
      },
      antiScrapingConfig: {
        userAgents: [
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        ],
        minDelay: 1000,
        maxDelay: 3000,
        maxConcurrent: 3,
        respectRobots: true,
        retryAttempts: 3,
        timeout: 10000
      }
    };
    super(config);
  }

  protected addPlatformSelectors(): void {
    this.extractor.addCustomSelectors('github-name', [
      { selector: '.p-name.vcard-fullname', required: true },
      { selector: '.p-nickname.vcard-username', required: false }
    ]);
    
    this.extractor.addCustomSelectors('github-repos', [
      { selector: '.repo-list-item h3 a', required: false }
    ]);
  }

  async searchPerson(query: string): Promise<PersonSearchResult[]> {
    try {
      const searchUrl = `${this.config.baseUrl}/search?q=${encodeURIComponent(query)}&type=users`;
      const html = await this.scrapeProfile(searchUrl);
      
      const $ = cheerio.load(html);
      const results: PersonSearchResult[] = [];
      
      $('.user-list-item').each((_, el) => {
        const username = $(el).find('.f4.text-normal a').text().trim();
        const name = $(el).find('.f4.text-normal a').attr('href')?.replace('/', '') || username;
        const bio = $(el).find('.text-gray.text-small').text().trim();
        const profileUrl = `${this.config.baseUrl}/${username}`;
        
        if (username) {
          results.push({
            id: `github-${username}`,
            name: name,
            profession: 'Developer', // GitHub users are typically developers
            primarySource: 'github',
            confidence: 0.8,
            previewData: {
              title: bio || 'Developer',
              company: undefined,
              location: undefined,
              platforms: ['github']
            }
          });
        }
      });
      
      return results.slice(0, 10); // Limit to top 10 results
      
    } catch (error) {
      console.error('GitHub search error:', error);
      return [];
    }
  }

  async fetchPersonData(profileUrl: string): Promise<Partial<Person>> {
    try {
      const html = await this.scrapeProfile(profileUrl);
      
      // Handle graceful degradation
      if (!html || html.trim().length === 0) {
        console.warn(`GitHub scraping failed for ${profileUrl}, returning minimal data`);
        return this.createFallbackPersonData(profileUrl);
      }
      
      return this.extractPersonFromProfile(html, profileUrl);
    } catch (error) {
      console.error('GitHub profile fetch error:', error);
      
      if (error instanceof ScrapingError) {
        console.warn(`Returning fallback data for GitHub profile due to: ${error.message}`);
        return this.createFallbackPersonData(profileUrl);
      }
      
      throw error;
    }
  }

  /**
   * Create fallback person data when scraping fails
   */
  private createFallbackPersonData(profileUrl: string): Partial<Person> {
    const username = profileUrl.split('/').pop() || 'unknown';
    
    return {
      name: username,
      professionalInfo: {
        skills: ['Developer'] // GitHub users are typically developers
      },
      socialPresence: {
        platforms: [{
          platform: 'github',
          username: username,
          url: profileUrl,
          verified: false,
          profileData: {
            name: username,
            scrapingFailed: true,
            reason: 'Anti-scraping protection or access restrictions'
          }
        }]
      }
    };
  }

  protected buildProfileUrl(identifier: string): string {
    return `${this.config.baseUrl}/${identifier}`;
  }

  protected extractPersonFromProfile(html: string, url: string): Partial<Person> {
    const $ = cheerio.load(html);
    
    const name = $('.p-name.vcard-fullname').text().trim() || 
                 $('.p-nickname.vcard-username').text().trim();
    const bio = $('.p-note.user-profile-bio').text().trim();
    const company = $('.p-org').text().trim();
    const location = $('.p-label').text().trim();
    const profileImage = $('.avatar.avatar-user').attr('src');
    const username = url.split('/').pop() || '';

    // Extract repositories as projects
    const projects: Project[] = [];
    $('.repo-list-item').each((_, el) => {
      const repoName = $(el).find('h3 a').text().trim();
      const repoDescription = $(el).find('p.repo-list-description').text().trim();
      const repoUrl = $(el).find('h3 a').attr('href');
      const language = $(el).find('[itemprop="programmingLanguage"]').text().trim();
      
      if (repoName && repoUrl) {
        projects.push({
          name: repoName,
          description: repoDescription || undefined,
          url: `${this.config.baseUrl}${repoUrl}`,
          technologies: language ? [language] : undefined
        });
      }
    });

    // Extract programming languages
    const languages: string[] = [];
    $('.BorderGrid-cell .text-small .color-fg-default').each((_, el) => {
      const lang = $(el).text().trim();
      if (lang && !languages.includes(lang)) {
        languages.push(lang);
      }
    });

    const platformProfile: PlatformProfile = {
      platform: 'github',
      username: username,
      url: url,
      verified: $('.octicon-verified').length > 0,
      profileData: {
        name,
        bio,
        company,
        location,
        profileImage,
        publicRepos: projects.length
      }
    };

    return {
      name: name || username || 'Unknown',
      professionalInfo: {
        company: company || undefined,
        skills: languages.length > 0 ? languages : undefined
      },
      personalInfo: {
        location: location || undefined
      },
      socialPresence: {
        platforms: [platformProfile]
      },
      projects: projects.length > 0 ? projects : undefined
    };
  }
}

/**
 * Google Scholar Profile Scraper
 * Extracts academic profile data including publications, citations,
 * research interests, and academic affiliations
 */
class GoogleScholarAdapter extends BasePlatformAdapter {
  get platform(): string {
    return 'google-scholar';
  }

  constructor() {
    const config: PlatformScrapingConfig = {
      platform: 'google-scholar',
      baseUrl: 'https://scholar.google.com',
      profileUrlPattern: /^https:\/\/scholar\.google\.com\/citations\?user=([^&]+)/,
      selectors: {
        name: { selector: '#gsc_prf_in', required: true },
        title: { selector: '.gsc_prf_il', required: false },
        company: { selector: '#gsc_prf_i .gsc_prf_il', required: false },
        bio: { selector: '#gsc_prf_int', required: false },
        image: { selector: '#gsc_prf_pup-img', attribute: 'src', required: false }
      },
      antiScrapingConfig: {
        userAgents: [
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        ],
        minDelay: 2000,
        maxDelay: 4000,
        maxConcurrent: 2,
        respectRobots: true,
        retryAttempts: 3,
        timeout: 15000
      }
    };
    super(config);
  }

  protected addPlatformSelectors(): void {
    this.extractor.addCustomSelectors('scholar-name', [
      { selector: '#gsc_prf_in', required: true }
    ]);
    
    this.extractor.addCustomSelectors('scholar-publications', [
      { selector: '.gsc_a_tr .gsc_a_t a', required: false }
    ]);
  }

  async searchPerson(query: string): Promise<PersonSearchResult[]> {
    try {
      const searchUrl = `${this.config.baseUrl}/citations?view_op=search_authors&mauthors=${encodeURIComponent(query)}`;
      const html = await this.scrapeProfile(searchUrl);
      
      const $ = cheerio.load(html);
      const results: PersonSearchResult[] = [];
      
      $('.gs_ai_chpr').each((_, el) => {
        const name = $(el).find('.gs_ai_name a').text().trim();
        const affiliation = $(el).find('.gs_ai_aff').text().trim();
        const interests = $(el).find('.gs_ai_int').text().trim();
        const profileUrl = $(el).find('.gs_ai_name a').attr('href');
        
        if (name && profileUrl) {
          const fullUrl = `${this.config.baseUrl}${profileUrl}`;
          results.push({
            id: `scholar-${name.replace(/\s+/g, '-').toLowerCase()}`,
            name: name,
            profession: 'Academic/Researcher',
            primarySource: 'google-scholar',
            confidence: 0.85,
            previewData: {
              title: affiliation || 'Researcher',
              company: affiliation,
              location: undefined,
              platforms: ['google-scholar']
            }
          });
        }
      });
      
      return results.slice(0, 10);
      
    } catch (error) {
      console.error('Google Scholar search error:', error);
      return [];
    }
  }

  async fetchPersonData(profileUrl: string): Promise<Partial<Person>> {
    try {
      const html = await this.scrapeProfile(profileUrl);
      
      // Handle graceful degradation
      if (!html || html.trim().length === 0) {
        console.warn(`Google Scholar scraping failed for ${profileUrl}, returning minimal data`);
        return this.createFallbackPersonData(profileUrl);
      }
      
      return this.extractPersonFromProfile(html, profileUrl);
    } catch (error) {
      console.error('Google Scholar profile fetch error:', error);
      
      if (error instanceof ScrapingError) {
        console.warn(`Returning fallback data for Google Scholar profile due to: ${error.message}`);
        return this.createFallbackPersonData(profileUrl);
      }
      
      throw error;
    }
  }

  /**
   * Create fallback person data when scraping fails
   */
  private createFallbackPersonData(profileUrl: string): Partial<Person> {
    const userId = profileUrl.match(/user=([^&]+)/)?.[1] || 'unknown';
    
    return {
      name: 'Academic Researcher',
      professionalInfo: {
        industry: 'Academia/Research'
      },
      socialPresence: {
        platforms: [{
          platform: 'google-scholar',
          url: profileUrl,
          verified: false,
          profileData: {
            userId: userId,
            scrapingFailed: true,
            reason: 'Anti-scraping protection or access restrictions'
          }
        }]
      }
    };
  }

  protected buildProfileUrl(identifier: string): string {
    return `${this.config.baseUrl}/citations?user=${identifier}`;
  }

  protected extractPersonFromProfile(html: string, url: string): Partial<Person> {
    const $ = cheerio.load(html);
    
    const name = $('#gsc_prf_in').text().trim();
    const affiliation = $('#gsc_prf_i .gsc_prf_il').first().text().trim();
    const interests = $('#gsc_prf_int').text().trim();
    const profileImage = $('#gsc_prf_pup-img').attr('src');

    // Extract publications
    const publications: Publication[] = [];
    $('.gsc_a_tr').each((_, el) => {
      const title = $(el).find('.gsc_a_t a').text().trim();
      const authors = $(el).find('.gs_gray').first().text().trim();
      const journal = $(el).find('.gs_gray').eq(1).text().trim();
      const year = $(el).find('.gsc_a_y').text().trim();
      const citationUrl = $(el).find('.gsc_a_t a').attr('href');
      
      if (title) {
        publications.push({
          title: title,
          authors: authors ? authors.split(',').map(a => a.trim()) : [],
          journal: journal || undefined,
          year: year ? parseInt(year) : undefined,
          url: citationUrl ? `${this.config.baseUrl}${citationUrl}` : undefined
        });
      }
    });

    // Extract research interests as skills
    const skills = interests ? interests.split(',').map(s => s.trim()) : [];

    const platformProfile: PlatformProfile = {
      platform: 'google-scholar',
      url: url,
      verified: false, // Google Scholar doesn't have verification badges
      profileData: {
        name,
        affiliation,
        interests,
        profileImage,
        publicationCount: publications.length
      }
    };

    return {
      name: name || 'Unknown',
      professionalInfo: {
        company: affiliation || undefined,
        skills: skills.length > 0 ? skills : undefined,
        industry: 'Academia/Research'
      },
      socialPresence: {
        platforms: [platformProfile]
      },
      publications: publications.length > 0 ? publications : undefined
    };
  }
}

/**
 * GeeksforGeeks Profile Scraper
 * Extracts GeeksforGeeks profile data including coding achievements,
 * articles, problem-solving statistics, and technical skills
 */
class GeeksforGeeksAdapter extends BasePlatformAdapter {
  get platform(): string {
    return 'geeksforgeeks';
  }

  constructor() {
    const config: PlatformScrapingConfig = {
      platform: 'geeksforgeeks',
      baseUrl: 'https://auth.geeksforgeeks.org',
      profileUrlPattern: /^https:\/\/auth\.geeksforgeeks\.org\/user\/([^\/]+)/,
      selectors: {
        name: { selector: '.profile_name', required: true },
        bio: { selector: '.profile_details .profile_about', required: false },
        image: { selector: '.profile_pic img', attribute: 'src', required: false },
        skills: { selector: '.skill-tag', required: false }
      },
      antiScrapingConfig: {
        userAgents: [
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        ],
        minDelay: 1500,
        maxDelay: 3000,
        maxConcurrent: 3,
        respectRobots: true,
        retryAttempts: 3,
        timeout: 12000
      }
    };
    super(config);
  }

  protected addPlatformSelectors(): void {
    this.extractor.addCustomSelectors('gfg-name', [
      { selector: '.profile_name', required: true },
      { selector: '.userName', required: false }
    ]);
    
    this.extractor.addCustomSelectors('gfg-stats', [
      { selector: '.score_card_value', required: false }
    ]);
  }

  async searchPerson(query: string): Promise<PersonSearchResult[]> {
    try {
      // GeeksforGeeks doesn't have a public search API
      // This would require more advanced scraping or API access
      console.warn('GeeksforGeeks search not implemented - requires direct profile URLs');
      return [];
      
    } catch (error) {
      console.error('GeeksforGeeks search error:', error);
      return [];
    }
  }

  async fetchPersonData(profileUrl: string): Promise<Partial<Person>> {
    try {
      const html = await this.scrapeProfile(profileUrl);
      
      // Handle graceful degradation
      if (!html || html.trim().length === 0) {
        console.warn(`GeeksforGeeks scraping failed for ${profileUrl}, returning minimal data`);
        return this.createFallbackPersonData(profileUrl);
      }
      
      return this.extractPersonFromProfile(html, profileUrl);
    } catch (error) {
      console.error('GeeksforGeeks profile fetch error:', error);
      
      if (error instanceof ScrapingError) {
        console.warn(`Returning fallback data for GeeksforGeeks profile due to: ${error.message}`);
        return this.createFallbackPersonData(profileUrl);
      }
      
      throw error;
    }
  }

  /**
   * Create fallback person data when scraping fails
   */
  private createFallbackPersonData(profileUrl: string): Partial<Person> {
    const username = profileUrl.split('/').pop() || 'unknown';
    
    return {
      name: username,
      professionalInfo: {
        industry: 'Technology/Software Development'
      },
      socialPresence: {
        platforms: [{
          platform: 'geeksforgeeks',
          username: username,
          url: profileUrl,
          verified: false,
          profileData: {
            name: username,
            scrapingFailed: true,
            reason: 'Anti-scraping protection or access restrictions'
          }
        }]
      }
    };
  }

  protected buildProfileUrl(identifier: string): string {
    return `${this.config.baseUrl}/user/${identifier}`;
  }

  protected extractPersonFromProfile(html: string, url: string): Partial<Person> {
    const $ = cheerio.load(html);
    
    const name = $('.profile_name').text().trim() || $('.userName').text().trim();
    const bio = $('.profile_details .profile_about').text().trim();
    const profileImage = $('.profile_pic img').attr('src');
    const username = url.split('/').pop() || '';

    // Extract coding statistics as achievements
    const achievements: Achievement[] = [];
    $('.score_card').each((_, el) => {
      const title = $(el).find('.score_card_name').text().trim();
      const value = $(el).find('.score_card_value').text().trim();
      
      if (title && value) {
        achievements.push({
          title: `${title}: ${value}`,
          description: `GeeksforGeeks ${title}`,
          category: 'coding',
          source: 'geeksforgeeks'
        });
      }
    });

    // Extract skills/technologies
    const skills: string[] = [];
    $('.skill-tag').each((_, el) => {
      const skill = $(el).text().trim();
      if (skill && !skills.includes(skill)) {
        skills.push(skill);
      }
    });

    // Extract articles as achievements
    $('.article-card').each((_, el) => {
      const articleTitle = $(el).find('.article-title').text().trim();
      const articleUrl = $(el).find('a').attr('href');
      
      if (articleTitle) {
        achievements.push({
          title: `Published: ${articleTitle}`,
          description: 'Technical article on GeeksforGeeks',
          category: 'publication',
          source: 'geeksforgeeks'
        });
      }
    });

    const platformProfile: PlatformProfile = {
      platform: 'geeksforgeeks',
      username: username,
      url: url,
      verified: false,
      profileData: {
        name,
        bio,
        profileImage,
        codingScore: $('.overall_score .score_card_value').text().trim(),
        articlesCount: $('.article-card').length
      }
    };

    return {
      name: name || username || 'Unknown',
      professionalInfo: {
        skills: skills.length > 0 ? skills : undefined,
        industry: 'Technology/Software Development'
      },
      socialPresence: {
        platforms: [platformProfile]
      },
      achievements: achievements.length > 0 ? achievements : undefined
    };
  }
}

/**
 * Platform Adapter Factory
 * Creates and manages platform-specific adapters
 */
export class PlatformAdapterFactory {
  private static adapters: Map<string, BasePlatformAdapter> = new Map();

  static getAdapter(platform: string): BasePlatformAdapter | null {
    if (!this.adapters.has(platform)) {
      switch (platform.toLowerCase()) {
        case 'linkedin':
          this.adapters.set(platform, new LinkedInAdapter());
          break;
        case 'github':
          this.adapters.set(platform, new GitHubAdapter());
          break;
        case 'google-scholar':
        case 'scholar':
          this.adapters.set(platform, new GoogleScholarAdapter());
          break;
        case 'geeksforgeeks':
        case 'gfg':
          this.adapters.set(platform, new GeeksforGeeksAdapter());
          break;
        default:
          return null;
      }
    }
    
    return this.adapters.get(platform) || null;
  }

  static getAllAdapters(): BasePlatformAdapter[] {
    return [
      this.getAdapter('linkedin'),
      this.getAdapter('github'),
      this.getAdapter('google-scholar'),
      this.getAdapter('geeksforgeeks')
    ].filter(Boolean) as BasePlatformAdapter[];
  }

  static getAvailablePlatforms(): string[] {
    return ['linkedin', 'github', 'google-scholar', 'geeksforgeeks'];
  }

  static isSupported(platform: string): boolean {
    return this.getAvailablePlatforms().includes(platform.toLowerCase());
  }
}

// Export individual adapters and factory
export {
  BasePlatformAdapter,
  LinkedInAdapter,
  GitHubAdapter,
  GoogleScholarAdapter,
  GeeksforGeeksAdapter
};