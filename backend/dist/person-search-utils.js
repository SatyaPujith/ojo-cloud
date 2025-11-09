"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSessionExpiration = exports.isSessionExpired = exports.generateSessionId = exports.transformPlatformDataToPerson = exports.createCredibilityScore = exports.validateAndNormalizeSearchResult = exports.validateAndNormalizePersonData = exports.deduplicateAchievements = exports.mergeSocialPresence = exports.mergeProfessionalInfo = exports.mergePersonalInfo = exports.mergePersonSearchResults = exports.calculateConfidenceScore = exports.normalizeUrl = exports.generatePersonId = exports.normalizeName = void 0;
const person_search_types_1 = require("./person-search-types");
// ============================================================================
// Data Normalization and Transformation Utilities
// ============================================================================
/**
 * Normalizes a person's name by removing extra whitespace and standardizing format
 */
function normalizeName(name) {
    return name
        .trim()
        .replace(/\s+/g, ' ')
        .split(' ')
        .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
        .join(' ');
}
exports.normalizeName = normalizeName;
/**
 * Generates a unique identifier for a person based on name and key attributes
 */
function generatePersonId(name, primarySource, profession) {
    const normalizedName = normalizeName(name).replace(/\s/g, '-').toLowerCase();
    const sourcePrefix = primarySource ? primarySource.substring(0, 3) : 'gen';
    const professionSuffix = profession ? `-${profession.replace(/\s/g, '-').toLowerCase()}` : '';
    const timestamp = Date.now().toString(36);
    const randomSuffix = Math.random().toString(36).substr(2, 6);
    return `${sourcePrefix}-${normalizedName}${professionSuffix}-${timestamp}-${randomSuffix}`;
}
exports.generatePersonId = generatePersonId;
/**
 * Normalizes URLs by removing tracking parameters and ensuring proper format
 */
function normalizeUrl(url) {
    try {
        const urlObj = new URL(url);
        // Remove common tracking parameters
        const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'];
        trackingParams.forEach(param => urlObj.searchParams.delete(param));
        return urlObj.toString();
    }
    catch {
        return url;
    }
}
exports.normalizeUrl = normalizeUrl;
/**
 * Calculates confidence score based on multiple factors
 */
function calculateConfidenceScore(factors) {
    const weights = {
        nameMatch: 0.3,
        professionMatch: 0.25,
        locationMatch: 0.15,
        sourceCredibility: 0.2,
        dataCompleteness: 0.1,
    };
    return Object.entries(factors).reduce((score, [key, value]) => {
        return score + (value * weights[key]);
    }, 0);
}
exports.calculateConfidenceScore = calculateConfidenceScore;
/**
 * Merges multiple PersonSearchResult objects, handling conflicts
 */
function mergePersonSearchResults(results) {
    if (results.length === 0) {
        throw new Error('Cannot merge empty results array');
    }
    if (results.length === 1) {
        return results[0];
    }
    // Use the result with highest confidence as base
    const sortedResults = [...results].sort((a, b) => b.confidence - a.confidence);
    const baseResult = sortedResults[0];
    // Merge preview data from all sources
    const mergedPlatforms = new Set();
    let bestProfileImage = baseResult.previewData.profileImage;
    let bestLocation = baseResult.previewData.location;
    let bestCompany = baseResult.previewData.company;
    let bestTitle = baseResult.previewData.title;
    sortedResults.forEach(result => {
        result.previewData.platforms.forEach(platform => mergedPlatforms.add(platform));
        // Use data from higher confidence sources
        if (!bestProfileImage && result.previewData.profileImage) {
            bestProfileImage = result.previewData.profileImage;
        }
        if (!bestLocation && result.previewData.location) {
            bestLocation = result.previewData.location;
        }
        if (!bestCompany && result.previewData.company) {
            bestCompany = result.previewData.company;
        }
        if (!bestTitle && result.previewData.title) {
            bestTitle = result.previewData.title;
        }
    });
    return {
        ...baseResult,
        previewData: {
            profileImage: bestProfileImage,
            location: bestLocation,
            company: bestCompany,
            title: bestTitle,
            platforms: Array.from(mergedPlatforms),
        },
    };
}
exports.mergePersonSearchResults = mergePersonSearchResults;
/**
 * Merges personal information from multiple sources
 */
