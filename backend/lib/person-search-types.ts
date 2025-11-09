import { z } from 'zod';

// ============================================================================
// Core Data Models for Multi-Source Person Search
// ============================================================================

// Zod Schemas for validation
export const PersonPreviewSchema = z.object({
  profileImage: z.string().url().optional(),
  location: z.string().optional(),
  company: z.string().optional(),
  title: z.string().optional(),
  platforms: z.array(z.string()),
  sourceUrl: z.string().url().optional(),
  snippet: z.string().optional(),
  allSourceUrls: z.array(z.object({
    platform: z.string(),
    url: z.string().url()
  })).optional(),
  comprehensiveTimeline: z.array(z.object({
    date: z.string(),
    title: z.string(),
    description: z.string(),
    detailedDescription: z.string(),
    category: z.enum(['birth', 'education', 'career', 'achievement', 'personal', 'milestone']),
    source: z.string(),
    confidence: z.number().min(0).max(1),
    relatedInfo: z.array(z.string()).optional()
  })).optional(),
});

export const PersonSearchResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  profession: z.string(),
  primarySource: z.string(),
  confidence: z.number().min(0).max(1),
  previewData: PersonPreviewSchema,
});

export const CredibilityScoreSchema = z.object({
  score: z.number().min(0).max(1),
  factors: z.array(z.string()),
  verificationStatus: z.enum(['verified', 'unverified', 'conflicted']),
});

export const DataSourceSchema = z.object({
  platform: z.string(),
  url: z.string().url(),
  credibility: CredibilityScoreSchema,
  lastUpdated: z.date(),
  dataPoints: z.array(z.string()),
});

export const EducationSchema = z.object({
  institution: z.string(),
  degree: z.string().optional(),
  field: z.string().optional(),
  startYear: z.number().optional(),
  endYear: z.number().optional(),
});

export const WorkExperienceSchema = z.object({
  company: z.string(),
  title: z.string(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  description: z.string().optional(),
  location: z.string().optional(),
});

export const PlatformProfileSchema = z.object({
  platform: z.string(),
  username: z.string().optional(),
  url: z.string().url(),
  followerCount: z.number().optional(),
  verified: z.boolean().optional(),
  profileData: z.record(z.any()).optional(),
});

export const AchievementSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  date: z.string().optional(),
  source: z.string().optional(),
  category: z.string().optional(),
});

