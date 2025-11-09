import { describe, test, expect } from 'vitest';
import { deduplicateTimelineEvents, validateTimelineChronology } from '../data-deduplication';

describe('Data Deduplication', () => {
  test('should remove duplicate hackathon events', () => {
    const events = [
      {
        year: 2023,
        title: 'Won TechCrunch Hackathon',
        description: 'John Doe won the TechCrunch Disrupt Hackathon with his AI project',
        category: 'achievement' as const,
        details: 'Built an AI-powered app that won first place',
        sourceUrl: 'https://techcrunch.com/hackathon-winners',
        sources: ['TechCrunch']
      },
      {
        year: 2023,
        title: 'TechCrunch Hackathon Winner',
        description: 'John Doe was awarded first place at TechCrunch Disrupt Hackathon for his innovative AI solution',
        category: 'achievement' as const,
        details: 'Created AI application that impressed judges',
        sourceUrl: 'https://venturebeat.com/hackathon-news',
        sources: ['VentureBeat']
      },
      {
        year: 2023,
        title: 'Hackathon Victory at TechCrunch',
        description: 'Winner of the TechCrunch Disrupt Hackathon, John Doe showcased his AI project',
        category: 'achievement' as const,
        details: 'AI project won top prize at major hackathon',
        sourceUrl: 'https://forbes.com/tech-winners',
        sources: ['Forbes']
      }
    ];

    const result = deduplicateTimelineEvents(events);
    
    expect(result.deduplicated).toHaveLength(1);
    expect(result.duplicatesRemoved).toBe(2);
    expect(result.deduplicated[0].title).toContain('TechCrunch');
    expect(result.deduplicated[0].title).toContain('Hackathon');
  });

  test('should resolve date conflicts', () => {
    const events = [
      {
        year: 2022,
        title: 'Started at Google',
        description: 'John joined Google as a software engineer',
        category: 'career' as const,
        details: 'Began working at Google',
        sources: ['LinkedIn']
      },
      {
        year: 2023,
        title: 'Joined Google',
        description: 'John started his career at Google as a software engineer',
        category: 'career' as const,
        details: 'Started position at Google',
        sources: ['Company Blog']
      }
    ];

    const result = deduplicateTimelineEvents(events);
    
    expect(result.deduplicated).toHaveLength(1);
    expect(result.dateConflicts).toHaveLength(1);
    expect(result.dateConflicts[0].conflictingDates).toContain(2022);
    expect(result.dateConflicts[0].conflictingDates).toContain(2023);
  });

  test('should validate and correct timeline chronology', () => {
    const currentYear = new Date().getFullYear();
    const futureYear = currentYear + 2;
    const events = [
      {
        year: futureYear, // Birth in future - should be corrected
        title: 'Born in Hyderabad',
        description: 'Person was born',
        category: 'birth' as const,
        details: 'Birth event'
      },
      {
        year: futureYear, // Education in future - should be corrected
        title: 'Started B.Tech',
        description: 'Started B.Tech in Computer Science at IARE in 2023',
        category: 'education' as const,
        details: 'College education'
      }
    ];

    const result = deduplicateTimelineEvents(events);
    
    // Should correct the dates
    expect(result.deduplicated[0].year).toBeLessThan(futureYear); // Birth corrected
    expect(result.deduplicated[1].year).toBeLessThan(futureYear); // Education corrected
    
    // Specifically check if education was corrected to 2023 (from description)
    const educationEvent = result.deduplicated.find(e => e.title.includes('B.Tech'));
    expect(educationEvent?.year).toBe(2023); // Should extract 2023 from description
  });

  test('should handle Dharma Teja Pola timeline issues', () => {
    const events = [
      {
        year: 2024,
        title: 'Winning Team at RAISE YOGA HACK',
        description: 'Dharma Teja Pola emerged from the winning team at RAISE YOGA HACK',
        category: 'achievement' as const,
        details: 'Hackathon win'
      },
      {
        year: 2025,
        title: 'Part of Winning Team at RAISE YOGA HACK',
        description: 'Dharma Teja Pola was part of the winning team at RAISE YOGA HACK',
        category: 'achievement' as const,
        details: 'Same hackathon win'
      },
      {
        year: 2024,
        title: 'Featured in Team Entrepreneurial',
        description: 'Dharma Teja Pola featured in team entrepreneurial',
        category: 'achievement' as const,
        details: 'Entrepreneurial recognition'
      },
      {
        year: 2024,
        title: 'Mentioned as part of Team Entrepreneurial',
        description: 'Dharma Teja Pola mentioned as part of team entrepreneurial',
        category: 'achievement' as const,
        details: 'Same entrepreneurial recognition'
      },
      {
        year: 2025,
        title: 'Featured in Team Entrepreneurial',
        description: 'Dharma Teja Pola featured in team entrepreneurial',
        category: 'achievement' as const,
        details: 'Another duplicate'
      }
    ];

    const result = deduplicateTimelineEvents(events);
    
    // Should remove duplicates - expecting at least 2 duplicates removed
    expect(result.duplicatesRemoved).toBeGreaterThanOrEqual(2);
    
    // Should have significantly fewer events than original
    expect(result.deduplicated.length).toBeLessThanOrEqual(3);
    
    // Check that RAISE YOGA HACK events were merged
    const hackEvents = result.deduplicated.filter(e => 
      e.title.toLowerCase().includes('raise yoga hack')
    );
    expect(hackEvents.length).toBe(1); // Should be merged into 1 event
    
    // Check that Team Entrepreneurial events were merged
    const entrepreneurialEvents = result.deduplicated.filter(e => 
      e.title.toLowerCase().includes('team entrepreneurial')
    );
    expect(entrepreneurialEvents.length).toBe(1); // Should be merged into 1 event
  });

  test('should keep distinct events separate', () => {
    const events = [
      {
        year: 2020,
        title: 'Graduated from MIT',
        description: 'Received Bachelor of Science in Computer Science',
        category: 'education' as const,
        details: 'MIT graduation',
        sources: ['MIT']
      },
      {
        year: 2021,
        title: 'Started at Facebook',
        description: 'Joined Facebook as a software engineer',
        category: 'career' as const,
        details: 'Facebook career start',
        sources: ['Facebook']
      }
    ];

    const result = deduplicateTimelineEvents(events);
    
    expect(result.deduplicated).toHaveLength(2);
    expect(result.duplicatesRemoved).toBe(0);
    expect(result.dateConflicts).toHaveLength(0);
  });
});