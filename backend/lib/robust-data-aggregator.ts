/**
 * Robust Data Aggregation Service
 * 
 * Professional service for aggregating person data from multiple sources
 * with proper error handling, fallbacks, and duplicate prevention.
 */

import { AggregatedPersonData, PersonSearchResult } from './person-search-types';
import { ProfessionalScraper } from './professional-scraper';
import { GeminiAIService } from './gemini-ai-service';

export interface AggregationConfig {
  maxSources: number;
  timeoutMs: number;
  enableAI: boolean;
  fallbackToBasicData: boolean;
}

export interface AggregationResult {
  success: boolean;
  data?: AggregatedPersonData;
  errors: string[];
  sourcesProcessed: number;
  processingTime: number;
}

export class RobustDataAggregator {
  private scraper: ProfessionalScraper;
  private aiService: GeminiAIService;
  private config: AggregationConfig;

  constructor(config?: Partial<AggregationConfig>) {
    this.scraper = new ProfessionalScraper();
    this.aiService = new GeminiAIService();
    this.config = {
      maxSources: 5,
      timeoutMs: 60000,
      enableAI: true,
      fallbackToBasicData: true,
      ...config
    };
  }

  /**
   * Aggregate person data from search results
   */
  async aggregatePersonData(
    personName: string,
    searchResults: PersonSearchResult[]
  ): Promise<AggregationResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    let sourcesProcessed = 0;

