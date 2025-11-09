import { z } from 'zod';
import { ProcessedSearchResult, GoogleSearchItem } from './google-search-api';

// ============================================================================
// Search Result Processing Pipeline
// ============================================================================

// Enhanced metadata schemas
export const MetadataExtractionSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  author: z.string().optional(),
  publishDate: z.string().optional(),
  lastModified: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  language: z.string().optional(),
  contentType: z.string().optional(),
  socialMetadata: z.object({
    ogTitle: z.string().optional(),
    ogDescription: z.string().optional(),
    ogImage: z.string().optional(),
    twitterCard: z.string().optional(),
    twitterTitle: z.string().optional(),
    twitterDescription: z.string().optional(),
  }).optional(),
  structuredData: z.record(z.any()).optional(),
});

export const URLValidationResultSchema = z.object({
  isValid: z.boolean(),
  isAccessible: z.boolean(),
  statusCode: z.number().optional(),
  redirectUrl: z.string().optional(),
  contentType: z.string().optional(),
  contentLength: z.number().optional(),
  lastModified: z.string().optional(),
  robotsAllowed: z.boolean(),
  securityFlags: z.object({
    isHttps: z.boolean(),
    hasValidCertificate: z.boolean(),
    isSuspicious: z.boolean(),
  }),
});

export const RelevanceFactorsSchema = z.object({
  nameMatchScore: z.number().min(0).max(1),
  contextMatchScore: z.number().min(0).max(1),
  platformRelevanceScore: z.number().min(0).max(1),
  contentQualityScore: z.number().min(0).max(1),
  freshnessScore: z.number().min(0).max(1),
  authorityScore: z.number().min(0).max(1),
});

export const ProcessingResultSchema = z.object({
  originalResult: z.any(),
  extractedMetadata: MetadataExtractionSchema,
  urlValidation: URLValidationResultSchema,
  relevanceFactors: RelevanceFactorsSchema,
  finalScore: z.number().min(0).max(1),
  processingTimestamp: z.date(),
  processingErrors: z.array(z.string()).optional(),
});

// TypeScript Interfaces
export type MetadataExtraction = z.infer<typeof MetadataExtractionSchema>;
export type URLValidationResult = z.infer<typeof URLValidationResultSchema>;
export type RelevanceFactors = z.infer<typeof RelevanceFactorsSchema>;
export type ProcessingResult = z.infer<typeof ProcessingResultSchema>;

export class SearchResultProcessor {
  private readonly userAgent = 'PersonSearchBot/1.0 (+https://example.com/bot)';
  private readonly requestTimeout = 5000; // 5 seconds
  private readonly maxRedirects = 3;

  /**
   * Process a batch of search results
   */
  async processBatch(
    results: ProcessedSearchResult[],
    personName: string,
    context?: string
  ): Promise<ProcessingResult[]> {
    const processingPromises = results.map(result => 
      this.processResult(result, personName, context)
    );

    // Process in parallel but handle individual failures
    const processedResults = await Promise.allSettled(processingPromises);
    
    return processedResults
      .filter((result): result is PromiseFulfilledResult<ProcessingResult> => 
        result.status === 'fulfilled'
      )
      .map(result => result.value)
      .sort((a, b) => b.finalScore - a.finalScore);
  }

