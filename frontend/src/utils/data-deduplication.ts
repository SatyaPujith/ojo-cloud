// Data deduplication and date validation utilities

export interface TimelineEvent {
  year: number;
  title: string;
  description: string;
  category: 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone';
  location?: string;
  details: string;
  sourceUrl?: string;
  sourceSnippet?: string;
  confidence?: number;
  sources?: string[];
}

export interface DeduplicationResult {
  deduplicated: TimelineEvent[];
  duplicatesRemoved: number;
  dateConflicts: Array<{
    event: string;
    conflictingDates: number[];
    resolvedDate: number;
    confidence: number;
  }>;
}

/**
 * Calculate similarity between two strings using Levenshtein distance
 */
function calculateSimilarity(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;
  
  if (len1 === 0) return len2;
  if (len2 === 0) return len1;
  
  const matrix = Array(len2 + 1).fill(null).map(() => Array(len1 + 1).fill(null));
  
  for (let i = 0; i <= len1; i++) matrix[0][i] = i;
  for (let j = 0; j <= len2; j++) matrix[j][0] = j;
  
  for (let j = 1; j <= len2; j++) {
    for (let i = 1; i <= len1; i++) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1,     // deletion
        matrix[j - 1][i] + 1,     // insertion
        matrix[j - 1][i - 1] + indicator // substitution
      );
    }
  }
  
  const maxLen = Math.max(len1, len2);
  return (maxLen - matrix[len2][len1]) / maxLen;
}

/**
 * Check if two events are likely duplicates based on content similarity
 */
function areEventsSimilar(event1: TimelineEvent, event2: TimelineEvent): boolean {
  const title1 = event1.title.toLowerCase().trim();
  const title2 = event2.title.toLowerCase().trim();
  const desc1 = event1.description.toLowerCase().trim();
  const desc2 = event2.description.toLowerCase().trim();
  
  // Quick check for exact or near-exact matches
  if (title1 === title2 || desc1 === desc2) {
    return true;
  }
  
  // Check for key phrases that indicate the same event
  const keyPhrases = [
    'raise yoga hack', 'pulse yoga hack', 'team entrepreneurial', 
    'cartify', 'winning team', 'featured in team'
  ];
  
  for (const phrase of keyPhrases) {
    if ((title1.includes(phrase) && title2.includes(phrase)) ||
        (desc1.includes(phrase) && desc2.includes(phrase))) {
      // If both mention the same key phrase, they're likely the same event
      return true;
    }
  }
  
  // Check for exact or near-exact title matches (very strong indicator)
  const titleSimilarity = calculateSimilarity(title1, title2);
  
  // Check for specific hackathon/competition names (strong indicators)
  const competitionNames = [
    'pulse yoga hack', 'raise yoga hack', 'hackvision', 'hackathon', 
    'entrepreneurial', 'team entrepreneurial', 'cartify'
  ];
  const hasCommonCompetition = competitionNames.some(comp => 
    title1.includes(comp) && title2.includes(comp)
  );
  
  // Check for common achievement patterns
  const achievementPatterns = [
    'winning team', 'part of winning', 'featured in team', 'participated in',
    'congratulated for', 'mentioned as part'
  ];
  const hasCommonAchievement = achievementPatterns.some(pattern => 
    title1.includes(pattern) && title2.includes(pattern)
  );
  
  // Check for university/institution names
  const institutionNames = ['parul university', 'iare', 'institute'];
  const hasCommonInstitution = institutionNames.some(inst => 
    (title1.includes(inst) && title2.includes(inst)) ||
    (desc1.includes(inst) && desc2.includes(inst))
  );
  
  // Check description similarity
  const descSimilarity = calculateSimilarity(desc1, desc2);
  
  // Check for common keywords in descriptions
  const keywords1 = desc1.split(/\s+/).filter(w => w.length > 3);
  const keywords2 = desc2.split(/\s+/).filter(w => w.length > 3);
  const commonKeywords = keywords1.filter(k => keywords2.includes(k));
  const keywordSimilarity = commonKeywords.length / Math.max(keywords1.length, keywords2.length, 1);
  
  // Enhanced similarity detection:
  // 1. Very high title similarity (>80%) - likely exact duplicates
  // 2. Same competition/hackathon name mentioned
  // 3. Same achievement pattern + competition (e.g., "winning team" + "hackathon")
  // 4. Same institution + high content similarity
  // 5. High description similarity (>70%)
  // 6. Original thresholds as fallback
  return (
    titleSimilarity > 0.8 ||
    hasCommonCompetition ||
    (hasCommonAchievement && hasCommonCompetition) ||
    (hasCommonInstitution && (titleSimilarity > 0.4 || descSimilarity > 0.4)) ||
    descSimilarity > 0.7 ||
    (titleSimilarity > 0.6) ||
    (descSimilarity > 0.5) ||
    (keywordSimilarity > 0.4 && (titleSimilarity > 0.3 || descSimilarity > 0.3))
  );
}