export const TimelineEventSchema = z.object({
  date: z.string(),
  title: z.string(),
  category: z.enum(['birth', 'education', 'career', 'achievement', 'personal', 'milestone']),
  description: z.string().optional(),
  source: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export const PublicationSchema = z.object({
  title: z.string(),
  authors: z.array(z.string()),
  journal: z.string().optional(),
  year: z.number().optional(),
  doi: z.string().optional(),
  url: z.string().url().optional(),
});

export const ProjectSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  url: z.string().url().optional(),
  technologies: z.array(z.string()).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const PersonalInfoSchema = z.object({
  dateOfBirth: z.string().optional(),
  location: z.string().optional(),
  education: z.array(EducationSchema).optional(),
  languages: z.array(z.string()).optional(),
  profileImage: z.string().optional(), // Wikipedia profile image URL
});

export const ProfessionalInfoSchema = z.object({
  currentRole: z.string().optional(),
  company: z.string().optional(),
  industry: z.string().optional(),
  experience: z.array(WorkExperienceSchema).optional(),
  skills: z.array(z.string()).optional(),
});

export const SocialPresenceSchema = z.object({
  platforms: z.array(PlatformProfileSchema),
  followerCounts: z.record(z.number()).optional(),
  engagementMetrics: z.record(z.number()).optional(),
});

export const PersonSchema = z.object({
  id: z.string(),
  name: z.string(),
  aliases: z.array(z.string()).optional(),
  personalInfo: PersonalInfoSchema.optional(),
  professionalInfo: ProfessionalInfoSchema.optional(),
  socialPresence: SocialPresenceSchema.optional(),
  achievements: z.array(AchievementSchema).optional(),
  publications: z.array(PublicationSchema).optional(),
  projects: z.array(ProjectSchema).optional(),
  timeline: z.array(TimelineEventSchema).optional(),
});

export const AggregatedPersonDataSchema = z.object({
  personalInfo: PersonalInfoSchema.optional(),
  professionalInfo: ProfessionalInfoSchema.optional(),
  socialPresence: SocialPresenceSchema.optional(),
  achievements: z.array(AchievementSchema).optional(),
  timeline: z.array(TimelineEventSchema).optional(),
  sources: z.array(DataSourceSchema),
});

// TypeScript Interfaces (derived from Zod schemas)
export type PersonPreview = z.infer<typeof PersonPreviewSchema>;
export type PersonSearchResult = z.infer<typeof PersonSearchResultSchema>;
export type CredibilityScore = z.infer<typeof CredibilityScoreSchema>;
export type DataSource = z.infer<typeof DataSourceSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type WorkExperience = z.infer<typeof WorkExperienceSchema>;
export type PlatformProfile = z.infer<typeof PlatformProfileSchema>;
export type Achievement = z.infer<typeof AchievementSchema>;
export type Publication = z.infer<typeof PublicationSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type PersonalInfo = z.infer<typeof PersonalInfoSchema>;
export type ProfessionalInfo = z.infer<typeof ProfessionalInfoSchema>;
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;
export type SocialPresence = z.infer<typeof SocialPresenceSchema>;
export type Person = z.infer<typeof PersonSchema>;
export type AggregatedPersonData = z.infer<typeof AggregatedPersonDataSchema>;

// Additional interfaces for search and session management
export const SearchSessionSchema = z.object({
  sessionId: z.string(),
  query: z.string(),
  disambiguationResults: z.array(PersonSearchResultSchema).optional(),
  selectedPerson: z.string().optional(),
  aggregatedData: AggregatedPersonDataSchema.optional(),
  createdAt: z.date(),
  expiresAt: z.date(),
});

export type SearchSession = z.infer<typeof SearchSessionSchema>;

// Platform adapter interfaces
export interface PlatformAdapter {
  platform: string;
  searchPerson(query: string): Promise<PersonSearchResult[]>;
  fetchPersonData(identifier: string): Promise<Partial<Person>>;
  isAvailable(): boolean;
}

// Scraping related interfaces
export const ContentSelectorSchema = z.object({
  selector: z.string(),
  attribute: z.string().optional(),
  required: z.boolean().default(false),
});

export const ScrapingJobSchema = z.object({
  url: z.string().url(),
  targetSelectors: z.array(ContentSelectorSchema),
  priority: z.number().min(1).max(10).default(5),
  retryCount: z.number().min(0).default(0),
});

export const ExtractedContentSchema = z.object({
  text: z.string(),
  images: z.array(z.string().url()),
  metadata: z.record(z.any()),
  relevanceScore: z.number().min(0).max(1),
});

export type ContentSelector = z.infer<typeof ContentSelectorSchema>;
export type ScrapingJob = z.infer<typeof ScrapingJobSchema>;
export type ExtractedContent = z.infer<typeof ExtractedContentSchema>;

// Error handling interfaces
export interface SearchError {
  code: string;
  message: string;
  platform?: string;
  retryable: boolean;
}

export interface ScrapingError {
  code: string;
  message: string;
  url: string;
  retryable: boolean;
}

export interface DataQualityError {
  code: string;
  message: string;
  conflictingData?: any[];
  confidence: number;
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    retryable: boolean;
    fallbackOptions?: string[];
  };
}

// API Response interfaces
export interface PersonSearchResponse {
  success: boolean;
  data?: PersonSearchResult[];
  requiresDisambiguation: boolean;
  sessionId?: string;
  error?: ErrorResponse['error'];
}

export interface PersonDataResponse {
  success: boolean;
  data?: AggregatedPersonData;
  progress?: {
    completed: number;
    total: number;
    currentSource?: string;
  };
  error?: ErrorResponse['error'];
}