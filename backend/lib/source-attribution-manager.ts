import { 
  DataSource, 
  CredibilityScore,
  AggregatedPersonData 
} from './person-search-types';

/**
 * SourceAttributionManager
 * 
 * Manages source tracking, metadata management, attribution display formatting,
 * and clickable source links with verification status.
 * 
 * Requirements: 5.1, 5.2, 5.3
 */
export class SourceAttributionManager {
  private sources: Map<string, DataSource> = new Map();
  private sourceMetadata: Map<string, SourceMetadata> = new Map();

  /**
   * Add a data source with tracking metadata
   */
  addSource(source: DataSource, metadata?: Partial<SourceMetadata>): void {
    const sourceId = this.generateSourceId(source);
    
    // Store the source
    this.sources.set(sourceId, source);
    
    // Store metadata with defaults
    const fullMetadata: SourceMetadata = {
      sourceId,
      extractedFields: [],
      extractionTimestamp: new Date(),
      responseTime: 0,
      dataQuality: 'unknown',
      conflictCount: 0,
      ...metadata
    };
    
    this.sourceMetadata.set(sourceId, fullMetadata);
  }

  /**
   * Update source credibility based on data quality assessment
   */
  updateSourceCredibility(
    sourceId: string, 
    credibility: Partial<CredibilityScore>
  ): void {
    const source = this.sources.get(sourceId);
    if (!source) {
      throw new Error(`Source not found: ${sourceId}`);
    }

    // Update credibility while preserving existing values
    source.credibility = {
      ...source.credibility,
      ...credibility
    };

    this.sources.set(sourceId, source);
  }

  /**
   * Track which data fields were extracted from which sources
   */
  trackDataExtraction(
    sourceId: string, 
    extractedFields: string[], 
    responseTime?: number
  ): void {
    const metadata = this.sourceMetadata.get(sourceId);
    if (!metadata) {
      throw new Error(`Source metadata not found: ${sourceId}`);
    }

    metadata.extractedFields = [...new Set([...metadata.extractedFields, ...extractedFields])];
    metadata.extractionTimestamp = new Date();
    
    if (responseTime !== undefined) {
      metadata.responseTime = responseTime;
    }

    this.sourceMetadata.set(sourceId, metadata);
  }

  /**
   * Mark data conflicts between sources
   */
  markDataConflict(sourceIds: string[], conflictingField: string): void {
    sourceIds.forEach(sourceId => {
      const metadata = this.sourceMetadata.get(sourceId);
      if (metadata) {
        metadata.conflictCount += 1;
        metadata.conflictingFields = metadata.conflictingFields || [];
        if (!metadata.conflictingFields.includes(conflictingField)) {
          metadata.conflictingFields.push(conflictingField);
        }
        this.sourceMetadata.set(sourceId, metadata);
      }
    });
  }

  /**
   * Get formatted attribution display for a specific data field
   */
  getFieldAttribution(field: string): FieldAttribution[] {
    const attributions: FieldAttribution[] = [];

    for (const [sourceId, metadata] of this.sourceMetadata.entries()) {
      if (metadata.extractedFields.includes(field)) {
        const source = this.sources.get(sourceId);
        if (source) {
          attributions.push({
            sourceId,
            platform: source.platform,
            url: source.url,
            credibility: source.credibility,
            isConflicted: metadata.conflictingFields?.includes(field) || false,
            lastUpdated: source.lastUpdated,
            displayText: this.formatSourceDisplayText(source),
            linkText: this.formatSourceLinkText(source)
          });
        }
      }
    }

    // Sort by credibility score (highest first)
    return attributions.sort((a, b) => b.credibility.score - a.credibility.score);
  }

  /**
   * Get all sources organized by platform
   */
  getSourcesByPlatform(): Record<string, SourceSummary[]> {
    const platformSources: Record<string, SourceSummary[]> = {};

    for (const [sourceId, source] of this.sources.entries()) {
      const metadata = this.sourceMetadata.get(sourceId);
      
      if (!platformSources[source.platform]) {
        platformSources[source.platform] = [];
      }

      platformSources[source.platform].push({
        sourceId,
        url: source.url,
        credibility: source.credibility,
        dataPointCount: source.dataPoints.length,
        extractedFieldCount: metadata?.extractedFields.length || 0,
        hasConflicts: (metadata?.conflictCount || 0) > 0,
        lastUpdated: source.lastUpdated,
        displayText: this.formatSourceDisplayText(source),
        linkText: this.formatSourceLinkText(source)
      });
    }

    // Sort sources within each platform by credibility
    Object.keys(platformSources).forEach(platform => {
      platformSources[platform].sort((a, b) => b.credibility.score - a.credibility.score);
    });

    return platformSources;
  }