  /**
   * Process individual search result
   */
  async processResult(
    result: ProcessedSearchResult,
    personName: string,
    context?: string
  ): Promise<ProcessingResult> {
    const processingErrors: string[] = [];
    
    try {
      // Extract metadata
      const extractedMetadata = await this.extractMetadata(result);
      
      // Validate URL
      const urlValidation = await this.validateURL(result.url);
      
      // Calculate relevance factors
      const relevanceFactors = this.calculateRelevanceFactors(
        result,
        extractedMetadata,
        personName,
        context
      );
      
      // Calculate final score
      const finalScore = this.calculateFinalScore(relevanceFactors, urlValidation);

      return {
        originalResult: result,
        extractedMetadata,
        urlValidation,
        relevanceFactors,
        finalScore,
        processingTimestamp: new Date(),
        processingErrors: processingErrors.length > 0 ? processingErrors : undefined,
      };
    } catch (error) {
      processingErrors.push(`Processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      
      // Return minimal processing result on error
      return {
        originalResult: result,
        extractedMetadata: {
          title: result.title,
          description: result.snippet,
        },
        urlValidation: {
          isValid: false,
          isAccessible: false,
          robotsAllowed: false,
          securityFlags: {
            isHttps: result.url.startsWith('https://'),
            hasValidCertificate: false,
            isSuspicious: false,
          },
        },
        relevanceFactors: {
          nameMatchScore: result.relevanceScore,
          contextMatchScore: 0,
          platformRelevanceScore: result.credibilityScore,
          contentQualityScore: 0,
          freshnessScore: 0,
          authorityScore: result.credibilityScore,
        },
        finalScore: result.relevanceScore * 0.5, // Penalize failed processing
        processingTimestamp: new Date(),
        processingErrors,
      };
    }
  }

  /**
   * Extract comprehensive metadata from search result
   */
  private async extractMetadata(result: ProcessedSearchResult): Promise<MetadataExtraction> {
    const metadata: MetadataExtraction = {
      title: result.title,
      description: result.snippet,
    };

    // Extract from existing extracted data if available
    if (result.extractedData) {
      this.enrichMetadataFromExtractedData(metadata, result.extractedData);
    }

    // Try to fetch additional metadata from the page
    try {
      const additionalMetadata = await this.fetchPageMetadata(result.url);
      Object.assign(metadata, additionalMetadata);
    } catch (error) {
      // Metadata fetching failed, continue with basic metadata
      console.warn(`Failed to fetch metadata for ${result.url}:`, error);
    }

    return metadata;
  }

  /**
   * Enrich metadata from already extracted data
   */
  private enrichMetadataFromExtractedData(
    metadata: MetadataExtraction,
    extractedData: Record<string, any>
  ): void {
    // Extract from metatags
    if (extractedData.metatags && Array.isArray(extractedData.metatags)) {
      const metatag = extractedData.metatags[0];
      if (metatag) {
        metadata.author = metatag.author || metatag['article:author'];
        metadata.publishDate = metatag['article:published_time'] || metatag.pubdate;
        metadata.lastModified = metatag['article:modified_time'] || metatag.lastmod;
        metadata.keywords = metatag.keywords ? metatag.keywords.split(',').map((k: string) => k.trim()) : undefined;
        metadata.language = metatag.lang || metatag['og:locale'];
        
        // Social metadata
        metadata.socialMetadata = {
          ogTitle: metatag['og:title'],
          ogDescription: metatag['og:description'],
          ogImage: metatag['og:image'],
          twitterCard: metatag['twitter:card'],
          twitterTitle: metatag['twitter:title'],
          twitterDescription: metatag['twitter:description'],
        };
      }
    }

    // Extract structured data
    if (extractedData.person || extractedData.organization) {
      metadata.structuredData = {
        person: extractedData.person,
        organization: extractedData.organization,
      };
    }
  }

  /**
   * Fetch additional metadata from page headers
   */
  private async fetchPageMetadata(url: string): Promise<Partial<MetadataExtraction>> {
    try {
      const response = await fetch(url, {
        method: 'HEAD',
        headers: {
          'User-Agent': this.userAgent,
        },
        signal: AbortSignal.timeout(this.requestTimeout),
      });

      const metadata: Partial<MetadataExtraction> = {};
      
      metadata.contentType = response.headers.get('content-type') || undefined;
      metadata.lastModified = response.headers.get('last-modified') || undefined;
      
      return metadata;
    } catch (error) {
      // Return empty metadata on error
      return {};
    }
  }

  /**
   * Validate URL accessibility and security
   */
  private async validateURL(url: string): Promise<URLValidationResult> {
    const validation: URLValidationResult = {
      isValid: this.isValidURL(url),
      isAccessible: false,
      robotsAllowed: false,
      securityFlags: {
        isHttps: url.startsWith('https://'),
        hasValidCertificate: false,
        isSuspicious: this.isSuspiciousURL(url),
      },
    };

    if (!validation.isValid) {
      return validation;
    }

    try {
      // Check accessibility
      const response = await fetch(url, {
        method: 'HEAD',
        headers: {
          'User-Agent': this.userAgent,
        },
        signal: AbortSignal.timeout(this.requestTimeout),
        redirect: 'manual',
      });

      validation.statusCode = response.status;
      validation.isAccessible = response.status >= 200 && response.status < 400;
      validation.contentType = response.headers.get('content-type') || undefined;
      validation.contentLength = parseInt(response.headers.get('content-length') || '0') || undefined;
      validation.lastModified = response.headers.get('last-modified') || undefined;

      // Handle redirects
      if (response.status >= 300 && response.status < 400) {
        validation.redirectUrl = response.headers.get('location') || undefined;
      }

      // Check robots.txt (simplified check)
      validation.robotsAllowed = await this.checkRobotsAllowed(url);

      // Check HTTPS certificate (simplified)
      if (validation.securityFlags.isHttps) {
        validation.securityFlags.hasValidCertificate = validation.isAccessible;
      }

    } catch (error) {
      // URL is not accessible
      validation.isAccessible = false;
    }

    return validation;
  }

  /**
   * Check if URL is valid
   */
  private isValidURL(url: string): boolean {
    try {
      const urlObj = new URL(url);
      return ['http:', 'https:'].includes(urlObj.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Check if URL appears suspicious
   */
  private isSuspiciousURL(url: string): boolean {
    const suspiciousPatterns = [
      /bit\.ly|tinyurl|t\.co/, // URL shorteners
      /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/, // IP addresses
      /[0-9]{10,}/, // Long numeric strings
      /malware|phishing|spam/i, // Suspicious keywords
    ];

    return suspiciousPatterns.some(pattern => pattern.test(url));
  }

  /**
   * Check robots.txt (simplified implementation)
   */
  private async checkRobotsAllowed(url: string): Promise<boolean> {
    try {
      const urlObj = new URL(url);
      const robotsUrl = `${urlObj.protocol}//${urlObj.host}/robots.txt`;
      
      const response = await fetch(robotsUrl, {
        headers: {
          'User-Agent': this.userAgent,
        },
        signal: AbortSignal.timeout(this.requestTimeout),
      });

      if (!response.ok) {
        return true; // No robots.txt means allowed
      }

      const robotsText = await response.text();
      
      // Simple robots.txt parsing (for production, use a proper parser)
      const lines = robotsText.split('\n');
      let userAgentMatch = false;
      
      for (const line of lines) {
        const trimmed = line.trim().toLowerCase();
        
        if (trimmed.startsWith('user-agent:')) {
          const agent = trimmed.split(':')[1].trim();
          userAgentMatch = agent === '*' || agent.includes('personsearchbot');
        }
        
        if (userAgentMatch && trimmed.startsWith('disallow:')) {
          const disallowPath = trimmed.split(':')[1].trim();
          if (disallowPath === '/' || urlObj.pathname.startsWith(disallowPath)) {
            return false;
          }
        }
      }
      
      return true;
    } catch {
      return true; // Default to allowed if robots.txt check fails
    }
  }

  /**
   * Calculate detailed relevance factors
   */
  private calculateRelevanceFactors(
    result: ProcessedSearchResult,
    metadata: MetadataExtraction,
    personName: string,
    context?: string
  ): RelevanceFactors {
    const nameWords = personName.toLowerCase().split(' ');
    const contextWords = context ? context.toLowerCase().split(' ') : [];

    // Name match score
    const nameMatchScore = this.calculateNameMatchScore(result, metadata, nameWords);

    // Context match score
    const contextMatchScore = contextWords.length > 0 
      ? this.calculateContextMatchScore(result, metadata, contextWords)
      : 0.5; // Neutral score if no context

    // Platform relevance score
    const platformRelevanceScore = this.calculatePlatformRelevanceScore(result);

    // Content quality score
    const contentQualityScore = this.calculateContentQualityScore(metadata);

    // Freshness score
    const freshnessScore = this.calculateFreshnessScore(metadata);

    // Authority score
    const authorityScore = this.calculateAuthorityScore(result, metadata);

    return {
      nameMatchScore,
      contextMatchScore,
      platformRelevanceScore,
      contentQualityScore,
      freshnessScore,
      authorityScore,
    };
  }

  /**
   * Calculate name match score
   */
  private calculateNameMatchScore(
    result: ProcessedSearchResult,
    metadata: MetadataExtraction,
    nameWords: string[]
  ): number {
    let score = 0;
    const totalWords = nameWords.length;

    // Check title
    const titleMatches = nameWords.filter(word => 
      metadata.title.toLowerCase().includes(word)
    ).length;
    score += (titleMatches / totalWords) * 0.4;

    // Check description/snippet
    const descMatches = nameWords.filter(word => 
      (metadata.description || '').toLowerCase().includes(word)
    ).length;
    score += (descMatches / totalWords) * 0.3;

    // Check URL
    const urlMatches = nameWords.filter(word => 
      result.url.toLowerCase().includes(word)
    ).length;
    score += (urlMatches / totalWords) * 0.2;

    // Check author field
    if (metadata.author) {
      const authorMatches = nameWords.filter(word => 
        metadata.author!.toLowerCase().includes(word)
      ).length;
      score += (authorMatches / totalWords) * 0.1;
    }

    return Math.min(score, 1);
  }

  /**
   * Calculate context match score
   */
  private calculateContextMatchScore(
    result: ProcessedSearchResult,
    metadata: MetadataExtraction,
    contextWords: string[]
  ): number {
    let score = 0;
    const totalWords = contextWords.length;

    const textToCheck = [
      metadata.title,
      metadata.description || '',
      result.snippet,
      ...(metadata.keywords || []),
    ].join(' ').toLowerCase();

    const matches = contextWords.filter(word => textToCheck.includes(word)).length;
    score = matches / totalWords;

    return Math.min(score, 1);
  }

  /**
   * Calculate platform relevance score
   */
  private calculatePlatformRelevanceScore(result: ProcessedSearchResult): number {
    // Use existing credibility score as base
    let score = result.credibilityScore;

    // Boost for professional platforms
    const professionalPlatforms = ['linkedin', 'github', 'scholar.google', 'researchgate'];
    if (professionalPlatforms.some(platform => result.domain.includes(platform))) {
      score = Math.min(score + 0.1, 1);
    }

    return score;
  }

  /**
   * Calculate content quality score
   */
  private calculateContentQualityScore(metadata: MetadataExtraction): number {
    let score = 0.5; // Base score

    // Boost for structured data
    if (metadata.structuredData) {
      score += 0.2;
    }

    // Boost for social metadata
    if (metadata.socialMetadata?.ogTitle || metadata.socialMetadata?.ogDescription) {
      score += 0.1;
    }

    // Boost for author information
    if (metadata.author) {
      score += 0.1;
    }

    // Boost for keywords
    if (metadata.keywords && metadata.keywords.length > 0) {
      score += 0.1;
    }

    return Math.min(score, 1);
  }

  /**
   * Calculate freshness score
   */
  private calculateFreshnessScore(metadata: MetadataExtraction): number {
    const now = new Date();
    let referenceDate: Date | null = null;

    // Try to get the most recent date
    if (metadata.lastModified) {
      referenceDate = new Date(metadata.lastModified);
    } else if (metadata.publishDate) {
      referenceDate = new Date(metadata.publishDate);
    }

    if (!referenceDate || isNaN(referenceDate.getTime())) {
      return 0.5; // Neutral score if no date available
    }

    // Calculate age in days
    const ageInDays = (now.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24);

    // Fresher content gets higher score
    if (ageInDays <= 30) return 1.0;      // Very fresh
    if (ageInDays <= 90) return 0.8;      // Fresh
    if (ageInDays <= 365) return 0.6;     // Recent
    if (ageInDays <= 1095) return 0.4;    // Somewhat old
    return 0.2;                           // Old
  }

  /**
   * Calculate authority score
   */
  private calculateAuthorityScore(
    result: ProcessedSearchResult,
    metadata: MetadataExtraction
  ): number {
    let score = result.credibilityScore; // Base on domain credibility

    // Boost for verified authors
    if (metadata.author) {
      score = Math.min(score + 0.1, 1);
    }

    // Boost for structured data (indicates well-maintained site)
    if (metadata.structuredData) {
      score = Math.min(score + 0.1, 1);
    }

    return score;
  }

  /**
   * Calculate final weighted score
   */
  private calculateFinalScore(
    factors: RelevanceFactors,
    validation: URLValidationResult
  ): number {
    // Weighted combination of factors
    const weights = {
      nameMatch: 0.25,
      contextMatch: 0.15,
      platformRelevance: 0.20,
      contentQuality: 0.15,
      freshness: 0.10,
      authority: 0.15,
    };

    let score = 
      factors.nameMatchScore * weights.nameMatch +
      factors.contextMatchScore * weights.contextMatch +
      factors.platformRelevanceScore * weights.platformRelevance +
      factors.contentQualityScore * weights.contentQuality +
      factors.freshnessScore * weights.freshness +
      factors.authorityScore * weights.authority;

    // Apply penalties
    if (!validation.isAccessible) {
      score *= 0.5; // Heavy penalty for inaccessible URLs
    }

    if (!validation.robotsAllowed) {
      score *= 0.7; // Penalty for robots.txt disallowed
    }

    if (validation.securityFlags.isSuspicious) {
      score *= 0.3; // Heavy penalty for suspicious URLs
    }

    if (!validation.securityFlags.isHttps) {
      score *= 0.9; // Small penalty for non-HTTPS
    }

    return Math.max(0, Math.min(1, score));
  }

  /**
   * Filter results based on minimum quality thresholds
   */
  filterResults(
    results: ProcessingResult[],
    minScore: number = 0.3,
    maxResults: number = 50
  ): ProcessingResult[] {
    return results
      .filter(result => result.finalScore >= minScore)
      .slice(0, maxResults);
  }

  /**
   * Get processing statistics
   */
  getProcessingStats(results: ProcessingResult[]): {
    totalProcessed: number;
    averageScore: number;
    accessibleCount: number;
    errorCount: number;
    topDomains: Array<{ domain: string; count: number }>;
  } {
    const totalProcessed = results.length;
    const averageScore = results.reduce((sum, r) => sum + r.finalScore, 0) / totalProcessed;
    const accessibleCount = results.filter(r => r.urlValidation.isAccessible).length;
    const errorCount = results.filter(r => r.processingErrors && r.processingErrors.length > 0).length;

    // Count domains
    const domainCounts = new Map<string, number>();
    results.forEach(result => {
      const domain = new URL(result.originalResult.url).hostname;
      domainCounts.set(domain, (domainCounts.get(domain) || 0) + 1);
    });

    const topDomains = Array.from(domainCounts.entries())
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalProcessed,
      averageScore,
      accessibleCount,
      errorCount,
      topDomains,
    };
  }
}

/**
 * Factory function to create search result processor
 */
export function createSearchResultProcessor(): SearchResultProcessor {
  return new SearchResultProcessor();
}