    try {
      console.log(`Starting data aggregation for: ${personName}`);

      // Filter and prioritize sources
      const prioritizedSources = this.prioritizeSources(searchResults);
      const selectedSources = prioritizedSources.slice(0, this.config.maxSources);

      console.log(`Processing ${selectedSources.length} prioritized sources`);

      // Collect data from sources with timeout
      const sourceDataPromises = selectedSources.map(source => 
        this.collectSourceData(source).catch(error => {
          errors.push(`Source ${source.primarySource}: ${error.message}`);
          return null;
        })
      );

      // Wait for all sources with timeout
      const sourceDataResults = await Promise.allSettled(
        sourceDataPromises.map(promise => 
          this.withTimeout(promise, this.config.timeoutMs / selectedSources.length)
        )
      );

      // Process successful results
      const validSourceData = sourceDataResults
        .filter((result): result is PromiseFulfilledResult<any> => 
          result.status === 'fulfilled' && result.value !== null
        )
        .map(result => result.value);

      sourcesProcessed = validSourceData.length;

      if (validSourceData.length === 0) {
        if (this.config.fallbackToBasicData) {
          return this.createFallbackResult(personName, searchResults, errors, startTime);
        } else {
          throw new Error('No valid data sources available');
        }
      }

      // Merge data from all sources
      const mergedData = this.mergeSourceData(validSourceData);

      // Enhance with AI if enabled
      let finalData = mergedData;
      if (this.config.enableAI && validSourceData.length > 0) {
        try {
          finalData = await this.enhanceWithAI(personName, mergedData, validSourceData);
        } catch (aiError) {
          errors.push(`AI enhancement failed: ${aiError instanceof Error ? aiError.message : 'Unknown error'}`);
          console.warn('AI enhancement failed, using merged data');
        }
      }

      return {
        success: true,
        data: finalData,
        errors,
        sourcesProcessed,
        processingTime: Date.now() - startTime
      };

    } catch (error) {
      console.error('Data aggregation failed:', error);
      
      if (this.config.fallbackToBasicData) {
        return this.createFallbackResult(personName, searchResults, errors, startTime);
      }

      return {
        success: false,
        errors: [...errors, error instanceof Error ? error.message : 'Unknown error'],
        sourcesProcessed,
        processingTime: Date.now() - startTime
      };
    }
  }

  /**
   * Prioritize sources based on reliability and data richness
   */
  private prioritizeSources(searchResults: PersonSearchResult[]): PersonSearchResult[] {
    return searchResults
      .filter(result => result.confidence > 0.5)
      .sort((a, b) => {
        // Prioritize by confidence and source type
        const aScore = this.getSourceScore(a);
        const bScore = this.getSourceScore(b);
        return bScore - aScore;
      });
  }

  /**
   * Calculate source reliability score
   */
  private getSourceScore(result: PersonSearchResult): number {
    let score = result.confidence * 100;

    // Bonus for reliable sources
    const reliableSources = ['wikipedia', 'linkedin', 'official'];
    if (reliableSources.includes(result.primarySource.toLowerCase())) {
      score += 20;
    }

    // Bonus for rich preview data
    if (result.previewData?.snippet && result.previewData.snippet.length > 100) {
      score += 10;
    }

    return score;
  }

  /**
   * Collect data from a single source
   */
  private async collectSourceData(source: PersonSearchResult): Promise<any> {
    try {
      const sourceUrl = source.previewData?.sourceUrl;
      
      if (!sourceUrl || !this.scraper.isScrapableUrl(sourceUrl)) {
        // Use preview data only
        return this.extractFromPreviewData(source);
      }

      // Attempt to scrape additional data
      const scrapingResult = await this.scraper.scrapeUrl(sourceUrl);
      
      if (scrapingResult.success && scrapingResult.content) {
        const extractedInfo = this.scraper.extractBasicInfo(scrapingResult.content.text, sourceUrl);
        return {
          ...this.extractFromPreviewData(source),
          scrapedData: extractedInfo,
          sourceUrl
        };
      } else {
        // Fallback to preview data
        console.warn(`Scraping failed for ${sourceUrl}, using preview data`);
        return this.extractFromPreviewData(source);
      }

    } catch (error) {
      console.warn(`Failed to collect data from source ${source.primarySource}:`, error);
      return this.extractFromPreviewData(source);
    }
  }

  /**
   * Extract data from search result preview
   */
  private extractFromPreviewData(source: PersonSearchResult): any {
    return {
      name: source.name,
      profession: source.profession,
      source: source.primarySource,
      confidence: source.confidence,
      snippet: source.previewData?.snippet,
      location: source.previewData?.location,
      company: source.previewData?.company,
      title: source.previewData?.title
    };
  }

  /**
   * Merge data from multiple sources
   */
  private mergeSourceData(sourceDataArray: any[]): AggregatedPersonData {
    const merged: AggregatedPersonData = {
      sources: [],
      personalInfo: {},
      professionalInfo: {},
      socialPresence: { platforms: [] },
      achievements: [],
      timeline: []
    };

    for (const sourceData of sourceDataArray) {
      // Merge personal info
      if (sourceData.location && !merged.personalInfo?.location) {
        merged.personalInfo = { ...merged.personalInfo, location: sourceData.location };
      }

      // Merge professional info
      if (sourceData.profession && !merged.professionalInfo?.currentRole) {
        merged.professionalInfo = { 
          ...merged.professionalInfo, 
          currentRole: sourceData.profession 
        };
      }

      if (sourceData.company && !merged.professionalInfo?.company) {
        merged.professionalInfo = { 
          ...merged.professionalInfo, 
          company: sourceData.company 
        };
      }

      // Add source attribution
      merged.sources.push({
        platform: sourceData.source || 'unknown',
        url: sourceData.sourceUrl || '#',
        credibility: {
          score: sourceData.confidence || 0.5,
          factors: ['search_result'],
          verificationStatus: 'unverified' as const
        },
        lastUpdated: new Date(),
        dataPoints: Object.keys(sourceData).filter(key => sourceData[key])
      });
    }

    return merged;
  }

  /**
   * Enhance data with AI analysis
   */
  private async enhanceWithAI(
    personName: string,
    mergedData: AggregatedPersonData,
    sourceData: any[]
  ): Promise<AggregatedPersonData> {
    try {
      console.log('Enhancing data with AI analysis');

      // Create AI analysis request
      const analysisRequest = {
        searchQuery: personName,
        searchResults: sourceData.map(data => ({
          title: data.title || data.name || personName,
          snippet: data.snippet || '',
          url: data.sourceUrl || '#',
          source: data.source || 'unknown'
        })),
        detailedSources: sourceData
      };

      const aiAnalysis = await this.aiService.analyzePersonData(analysisRequest);

      if (aiAnalysis && aiAnalysis.unifiedProfile) {
        // Merge AI-generated timeline with existing data
        const enhancedTimeline = aiAnalysis.unifiedProfile.timeline || [];
        
        return {
          ...mergedData,
          timeline: enhancedTimeline,
          personalInfo: {
            ...mergedData.personalInfo,
            dateOfBirth: aiAnalysis.unifiedProfile.dateOfBirth,
            location: aiAnalysis.unifiedProfile.placeOfBirth
          },
          professionalInfo: {
            ...mergedData.professionalInfo,
            currentRole: aiAnalysis.unifiedProfile.currentPosition,
            company: aiAnalysis.unifiedProfile.companies?.[0]
          }
        };
      }

      return mergedData;

    } catch (error) {
      console.warn('AI enhancement failed:', error);
      return mergedData;
    }
  }

  /**
   * Create fallback result with basic data
   */
  private createFallbackResult(
    personName: string,
    searchResults: PersonSearchResult[],
    errors: string[],
    startTime: number
  ): AggregationResult {
    const basicData: AggregatedPersonData = {
      sources: [{
        platform: 'search_results',
        url: '#',
        credibility: {
          score: 0.6,
          factors: ['search_ranking'],
          verificationStatus: 'unverified' as const
        },
        lastUpdated: new Date(),
        dataPoints: ['name', 'search_results']
      }],
      personalInfo: {},
      professionalInfo: {
        currentRole: searchResults[0]?.profession
      },
      socialPresence: { platforms: [] },
      achievements: [],
      timeline: []
    };

    return {
      success: true,
      data: basicData,
      errors: [...errors, 'Using fallback basic data'],
      sourcesProcessed: 0,
      processingTime: Date.now() - startTime
    };
  }

  /**
   * Add timeout to promise
   */
  private withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return Promise.race([
      promise,
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Operation timeout')), timeoutMs)
      )
    ]);
  }
}

// Export configured instance
export const robustDataAggregator = new RobustDataAggregator({
  maxSources: 3,
  timeoutMs: 45000,
  enableAI: true,
  fallbackToBasicData: true
});