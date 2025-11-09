#!/usr/bin/env node

/**
 * Validation script for person search data models
 * Run with: npx tsx backend/lib/validate-models.ts
 */

import {
  PersonSchema,
  PersonSearchResultSchema,
  AggregatedPersonDataSchema,
  DataSourceSchema,
  PersonSearchResult,
} from './person-search-types';

import {
  normalizeName,
  generatePersonId,
  normalizeUrl,
  calculateConfidenceScore,
  mergePersonSearchResults,
  validateAndNormalizeSearchResult,
  createCredibilityScore,
  generateSessionId,
} from './person-search-utils';

function validateSchemas() {
  console.log('🧪 Validating Zod schemas...');

  // Test PersonSearchResult schema
  const validResult = {
    id: 'test-id',
    name: 'John Doe',
    profession: 'Software Engineer',
    primarySource: 'linkedin',
    confidence: 0.85,
    previewData: {
      profileImage: 'https://example.com/image.jpg',
      location: 'San Francisco, CA',
      company: 'Tech Corp',
      title: 'Senior Developer',
      platforms: ['linkedin', 'github'],
    },
  };

  try {
    PersonSearchResultSchema.parse(validResult);
    console.log('✅ PersonSearchResult schema validation passed');
  } catch (error) {
    console.error('❌ PersonSearchResult schema validation failed:', error);
    return false;
  }

  // Test DataSource schema
  const validSource = {
    platform: 'linkedin',
    url: 'https://linkedin.com/in/johndoe',
    credibility: {
      score: 0.9,
      factors: ['verified-account', 'detailed-profile'],
      verificationStatus: 'verified' as const,
    },
    lastUpdated: new Date(),
    dataPoints: ['name', 'title', 'company'],
  };

  try {
    DataSourceSchema.parse(validSource);
    console.log('✅ DataSource schema validation passed');
  } catch (error) {
    console.error('❌ DataSource schema validation failed:', error);
    return false;
  }

  // Test AggregatedPersonData schema
  const validData = {
    personalInfo: {
      location: 'San Francisco, CA',
      education: [{
        institution: 'Stanford University',
        degree: 'BS',
        field: 'Computer Science',
      }],
    },
    professionalInfo: {
      currentRole: 'Software Engineer',
      company: 'Tech Corp',
      skills: ['JavaScript', 'TypeScript', 'React'],
    },
    sources: [validSource],
  };

  try {
    AggregatedPersonDataSchema.parse(validData);
    console.log('✅ AggregatedPersonData schema validation passed');
  } catch (error) {
    console.error('❌ AggregatedPersonData schema validation failed:', error);
    return false;
  }

  return true;
}

function validateUtilities() {
  console.log('\n🔧 Validating utility functions...');

  // Test name normalization
  const normalizedName = normalizeName('  john   doe  ');
  if (normalizedName === 'John Doe') {
    console.log('✅ Name normalization works correctly');
  } else {
    console.error('❌ Name normalization failed:', normalizedName);
    return false;
  }

  // Test ID generation
  const id1 = generatePersonId('John Doe', 'linkedin', 'engineer');
  const id2 = generatePersonId('John Doe', 'linkedin', 'engineer');
  if (id1 !== id2 && id1.includes('john-doe-engineer')) {
    console.log('✅ Person ID generation works correctly');
  } else {
    console.error('❌ Person ID generation failed:', { id1, id2 });
    return false;
  }

  // Test URL normalization
  const normalizedUrl = normalizeUrl('https://example.com/page?utm_source=google&content=test');
  if (normalizedUrl === 'https://example.com/page?content=test') {
    console.log('✅ URL normalization works correctly');
  } else {
    console.error('❌ URL normalization failed:', normalizedUrl);
    return false;
  }

  // Test confidence score calculation
  const confidence = calculateConfidenceScore({
    nameMatch: 1.0,
    professionMatch: 0.8,
    locationMatch: 0.6,
    sourceCredibility: 0.9,
    dataCompleteness: 0.7,
  });
  if (confidence > 0 && confidence <= 1) {
    console.log('✅ Confidence score calculation works correctly');
  } else {
    console.error('❌ Confidence score calculation failed:', confidence);
    return false;
  }

  // Test result merging
  const results: PersonSearchResult[] = [
    {
      id: 'id1',
      name: 'John Doe',
      profession: 'Engineer',
      primarySource: 'linkedin',
      confidence: 0.8,
      previewData: {
        company: 'Tech Corp',
        platforms: ['linkedin'],
      },
    },
    {
      id: 'id2',
      name: 'John Doe',
      profession: 'Engineer',
      primarySource: 'github',
      confidence: 0.9,
      previewData: {
        location: 'SF',
        platforms: ['github'],
      },
    },
  ];

  const merged = mergePersonSearchResults(results);
  if (merged.confidence === 0.9 && merged.previewData.platforms.length === 2) {
    console.log('✅ Result merging works correctly');
  } else {
    console.error('❌ Result merging failed:', merged);
    return false;
  }

  // Test credibility score creation
  const credScore = createCredibilityScore('linkedin', {
    isVerified: true,
    hasProfileImage: true,
    hasDetailedInfo: true,
  });
  if (credScore.score > 0.9 && credScore.verificationStatus === 'verified') {
    console.log('✅ Credibility score creation works correctly');
  } else {
    console.error('❌ Credibility score creation failed:', credScore);
    return false;
  }

  // Test session ID generation
  const sessionId = generateSessionId();
  if (sessionId.startsWith('session-') && sessionId.length > 15) {
    console.log('✅ Session ID generation works correctly');
  } else {
    console.error('❌ Session ID generation failed:', sessionId);
    return false;
  }

  return true;
}

function main() {
  console.log('🚀 Starting validation of person search data models and utilities\n');

  const schemasValid = validateSchemas();
  const utilitiesValid = validateUtilities();

  if (schemasValid && utilitiesValid) {
    console.log('\n🎉 All validations passed! The data models and utilities are working correctly.');
    process.exit(0);
  } else {
    console.log('\n💥 Some validations failed. Please check the errors above.');
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}