function mergePersonalInfo(sources) {
    const merged = {};
    sources.forEach(info => {
        if (info.dateOfBirth && !merged.dateOfBirth) {
            merged.dateOfBirth = info.dateOfBirth;
        }
        if (info.location && !merged.location) {
            merged.location = info.location;
        }
        if (info.education) {
            merged.education = merged.education || [];
            merged.education.push(...info.education);
        }
        if (info.languages) {
            merged.languages = merged.languages || [];
            merged.languages.push(...info.languages);
        }
    });
    // Remove duplicates from arrays
    if (merged.languages) {
        merged.languages = [...new Set(merged.languages)];
    }
    return merged;
}
exports.mergePersonalInfo = mergePersonalInfo;
/**
 * Merges professional information from multiple sources
 */
function mergeProfessionalInfo(sources) {
    const merged = {};
    sources.forEach(info => {
        if (info.currentRole && !merged.currentRole) {
            merged.currentRole = info.currentRole;
        }
        if (info.company && !merged.company) {
            merged.company = info.company;
        }
        if (info.industry && !merged.industry) {
            merged.industry = info.industry;
        }
        if (info.experience) {
            merged.experience = merged.experience || [];
            merged.experience.push(...info.experience);
        }
        if (info.skills) {
            merged.skills = merged.skills || [];
            merged.skills.push(...info.skills);
        }
    });
    // Remove duplicates from skills
    if (merged.skills) {
        merged.skills = [...new Set(merged.skills)];
    }
    return merged;
}
exports.mergeProfessionalInfo = mergeProfessionalInfo;
/**
 * Merges social presence data from multiple sources
 */
function mergeSocialPresence(sources) {
    const platformMap = new Map();
    const followerCounts = {};
    const engagementMetrics = {};
    sources.forEach(presence => {
        presence.platforms.forEach(profile => {
            const existing = platformMap.get(profile.platform);
            if (!existing || (profile.followerCount && profile.followerCount > (existing.followerCount || 0))) {
                platformMap.set(profile.platform, profile);
            }
        });
        if (presence.followerCounts) {
            Object.assign(followerCounts, presence.followerCounts);
        }
        if (presence.engagementMetrics) {
            Object.assign(engagementMetrics, presence.engagementMetrics);
        }
    });
    return {
        platforms: Array.from(platformMap.values()),
        followerCounts: Object.keys(followerCounts).length > 0 ? followerCounts : undefined,
        engagementMetrics: Object.keys(engagementMetrics).length > 0 ? engagementMetrics : undefined,
    };
}
exports.mergeSocialPresence = mergeSocialPresence;
/**
 * Deduplicates achievements based on title and date
 */