  /**
   * Generate comprehensive attribution report
   */
  generateAttributionReport(): AttributionReport {
    const totalSources = this.sources.size;
    const platformCounts: Record<string, number> = {};
    const credibilityDistribution = { verified: 0, unverified: 0, conflicted: 0 };
    const conflictingSources: string[] = [];

    for (const [sourceId, source] of this.sources.entries()) {
      // Count by platform
      platformCounts[source.platform] = (platformCounts[source.platform] || 0) + 1;
      
      // Count by verification status
      credibilityDistribution[source.credibility.verificationStatus] += 1;
      
      // Track conflicting sources
      const metadata = this.sourceMetadata.get(sourceId);
      if (metadata && metadata.conflictCount > 0) {
        conflictingSources.push(sourceId);
      }
    }

    return {
      totalSources,
      platformCounts,
      credibilityDistribution,
      conflictingSources,
      sourcesByPlatform: this.getSourcesByPlatform(),
      generatedAt: new Date()
    };
  }

  /**
   * Get clickable source links with proper formatting
   */
  getClickableSourceLinks(): ClickableSourceLink[] {
    const links: ClickableSourceLink[] = [];

    for (const [sourceId, source] of this.sources.entries()) {
      const metadata = this.sourceMetadata.get(sourceId);
      
      links.push({
        sourceId,
        platform: source.platform,
        url: source.url,
        displayText: this.formatSourceDisplayText(source),
        linkText: this.formatSourceLinkText(source),
        credibilityIndicator: this.getCredibilityIndicator(source.credibility),
        isExternal: true,
        hasConflicts: (metadata?.conflictCount || 0) > 0,
        dataPointCount: source.dataPoints.length,
        lastUpdated: source.lastUpdated
      });
    }

    return links.sort((a, b) => b.credibilityIndicator.score - a.credibilityIndicator.score);
  }

  /**
   * Validate source URLs and update accessibility status
   */
  async validateSourceAccessibility(): Promise<SourceValidationReport> {
    const validationResults: SourceValidationResult[] = [];

    for (const [sourceId, source] of this.sources.entries()) {
      try {
        // Basic URL validation
        new URL(source.url);
        
        // TODO: In a real implementation, you might want to make HEAD requests
        // to check if URLs are still accessible, but for now we'll do basic validation
        
        validationResults.push({
          sourceId,
          url: source.url,
          isValid: true,
          isAccessible: true, // Assume accessible for now
          lastChecked: new Date(),
          error: null
        });
      } catch (error) {
        validationResults.push({
          sourceId,
          url: source.url,
          isValid: false,
          isAccessible: false,
          lastChecked: new Date(),
          error: error instanceof Error ? error.message : 'Invalid URL'
        });
      }
    }

    return {
      totalChecked: validationResults.length,
      validCount: validationResults.filter(r => r.isValid).length,
      accessibleCount: validationResults.filter(r => r.isAccessible).length,
      results: validationResults,
      checkedAt: new Date()
    };
  }

  /**
   * Clear all sources and metadata
   */
  clear(): void {
    this.sources.clear();
    this.sourceMetadata.clear();
  }

  /**
   * Get all sources as array
   */
  getAllSources(): DataSource[] {
    return Array.from(this.sources.values());
  }

  /**
   * Get source by ID
   */
  getSource(sourceId: string): DataSource | undefined {
    return this.sources.get(sourceId);
  }

  /**
   * Get source metadata by ID
   */
  getSourceMetadata(sourceId: string): SourceMetadata | undefined {
    return this.sourceMetadata.get(sourceId);
  }

  // Private helper methods