/**
 * Validate and resolve date conflicts for similar events
 */
function resolveDateConflicts(events: TimelineEvent[]): {
  resolvedYear: number;
  confidence: number;
  conflictingYears: number[];
} {
  const years = events.map(e => e.year).filter(y => y && y > 1800 && y <= new Date().getFullYear() + 10);
  
  if (years.length === 0) {
    return {
      resolvedYear: new Date().getFullYear(),
      confidence: 0.1,
      conflictingYears: []
    };
  }
  
  if (years.length === 1) {
    return {
      resolvedYear: years[0],
      confidence: 0.9,
      conflictingYears: []
    };
  }
  
  // Count frequency of each year
  const yearCounts = years.reduce((acc, year) => {
    acc[year] = (acc[year] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);
  
  const uniqueYears = Object.keys(yearCounts).map(Number).sort();
  const mostFrequentYear = Number(Object.keys(yearCounts).reduce((a, b) => 
    yearCounts[Number(a)] > yearCounts[Number(b)] ? a : b
  ));
  
  // If years are very close (within 2 years), use the most frequent one
  const yearRange = Math.max(...uniqueYears) - Math.min(...uniqueYears);
  if (yearRange <= 2) {
    return {
      resolvedYear: mostFrequentYear,
      confidence: 0.8,
      conflictingYears: uniqueYears.filter(y => y !== mostFrequentYear)
    };
  }
  
  // If years are spread out, use median but lower confidence
  const sortedYears = [...years].sort((a, b) => a - b);
  const medianYear = sortedYears[Math.floor(sortedYears.length / 2)];
  
  return {
    resolvedYear: medianYear,
    confidence: 0.5,
    conflictingYears: uniqueYears.filter(y => y !== medianYear)
  };
}

/**
 * Merge similar events into a single event with combined information
 */
function mergeEvents(events: TimelineEvent[]): TimelineEvent {
  if (events.length === 1) return events[0];
  
  const dateResolution = resolveDateConflicts(events);
  
  // Use the longest, most detailed description
  const bestEvent = events.reduce((best, current) => {
    const currentScore = (current.description?.length || 0) + (current.details?.length || 0);
    const bestScore = (best.description?.length || 0) + (best.details?.length || 0);
    return currentScore > bestScore ? current : best;
  });
  
  // Combine all sources
  const allSources = events
    .map(e => e.sourceUrl)
    .filter(Boolean)
    .filter((url, index, arr) => arr.indexOf(url) === index); // Remove duplicates
  
  const allSourceNames = events
    .map(e => e.sources)
    .flat()
    .filter(Boolean)
    .filter((source, index, arr) => arr.indexOf(source) === index);
  
  // Combine unique details
  const allDetails = events
    .map(e => e.details)
    .filter(Boolean)
    .filter((detail, index, arr) => arr.indexOf(detail) === index)
    .join(' | ');
  
  return {
    ...bestEvent,
    year: dateResolution.resolvedYear,
    confidence: dateResolution.confidence,
    sources: allSourceNames,
    details: allDetails || bestEvent.details,
    sourceUrl: allSources[0], // Use first source URL
    title: bestEvent.title + (dateResolution.conflictingYears.length > 0 ? ' *' : ''), // Mark conflicts
  };
}

/**
 * Main deduplication function
 */
export function deduplicateTimelineEvents(events: TimelineEvent[]): DeduplicationResult {
  if (!events || events.length === 0) {
    return {
      deduplicated: [],
      duplicatesRemoved: 0,
      dateConflicts: []
    };
  }
  
  console.log('🔍 Starting deduplication with', events.length, 'events');
  events.forEach((event, i) => {
    console.log(`  ${i + 1}. ${event.year}: ${event.title}`);
  });
  
  // First, correct obvious date parsing errors
  const correctedEvents = correctObviousDateErrors(events);
  
  const groups: TimelineEvent[][] = [];
  const processed = new Set<number>();
  const dateConflicts: Array<{
    event: string;
    conflictingDates: number[];
    resolvedDate: number;
    confidence: number;
  }> = [];
  
  // Group similar events (use corrected events)
  for (let i = 0; i < correctedEvents.length; i++) {
    if (processed.has(i)) continue;
    
    const currentGroup = [correctedEvents[i]];
    processed.add(i);
    
    // Find similar events
    for (let j = i + 1; j < correctedEvents.length; j++) {
      if (processed.has(j)) continue;
      
      if (areEventsSimilar(correctedEvents[i], correctedEvents[j])) {
        currentGroup.push(correctedEvents[j]);
        processed.add(j);
      }
    }
    
    groups.push(currentGroup);
  }
  
  // Merge groups and track conflicts
  const deduplicated = groups.map(group => {
    if (group.length > 1) {
      const dateResolution = resolveDateConflicts(group);
      
      if (dateResolution.conflictingYears.length > 0) {
        dateConflicts.push({
          event: group[0].title,
          conflictingDates: [dateResolution.resolvedYear, ...dateResolution.conflictingYears],
          resolvedDate: dateResolution.resolvedYear,
          confidence: dateResolution.confidence
        });
      }
    }
    
    return mergeEvents(group);
  });
  
  // Sort by year
  deduplicated.sort((a, b) => a.year - b.year);
  
  console.log('✅ Deduplication complete:');
  console.log(`  Original events: ${events.length}`);
  console.log(`  After deduplication: ${deduplicated.length}`);
  console.log(`  Duplicates removed: ${events.length - deduplicated.length}`);
  
  deduplicated.forEach((event, i) => {
    console.log(`  ${i + 1}. ${event.year}: ${event.title}`);
  });
  
  return {
    deduplicated,
    duplicatesRemoved: events.length - deduplicated.length,
    dateConflicts
  };
}

/**
 * Attempt to correct obvious date parsing errors
 */
function correctObviousDateErrors(events: TimelineEvent[]): TimelineEvent[] {
  const currentYear = new Date().getFullYear();
  
  return events.map(event => {
    let correctedYear = event.year;
    
    // If birth year is in future, estimate based on education events
    if (event.category === 'birth' && event.year > currentYear) {
      const educationEvents = events.filter(e => e.category === 'education' && e.year <= currentYear);
      if (educationEvents.length > 0) {
        const earliestEducation = Math.min(...educationEvents.map(e => e.year));
        correctedYear = earliestEducation - 18; // Assume started college at 18
      } else {
        correctedYear = currentYear - 20; // Default assumption
      }
    }
    
    // If education year is in future but person should be in college now
    if (event.category === 'education' && event.year > currentYear) {
      // Try to extract correct year from description
      const yearMatches = event.description?.match(/\b(20\d{2})\b/g);
      if (yearMatches) {
        const validYears = yearMatches
          .map(y => parseInt(y))
          .filter(y => y >= 2000 && y <= currentYear);
        if (validYears.length > 0) {
          correctedYear = Math.max(...validYears); // Use the most recent valid year
        }
      }
      
      // If no valid year found in description, use reasonable default
      if (correctedYear > currentYear) {
        correctedYear = currentYear - 1; // Assume started last year
      }
    }
    
    // Detect social media account creation dates being used as enrollment dates
    if (event.category === 'education' && event.year < 2020) {
      const title = event.title.toLowerCase();
      const description = event.description.toLowerCase();
      
      // Check if this looks like a university enrollment but has an old date
      const universityKeywords = ['university', 'college', 'institute', 'parul', 'iare'];
      const hasUniversityKeyword = universityKeywords.some(keyword => 
        title.includes(keyword) || description.includes(keyword)
      );
      
      // Check if the year seems too old for current student (likely social media creation date)
      const yearsSinceEvent = currentYear - event.year;
      if (hasUniversityKeyword && yearsSinceEvent > 8) {
        // Try to find a more recent year in the description
        const yearMatches = description.match(/\b(202[0-9])\b/g);
        if (yearMatches) {
          const recentYears = yearMatches.map(y => parseInt(y)).filter(y => y >= 2020 && y <= currentYear);
          if (recentYears.length > 0) {
            correctedYear = Math.max(...recentYears);
          }
        } else {
          // Default to recent enrollment if no specific year found
          correctedYear = Math.max(2020, currentYear - 4); // Assume 4-year program
        }
      }
    }
    
    return {
      ...event,
      year: correctedYear
    };
  });
}

/**
 * Validate timeline chronology and flag suspicious dates
 */
export function validateTimelineChronology(
  events: TimelineEvent[], 
  personBirthYear?: number
): {
  validatedEvents: TimelineEvent[];
  warnings: Array<{
    event: string;
    issue: string;
    suggestion?: string;
  }>;
} {
  const warnings: Array<{
    event: string;
    issue: string;
    suggestion?: string;
  }> = [];
  
  const currentYear = new Date().getFullYear();
  const estimatedBirthYear = personBirthYear || (events.find(e => e.category === 'birth')?.year);
  
  const validatedEvents = events.map(event => {
    let eventYear = event.year;
    
    // Special handling for birth events in the future
    if (event.category === 'birth' && eventYear > currentYear) {
      // If birth is in future, estimate a reasonable birth year
      const estimatedAge = 20; // Default assumption for college student
      eventYear = currentYear - estimatedAge;
      warnings.push({
        event: event.title,
        issue: `Birth year was in the future (${event.year}), corrected to ${eventYear}`,
        suggestion: `Estimated based on typical college age. Please verify actual birth year.`
      });
    }
    // Check for other future dates
    else if (eventYear > currentYear) {
      warnings.push({
        event: event.title,
        issue: `Event dated in the future (${eventYear})`,
        suggestion: `Verify if this should be ${currentYear} or earlier`
      });
    }
    
    // Check for unrealistic early dates
    if (eventYear < 1800) {
      warnings.push({
        event: event.title,
        issue: `Event dated before 1800 (${eventYear})`,
        suggestion: 'Verify the century - this might be a parsing error'
      });
    }
    
    // Check for social media account creation dates used as enrollment dates
    if (event.category === 'education' && event.year !== eventYear) {
      warnings.push({
        event: event.title,
        issue: `Education date corrected from ${event.year} to ${eventYear} (likely social media account creation date was used instead of enrollment date)`,
        suggestion: 'Original date may have been Twitter/social media account creation year rather than actual enrollment'
      });
    }
    
    // Check chronology relative to birth year
    if (estimatedBirthYear) {
      const ageAtEvent = eventYear - estimatedBirthYear;
      
      if (event.category === 'education') {
        if (ageAtEvent < 5) {
          // Education too early - likely a parsing error, adjust to reasonable age
          const correctedYear = estimatedBirthYear + 18; // Typical college start age
          if (correctedYear <= currentYear) {
            eventYear = correctedYear;
            warnings.push({
              event: event.title,
              issue: `Education at age ${ageAtEvent} was too early, corrected to age 18 (${eventYear})`,
              suggestion: 'Verify if this is the correct start date for higher education'
            });
          }
        } else if (ageAtEvent > 40) {
          warnings.push({
            event: event.title,
            issue: `Education event at age ${ageAtEvent} seems unusual`,
            suggestion: 'Verify the date or if this is continuing education'
          });
        }
      }
      
      if (event.category === 'career' && ageAtEvent < 14) {
        warnings.push({
          event: event.title,
          issue: `Career event at age ${ageAtEvent} seems too early`,
          suggestion: 'Verify if this is the correct date'
        });
      }
      
      if (ageAtEvent < 0) {
        warnings.push({
          event: event.title,
          issue: `Event occurred before birth (${ageAtEvent} years)`,
          suggestion: 'Check if birth year or event year is incorrect'
        });
      }
    }
    
    return {
      ...event,
      year: eventYear // Use the potentially corrected year
    };
  });
  
  return {
    validatedEvents,
    warnings
  };
}