function deduplicateAchievements(achievements) {
    const seen = new Set();
    return achievements.filter(achievement => {
        const key = `${achievement.title}-${achievement.date || 'no-date'}`;
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
}
exports.deduplicateAchievements = deduplicateAchievements;
/**
 * Validates and normalizes aggregated person data
 */
function validateAndNormalizePersonData(data) {
    // Validate using Zod schema
    const validatedData = person_search_types_1.AggregatedPersonDataSchema.parse(data);
    // Additional normalization
    if (validatedData.sources) {
        validatedData.sources = validatedData.sources.map(source => ({
            ...source,
            url: normalizeUrl(source.url),
        }));
    }
    if (validatedData.achievements) {
        validatedData.achievements = deduplicateAchievements(validatedData.achievements);
    }
    return validatedData;
}
exports.validateAndNormalizePersonData = validateAndNormalizePersonData;
/**
 * Validates and normalizes person search result
 */
function validateAndNormalizeSearchResult(data) {
    const validatedData = person_search_types_1.PersonSearchResultSchema.parse(data);
    return {
        ...validatedData,
        name: normalizeName(validatedData.name),
        confidence: Math.max(0, Math.min(1, validatedData.confidence)), // Ensure 0-1 range
    };
}
exports.validateAndNormalizeSearchResult = validateAndNormalizeSearchResult;
/**
 * Creates a credibility score based on platform and data quality factors
 */
function createCredibilityScore(platform, factors) {
    let score = 0.5; // Base score
    // Platform-based scoring
    const platformScores = {
        'linkedin': 0.9,
        'github': 0.85,
        'google-scholar': 0.9,
        'twitter': 0.7,
        'facebook': 0.6,
        'instagram': 0.5,
        'geeksforgeeks': 0.75,
    };
    score = platformScores[platform.toLowerCase()] || 0.5;
    // Factor-based adjustments
    const factorList = [];
    if (factors.isVerified) {
        score += 0.1;
        factorList.push('verified-account');
    }
    if (factors.hasProfileImage) {
        score += 0.05;
        factorList.push('profile-image');
    }
    if (factors.hasDetailedInfo) {
        score += 0.1;
        factorList.push('detailed-profile');
    }
    if (factors.recentActivity) {
        score += 0.05;
        factorList.push('recent-activity');
    }
    if (factors.followerCount && factors.followerCount > 1000) {
        score += 0.05;
        factorList.push('high-followers');
    }
    // Ensure score is within bounds
    score = Math.max(0, Math.min(1, score));
    // Determine verification status
    let verificationStatus = 'unverified';
    if (factors.isVerified) {
        verificationStatus = 'verified';
    }
    return {
        score,
        factors: factorList,
        verificationStatus,
    };
}
exports.createCredibilityScore = createCredibilityScore;
/**
 * Transforms raw platform data into standardized Person format
 */
function transformPlatformDataToPerson(platformData, platform, sourceUrl) {
    const person = {};
    // Common transformations based on platform
    switch (platform.toLowerCase()) {
        case 'linkedin':
            person.personalInfo = {
                location: platformData.location,
            };
            person.professionalInfo = {
                currentRole: platformData.headline || platformData.title,
                company: platformData.company,
                industry: platformData.industry,
                experience: platformData.experience?.map((exp) => ({
                    company: exp.company,
                    title: exp.title,
                    startDate: exp.startDate,
                    endDate: exp.endDate,
                    description: exp.description,
                })),
            };
            break;
        case 'github':
            person.professionalInfo = {
                company: platformData.company,
            };
            person.projects = platformData.repositories?.map((repo) => ({
                name: repo.name,
                description: repo.description,
                url: repo.html_url,
                technologies: repo.language ? [repo.language] : undefined,
            }));
            break;
        case 'google-scholar':
            person.publications = platformData.publications?.map((pub) => ({
                title: pub.title,
                authors: pub.authors || [],
                journal: pub.journal,
                year: pub.year,
                url: pub.url,
            }));
            break;
    }
    return person;
}
exports.transformPlatformDataToPerson = transformPlatformDataToPerson;
/**
 * Generates a session ID for search operations
 */
function generateSessionId() {
    return `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
exports.generateSessionId = generateSessionId;
/**
 * Checks if a session has expired
 */
function isSessionExpired(session) {
    return new Date() > session.expiresAt;
}
exports.isSessionExpired = isSessionExpired;
/**
 * Creates a default session expiration time (1 hour from now)
 */
function createSessionExpiration() {
    const expiration = new Date();
    expiration.setHours(expiration.getHours() + 1);
    return expiration;
}
exports.createSessionExpiration = createSessionExpiration;
