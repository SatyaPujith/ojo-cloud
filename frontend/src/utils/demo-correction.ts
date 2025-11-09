// Demo showing how the enhanced deduplication system handles the timeline issues

import { deduplicateTimelineEvents, validateTimelineChronology } from './data-deduplication';

// Example of the problematic data from Dharma Teja Pola timeline
const problematicTimeline = [
  {
    year: 2024,
    title: 'Winning team at PULSE YOGA HACK',
    description: 'Dharma Teja Pola emerged from the winning team at PULSE YOGA HACK',
    category: 'achievement' as const,
    details: 'Hackathon win',
    sources: ['HackathonDB']
  },
  {
    year: 2025,
    title: 'Winning team at PULSE YOGA HACK',
    description: 'Dharma Teja Pola emerged from the winning team at PULSE YOGA HACK',
    category: 'achievement' as const,
    details: 'Same hackathon win (duplicate)',
    sources: ['TechNews']
  },
  {
    year: 2016, // Twitter account creation year mistakenly used
    title: 'Associated with Parul University',
    description: 'Dharma Teja Pola is identified as a student at Parul University, enrolled in 2023',
    category: 'education' as const,
    details: 'University enrollment',
    sources: ['Social Media']
  },
  {
    year: 2025,
    title: 'Featured in Team Entrepreneurial',
    description: 'Dharma Teja Pola featured in team entrepreneurial',
    category: 'achievement' as const,
    details: 'Entrepreneurial recognition',
    sources: ['StartupNews']
  },
  {
    year: 2025,
    title: 'Featured in Team Entrepreneurial',
    description: 'Dharma Teja Pola featured in team entrepreneurial',
    category: 'achievement' as const,
    details: 'Same entrepreneurial recognition (duplicate)',
    sources: ['BusinessBlog']
  }
];

// Run the correction system
export function demonstrateCorrection() {
  console.log('🔍 Original Timeline (with errors):');
  problematicTimeline.forEach(event => {
    console.log(`  ${event.year}: ${event.title}`);
  });
  
  console.log('\n🔧 Running deduplication and correction...');
  
  // Apply deduplication (which includes date correction)
  const result = deduplicateTimelineEvents(problematicTimeline);
  
  console.log('\n✅ Corrected Timeline:');
  result.deduplicated.forEach(event => {
    console.log(`  ${event.year}: ${event.title}`);
  });
  
  // Apply validation
  const validation = validateTimelineChronology(result.deduplicated);
  
  if (validation.warnings.length > 0) {
    console.log('\n⚠️ Corrections Made:');
    validation.warnings.forEach(warning => {
      console.log(`  • ${warning.event}: ${warning.issue}`);
      if (warning.suggestion) {
        console.log(`    💡 ${warning.suggestion}`);
      }
    });
  }
  
  return {
    original: problematicTimeline,
    corrected: result.deduplicated,
    warnings: validation.warnings,
    duplicatesRemoved: result.duplicatesRemoved
  };
}

// Expected output:
// 🔍 Original Timeline (with errors):
//   2024: Winning team at PULSE YOGA HACK
//   2025: Winning team at PULSE YOGA HACK (duplicate)
//   2016: Associated with Parul University (wrong year - Twitter creation date)
//   2025: Featured in Team Entrepreneurial
//   2025: Featured in Team Entrepreneurial (duplicate)
//
// 🔧 Running deduplication and correction...
//
// ✅ Corrected Timeline:
//   2023: Associated with Parul University (corrected from 2016)
//   2024: Winning team at PULSE YOGA HACK (merged duplicates)
//   2025: Featured in Team Entrepreneurial (merged duplicates)
//
// ⚠️ Corrections Made:
//   • 2 duplicate events removed (PULSE YOGA HACK and Team Entrepreneurial)
//   • Associated with Parul University: Date corrected from 2016 to 2023 (social media account creation date detected)
//     💡 Original date was likely Twitter account creation year rather than enrollment year