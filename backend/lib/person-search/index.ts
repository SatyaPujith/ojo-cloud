/**
 * Multi-Source Person Search - Core Data Models and Utilities
 * 
 * This module provides TypeScript interfaces, Zod validation schemas,
 * and utility functions for the multi-source person search feature.
 */

// Export all types and schemas
export * from '../person-search-types';

// Export all utility functions
export * from '../person-search-utils';

// Re-export commonly used types for convenience
export type {
  Person,
  PersonSearchResult,
  AggregatedPersonData,
  DataSource,
  PersonPreview,
  CredibilityScore,
  SearchSession,
  PlatformAdapter,
  ScrapingJob,
  ExtractedContent,
  ErrorResponse,
  PersonSearchResponse,
  PersonDataResponse,
} from '../person-search-types';