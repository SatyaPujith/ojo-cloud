# Data Deduplication & Quality Features

## Overview

This application now includes advanced data deduplication and quality validation features to address common issues when aggregating person data from multiple sources.

## Key Features

### 1. Duplicate Event Detection & Removal

**Problem Solved**: Same events (like hackathon wins, job changes, achievements) appearing multiple times from different sources.

**How it works**:
- Uses advanced text similarity algorithms (Levenshtein distance)
- Analyzes title similarity, description similarity, and common keywords
- Groups similar events and merges them into single, comprehensive entries
- Preserves the most detailed information from all sources

**Example**:
```
Before Deduplication:
- "Won TechCrunch Hackathon" (from TechCrunch)
- "TechCrunch Hackathon Winner" (from VentureBeat) 
- "Hackathon Victory at TechCrunch" (from Forbes)

After Deduplication:
- "Won TechCrunch Hackathon" (merged from 3 sources)
```

### 2. Date Conflict Resolution

**Problem Solved**: Same events having different dates across sources, leading to timeline confusion.

**How it works**:
- Detects when similar events have conflicting dates
- Uses frequency analysis and source reliability to resolve conflicts
- Provides confidence scores for resolved dates
- Flags low-confidence resolutions for user review

**Example**:
```
Conflicting Sources:
- LinkedIn: "Started at Google in 2022"
- Company Blog: "Joined Google in 2023"

Resolution:
- Resolved Date: 2023 (most frequent)
- Confidence: 80%
- Conflicting dates flagged for review
```

### 3. Timeline Validation

**Problem Solved**: Chronologically impossible or suspicious dates in timelines.

**Validation Checks**:
- **Future dates**: Events dated beyond current year
- **Age validation**: Education/career events at unrealistic ages
- **Chronology**: Events occurring before birth
- **Historical accuracy**: Events before 1800 (likely parsing errors)

**Example Warnings**:
- "Education event at age 5 seems unusual"
- "Event dated in the future (2026)"
- "Event occurred before birth (-5 years)"

### 4. Data Quality Indicator

**Visual Feedback**: Users see a data quality score and detailed breakdown of:
- Number of duplicates removed
- Date conflicts resolved
- Validation warnings
- Overall quality percentage

## Technical Implementation

### Core Functions

1. **`deduplicateTimelineEvents()`**
   - Main deduplication function
   - Returns deduplicated events + metadata

2. **`validateTimelineChronology()`**
   - Validates timeline logic
   - Returns warnings for suspicious dates

3. **`calculateSimilarity()`**
   - Text similarity using Levenshtein distance
   - Optimized for event descriptions

### Integration Points

- **API Layer**: `utils/api.ts` - Automatic processing during data mapping
- **UI Components**: `DataQualityIndicator` - Visual feedback to users
- **Profile Page**: Shows quality metrics alongside timeline

## Configuration

### Similarity Thresholds

Current settings (adjustable in `data-deduplication.ts`):
- Title similarity: 60%
- Description similarity: 50%
- Keyword overlap: 40%

### Validation Rules

- Future date tolerance: Current year + 0
- Minimum realistic age for education: 5 years
- Minimum realistic age for career: 14 years
- Historical cutoff: 1800

## Usage Examples

### For Developers

```typescript
import { deduplicateTimelineEvents, validateTimelineChronology } from './utils/data-deduplication';

// Process timeline data
const result = deduplicateTimelineEvents(rawEvents);
console.log(`Removed ${result.duplicatesRemoved} duplicates`);

// Validate chronology
const validation = validateTimelineChronology(result.deduplicated, birthYear);
console.log(`Found ${validation.warnings.length} warnings`);
```

### For Users

1. **Search for a person** - System automatically processes data
2. **View profile** - See data quality indicator at top
3. **Click "Details"** - Expand to see specific issues resolved
4. **Review timeline** - Conflicted dates marked with asterisk (*)

## Benefits

1. **Accuracy**: Eliminates redundant information
2. **Reliability**: Flags suspicious dates for review
3. **Transparency**: Shows users what processing occurred
4. **Trust**: Builds confidence through quality metrics
5. **Efficiency**: Cleaner, more focused timelines

## Future Enhancements

- Machine learning for better similarity detection
- Source reliability scoring
- User feedback integration for improving algorithms
- Real-time conflict resolution suggestions