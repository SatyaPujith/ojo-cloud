"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExtractedContentSchema = exports.ScrapingJobSchema = exports.ContentSelectorSchema = exports.SearchSessionSchema = exports.AggregatedPersonDataSchema = exports.PersonSchema = exports.SocialPresenceSchema = exports.ProfessionalInfoSchema = exports.PersonalInfoSchema = exports.ProjectSchema = exports.PublicationSchema = exports.TimelineEventSchema = exports.AchievementSchema = exports.PlatformProfileSchema = exports.WorkExperienceSchema = exports.EducationSchema = exports.DataSourceSchema = exports.CredibilityScoreSchema = exports.PersonSearchResultSchema = exports.PersonPreviewSchema = void 0;
const zod_1 = require("zod");
// ============================================================================
// Core Data Models for Multi-Source Person Search
// ============================================================================
// Zod Schemas for validation
exports.PersonPreviewSchema = zod_1.z.object({
    profileImage: zod_1.z.string().url().optional(),
    location: zod_1.z.string().optional(),
    company: zod_1.z.string().optional(),
    title: zod_1.z.string().optional(),
    platforms: zod_1.z.array(zod_1.z.string()),
    sourceUrl: zod_1.z.string().url().optional(),
    snippet: zod_1.z.string().optional(),
    allSourceUrls: zod_1.z.array(zod_1.z.object({
        platform: zod_1.z.string(),
        url: zod_1.z.string().url()
    })).optional(),
    comprehensiveTimeline: zod_1.z.array(zod_1.z.object({
        date: zod_1.z.string(),
        title: zod_1.z.string(),
        description: zod_1.z.string(),
        detailedDescription: zod_1.z.string(),
        category: zod_1.z.enum(['birth', 'education', 'career', 'achievement', 'personal', 'milestone']),
        source: zod_1.z.string(),
        confidence: zod_1.z.number().min(0).max(1),
        relatedInfo: zod_1.z.array(zod_1.z.string()).optional()
    })).optional(),
});
exports.PersonSearchResultSchema = zod_1.z.object({
    id: zod_1.z.string(),
    name: zod_1.z.string(),
    profession: zod_1.z.string(),
    primarySource: zod_1.z.string(),
    confidence: zod_1.z.number().min(0).max(1),
    previewData: exports.PersonPreviewSchema,
});
exports.CredibilityScoreSchema = zod_1.z.object({
    score: zod_1.z.number().min(0).max(1),
    factors: zod_1.z.array(zod_1.z.string()),
    verificationStatus: zod_1.z.enum(['verified', 'unverified', 'conflicted']),
});
exports.DataSourceSchema = zod_1.z.object({
    platform: zod_1.z.string(),
    url: zod_1.z.string().url(),
    credibility: exports.CredibilityScoreSchema,
    lastUpdated: zod_1.z.date(),
    dataPoints: zod_1.z.array(zod_1.z.string()),
});
exports.EducationSchema = zod_1.z.object({
    institution: zod_1.z.string(),
    degree: zod_1.z.string().optional(),
    field: zod_1.z.string().optional(),
    startYear: zod_1.z.number().optional(),
    endYear: zod_1.z.number().optional(),
});
exports.WorkExperienceSchema = zod_1.z.object({
    company: zod_1.z.string(),
    title: zod_1.z.string(),
    startDate: zod_1.z.string().optional(),
    endDate: zod_1.z.string().optional(),
    description: zod_1.z.string().optional(),
    location: zod_1.z.string().optional(),
});
exports.PlatformProfileSchema = zod_1.z.object({
    platform: zod_1.z.string(),
    username: zod_1.z.string().optional(),
    url: zod_1.z.string().url(),
    followerCount: zod_1.z.number().optional(),
    verified: zod_1.z.boolean().optional(),
    profileData: zod_1.z.record(zod_1.z.any()).optional(),
});
exports.AchievementSchema = zod_1.z.object({
    title: zod_1.z.string(),
    description: zod_1.z.string().optional(),
    date: zod_1.z.string().optional(),
    source: zod_1.z.string().optional(),
    category: zod_1.z.string().optional(),
});
exports.TimelineEventSchema = zod_1.z.object({
    date: zod_1.z.string(),
    title: zod_1.z.string(),
    category: zod_1.z.enum(['birth', 'education', 'career', 'achievement', 'personal', 'milestone']),
    description: zod_1.z.string().optional(),
    source: zod_1.z.string().optional(),
    confidence: zod_1.z.number().min(0).max(1).optional(),
});
exports.PublicationSchema = zod_1.z.object({
    title: zod_1.z.string(),
    authors: zod_1.z.array(zod_1.z.string()),
    journal: zod_1.z.string().optional(),
    year: zod_1.z.number().optional(),
    doi: zod_1.z.string().optional(),
    url: zod_1.z.string().url().optional(),
});
exports.ProjectSchema = zod_1.z.object({
    name: zod_1.z.string(),
    description: zod_1.z.string().optional(),
    url: zod_1.z.string().url().optional(),
    technologies: zod_1.z.array(zod_1.z.string()).optional(),
    startDate: zod_1.z.string().optional(),
    endDate: zod_1.z.string().optional(),
});
exports.PersonalInfoSchema = zod_1.z.object({
    dateOfBirth: zod_1.z.string().optional(),
    location: zod_1.z.string().optional(),
    education: zod_1.z.array(exports.EducationSchema).optional(),
    languages: zod_1.z.array(zod_1.z.string()).optional(),
});
exports.ProfessionalInfoSchema = zod_1.z.object({
    currentRole: zod_1.z.string().optional(),
    company: zod_1.z.string().optional(),
    industry: zod_1.z.string().optional(),
    experience: zod_1.z.array(exports.WorkExperienceSchema).optional(),
    skills: zod_1.z.array(zod_1.z.string()).optional(),
});
exports.SocialPresenceSchema = zod_1.z.object({
    platforms: zod_1.z.array(exports.PlatformProfileSchema),
    followerCounts: zod_1.z.record(zod_1.z.number()).optional(),
    engagementMetrics: zod_1.z.record(zod_1.z.number()).optional(),
});
exports.PersonSchema = zod_1.z.object({
    id: zod_1.z.string(),
    name: zod_1.z.string(),
    aliases: zod_1.z.array(zod_1.z.string()).optional(),
    personalInfo: exports.PersonalInfoSchema.optional(),
    professionalInfo: exports.ProfessionalInfoSchema.optional(),
    socialPresence: exports.SocialPresenceSchema.optional(),
    achievements: zod_1.z.array(exports.AchievementSchema).optional(),
    publications: zod_1.z.array(exports.PublicationSchema).optional(),
    projects: zod_1.z.array(exports.ProjectSchema).optional(),
    timeline: zod_1.z.array(exports.TimelineEventSchema).optional(),
});
exports.AggregatedPersonDataSchema = zod_1.z.object({
    personalInfo: exports.PersonalInfoSchema.optional(),
    professionalInfo: exports.ProfessionalInfoSchema.optional(),
    socialPresence: exports.SocialPresenceSchema.optional(),
    achievements: zod_1.z.array(exports.AchievementSchema).optional(),
    timeline: zod_1.z.array(exports.TimelineEventSchema).optional(),
    sources: zod_1.z.array(exports.DataSourceSchema),
});
// Additional interfaces for search and session management
exports.SearchSessionSchema = zod_1.z.object({
    sessionId: zod_1.z.string(),
    query: zod_1.z.string(),
    disambiguationResults: zod_1.z.array(exports.PersonSearchResultSchema).optional(),
    selectedPerson: zod_1.z.string().optional(),
    aggregatedData: exports.AggregatedPersonDataSchema.optional(),
    createdAt: zod_1.z.date(),
    expiresAt: zod_1.z.date(),
});
// Scraping related interfaces
exports.ContentSelectorSchema = zod_1.z.object({
    selector: zod_1.z.string(),
    attribute: zod_1.z.string().optional(),
    required: zod_1.z.boolean().default(false),
});
exports.ScrapingJobSchema = zod_1.z.object({
    url: zod_1.z.string().url(),
    targetSelectors: zod_1.z.array(exports.ContentSelectorSchema),
    priority: zod_1.z.number().min(1).max(10).default(5),
    retryCount: zod_1.z.number().min(0).default(0),
});
exports.ExtractedContentSchema = zod_1.z.object({
    text: zod_1.z.string(),
    images: zod_1.z.array(zod_1.z.string().url()),
    metadata: zod_1.z.record(zod_1.z.any()),
    relevanceScore: zod_1.z.number().min(0).max(1),
});