  private generateSourceId(source: DataSource): string {
    // Generate a unique ID based on platform and URL
    const hash = this.simpleHash(`${source.platform}-${source.url}`);
    return `src_${source.platform}_${hash}`;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  private formatSourceDisplayText(source: DataSource): string {
    const platformName = this.getPlatformDisplayName(source.platform);
    const domain = this.extractDomain(source.url);
    
    if (domain && domain !== source.platform.toLowerCase()) {
      return `${platformName} (${domain})`;
    }
    
    return platformName;
  }

  private formatSourceLinkText(source: DataSource): string {
    const domain = this.extractDomain(source.url);
    return domain || source.url;
  }

  private getPlatformDisplayName(platform: string): string {
    const displayNames: Record<string, string> = {
      'linkedin': 'LinkedIn',
      'github': 'GitHub',
      'twitter': 'Twitter/X',
      'facebook': 'Facebook',
      'instagram': 'Instagram',
      'google-scholar': 'Google Scholar',
      'geeksforgeeks': 'GeeksforGeeks',
      'wikipedia': 'Wikipedia',
      'web': 'Web'
    };
    
    return displayNames[platform.toLowerCase()] || platform;
  }

  private extractDomain(url: string): string | null {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return null;
    }
  }

  private getCredibilityIndicator(credibility: CredibilityScore): CredibilityIndicator {
    return {
      score: credibility.score,
      status: credibility.verificationStatus,
      label: this.getCredibilityLabel(credibility),
      color: this.getCredibilityColor(credibility),
      icon: this.getCredibilityIcon(credibility)
    };
  }

  private getCredibilityLabel(credibility: CredibilityScore): string {
    if (credibility.verificationStatus === 'verified') {
      return 'Verified Source';
    } else if (credibility.verificationStatus === 'conflicted') {
      return 'Conflicting Data';
    } else if (credibility.score >= 0.8) {
      return 'High Confidence';
    } else if (credibility.score >= 0.6) {
      return 'Medium Confidence';
    } else {
      return 'Low Confidence';
    }
  }

  private getCredibilityColor(credibility: CredibilityScore): string {
    if (credibility.verificationStatus === 'verified') {
      return 'green';
    } else if (credibility.verificationStatus === 'conflicted') {
      return 'orange';
    } else if (credibility.score >= 0.8) {
      return 'blue';
    } else if (credibility.score >= 0.6) {
      return 'yellow';
    } else {
      return 'red';
    }
  }

  private getCredibilityIcon(credibility: CredibilityScore): string {
    if (credibility.verificationStatus === 'verified') {
      return 'verified';
    } else if (credibility.verificationStatus === 'conflicted') {
      return 'warning';
    } else if (credibility.score >= 0.8) {
      return 'check-circle';
    } else if (credibility.score >= 0.6) {
      return 'info';
    } else {
      return 'alert-circle';
    }
  }
}

// Supporting interfaces and types

export interface SourceMetadata {
  sourceId: string;
  extractedFields: string[];
  extractionTimestamp: Date;
  responseTime: number;
  dataQuality: 'high' | 'medium' | 'low' | 'unknown';
  conflictCount: number;
  conflictingFields?: string[];
}

export interface FieldAttribution {
  sourceId: string;
  platform: string;
  url: string;
  credibility: CredibilityScore;
  isConflicted: boolean;
  lastUpdated: Date;
  displayText: string;
  linkText: string;
}

export interface SourceSummary {
  sourceId: string;
  url: string;
  credibility: CredibilityScore;
  dataPointCount: number;
  extractedFieldCount: number;
  hasConflicts: boolean;
  lastUpdated: Date;
  displayText: string;
  linkText: string;
}

export interface AttributionReport {
  totalSources: number;
  platformCounts: Record<string, number>;
  credibilityDistribution: {
    verified: number;
    unverified: number;
    conflicted: number;
  };
  conflictingSources: string[];
  sourcesByPlatform: Record<string, SourceSummary[]>;
  generatedAt: Date;
}

export interface ClickableSourceLink {
  sourceId: string;
  platform: string;
  url: string;
  displayText: string;
  linkText: string;
  credibilityIndicator: CredibilityIndicator;
  isExternal: boolean;
  hasConflicts: boolean;
  dataPointCount: number;
  lastUpdated: Date;
}

export interface CredibilityIndicator {
  score: number;
  status: 'verified' | 'unverified' | 'conflicted';
  label: string;
  color: string;
  icon: string;
}

export interface SourceValidationResult {
  sourceId: string;
  url: string;
  isValid: boolean;
  isAccessible: boolean;
  lastChecked: Date;
  error: string | null;
}

export interface SourceValidationReport {
  totalChecked: number;
  validCount: number;
  accessibleCount: number;
  results: SourceValidationResult[];
  checkedAt: Date;
}