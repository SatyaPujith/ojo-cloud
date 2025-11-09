// API service to connect to TIDB backend
import { deduplicateTimelineEvents, validateTimelineChronology } from './data-deduplication';

// Define the types based on the backend data structure
export interface Profile {
  id: string;
  name: string;
  summary?: string;
  bio?: string;
  birth_year?: number;
  birth_place?: string;
  occupation?: string;
  nationality?: string;
  image_url?: string;
  hero_image_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: string;
  person_id: string;
  title?: string;
  description?: string;
  date: string;
  year?: number;
  event_text?: string;
  location?: string;
  categories: string[];
  source_url?: string;
  source_snippet?: string;
  created_at: string;
  updated_at: string;
}

export interface Source {
  name: string;
  url: string;
  reliability: 'high' | 'medium' | 'low';
  lastUpdated: string;
  icon: string;
  verified: boolean;
  dataPoints: number;
}

// Get the API base URL from environment variables or use a default
// This will be replaced by Vite during build time
export const API_BASE_URL = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api').replace(/\/$/, '');

// API functions
export const api = {
  // Search for profiles
  async searchProfiles(query: string): Promise<{ 
    success?: boolean;
    profiles?: Profile[];
    candidates?: any[];
    persons?: any[];
    requiresDisambiguation?: boolean;
    error?: string;
  }> {
    try {
      console.log('Searching profiles with query:', query);
      console.log('API URL:', `${API_BASE_URL}/search?q=${encodeURIComponent(query)}`);
      const response = await fetch(`${API_BASE_URL}/search?q=${encodeURIComponent(query)}`);
      console.log('Search response status:', response.status);
      if (!response.ok) {
        throw new Error(`Search failed: ${response.statusText}`);
      }
      const data = await response.json();
      console.log('Search results:', data);
      return data;
    } catch (error) {
      console.error('Error searching profiles:', error);
      throw error;
    }
  },

  // Get profile by ID
  async getProfile(id: string): Promise<{ profile: Profile, events: Event[] }> {
    try {
      const response = await fetch(`${API_BASE_URL}/profiles/${id}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch profile: ${response.statusText}`);
      }
      const data = await response.json();
      console.log('Raw profile API response:', data);
      return data;
    } catch (error) {
      console.error('Error fetching profile:', error);
      throw error;
    }
  },

  // Get events for a profile
  async getEvents(profileId: string, includeProvenance: boolean = false): Promise<Event[]> {
    try {
      const url = `${API_BASE_URL}/profiles/${profileId}/events${includeProvenance ? '?includeProvenance=true' : ''}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch events: ${response.statusText}`);
      }
      const data = await response.json();
      return data.events;
    } catch (error) {
      console.error('Error fetching events:', error);
      throw error;
    }
  },

  // Helper function to convert backend data to frontend format
  mapProfileData(profile: Profile, events: Event[]): {
    profile: {
      name: string;
      age?: number;
      nationality?: string;
      occupation: string[];
      bio: string;
      avatar?: string;
      birthYear?: number;
      location?: string;
    },
    timeline: {
      year: number;
      title: string;
      description: string;
      category: 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone';
      location?: string;
      details: string;
      sourceUrl?: string;
      sourceSnippet?: string;
    }[],
    sources: Source[],
    dataQuality: {
      duplicatesRemoved: number;
      dateConflicts: Array<{
        event: string;
        conflictingDates: number[];
        resolvedDate: number;
        confidence: number;
      }>;
      warnings: Array<{
        event: string;
        issue: string;
        suggestion?: string;
      }>;
    }
  } {
    // Map profile data to the format expected by the frontend
    const mappedProfile = {
      name: profile.name,
      age: profile.birth_year ? new Date().getFullYear() - profile.birth_year : undefined,
      nationality: profile.nationality,
      occupation: profile.occupation ? profile.occupation.split(',').map(o => o.trim()) : [],
      bio: profile.summary || profile.bio || 'No biography available',
      avatar: profile.image_url || profile.hero_image_url,
      birthYear: profile.birth_year,
      location: profile.birth_place
    };

    // Map events to timeline format
    console.log('Mapping events from backend:', events);
    console.log('Number of events received:', events?.length || 0);
    console.log('Event structure:', events?.[0]);
    
    let timeline: Array<{
      year: number;
      title: string;
      description: string;
      category: 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone';
      location?: string;
      details: string;
      sourceUrl?: string;
      sourceSnippet?: string;
    }> = [];

    if (events && events.length > 0) {
      // Parse the long event text into timeline events
      timeline = events.flatMap(event => {
        if (event.event_text && event.event_text.length > 100) {
          // Parse long biography text into key timeline events
          const sentences = event.event_text.split(/[.!?]+/).filter(s => s.trim().length > 0);
          const yearRegex = /\b(18\d{2}|19\d{2}|20\d{2})\b/g;
          const timelineEvents: Array<{
            year: number;
            title: string;
            description: string;
            category: 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone';
            location?: string;
            details: string;
            sourceUrl?: string;
            sourceSnippet?: string;
          }> = [];
          
          let currentYear = profile.birth_year || 1879;
          let currentDescription = '';
          
          for (const sentence of sentences) {
            const yearMatch = sentence.match(yearRegex);
            if (yearMatch) {
              if (currentDescription) {
                timelineEvents.push({
                  year: currentYear,
                  title: currentDescription.substring(0, 50) + '...',
                  description: currentDescription,
                  category: mapEventCategory(event.categories || ['milestone']),
                  location: event.location,
                  details: currentDescription,
                  sourceUrl: event.source_url,
                  sourceSnippet: event.source_snippet
                });
              }
              currentYear = parseInt(yearMatch[0]);
              currentDescription = sentence.trim();
            } else if (sentence.trim().length > 10) {
              currentDescription += ' ' + sentence.trim();
            }
          }
          
          // Add the final event
          if (currentDescription) {
            timelineEvents.push({
              year: currentYear,
              title: currentDescription.substring(0, 50) + '...',
              description: currentDescription,
              category: mapEventCategory(event.categories || ['milestone']),
              location: event.location,
              details: currentDescription,
              sourceUrl: event.source_url,
              sourceSnippet: event.source_snippet
            });
          }
          
          return timelineEvents.length > 0 ? timelineEvents : [{
            year: new Date(event.date).getFullYear(),
            title: event.title || 'Key Event',
            description: event.event_text?.substring(0, 200) + '...' || 'No description',
            category: mapEventCategory(event.categories || ['milestone']),
            location: event.location,
            details: event.event_text || 'No additional details',
            sourceUrl: event.source_url,
            sourceSnippet: event.source_snippet
          }];
        } else {
          // Handle structured events
          return [{
            year: event.year || new Date(event.date).getFullYear(),
            title: event.title || event.event_text?.split('.')[0] || 'Event',
            description: event.description || event.event_text || 'No description available',
            category: mapEventCategory(event.categories || ['milestone']),
            location: event.location,
            details: event.description || event.event_text || event.source_snippet || 'No additional details available',
            sourceUrl: event.source_url,
            sourceSnippet: event.source_snippet
          }];
        }
      });
    } else {
      // Only add mock data if explicitly no events from backend
      console.log('No events from backend, adding minimal mock data');
      timeline = [
        {
          year: profile.birth_year || 1990,
          title: `Birth of ${profile.name}`,
          description: `${profile.name} was born`,
          category: 'birth' as const,
          location: profile.birth_place,
          details: `${profile.name} was born in ${profile.birth_place || 'unknown location'}`,
          sourceUrl: undefined,
          sourceSnippet: undefined
        }
      ];
    }
    
    console.log('Timeline data before deduplication:', timeline);
    
    // Apply deduplication and date validation
    const deduplicationResult = deduplicateTimelineEvents(timeline.map(event => ({
      ...event,
      sources: event.sourceUrl ? [new URL(event.sourceUrl).hostname] : []
    })));
    
    const validationResult = validateTimelineChronology(
      deduplicationResult.deduplicated, 
      profile.birth_year
    );
    
    // Log deduplication results
    if (deduplicationResult.duplicatesRemoved > 0) {
      console.log(`✅ Removed ${deduplicationResult.duplicatesRemoved} duplicate events`);
    }
    
    if (deduplicationResult.dateConflicts.length > 0) {
      console.log('📅 Date conflicts resolved:', deduplicationResult.dateConflicts);
    }
    
    if (validationResult.warnings.length > 0) {
      console.log('⚠️ Timeline validation warnings:', validationResult.warnings);
      // Log specific corrections made
      validationResult.warnings.forEach(warning => {
        if (warning.issue.includes('corrected')) {
          console.log(`🔧 Auto-corrected: ${warning.event} - ${warning.issue}`);
        }
      });
    }
    
    // Use the deduplicated and validated timeline
    timeline = validationResult.validatedEvents;
    
    console.log('Final timeline data after deduplication:', timeline);

    // Create mock sources based on profile data
     // In a real implementation, you would fetch actual sources data
     const sources: Source[] = [
       {
         name: 'Wikipedia',
         url: `https://en.wikipedia.org/wiki/${encodeURIComponent(profile.name)}`,
         reliability: 'high',
         lastUpdated: new Date().toISOString(),
         icon: '📚',
         verified: true,
         dataPoints: timeline.length
       },
       {
         name: 'Neural Database',
         url: '#',
         reliability: 'medium',
         lastUpdated: new Date().toISOString(),
         icon: '🧠',
         verified: true,
         dataPoints: Math.floor(timeline.length * 1.5)
       }
     ];

    return {
      profile: mappedProfile,
      timeline,
      sources,
      dataQuality: {
        duplicatesRemoved: deduplicationResult.duplicatesRemoved,
        dateConflicts: deduplicationResult.dateConflicts,
        warnings: validationResult.warnings
      }
    };
  },

  // Fetch comprehensive person data
  async fetchPersonData(personId: string, personName: string, sessionId?: string): Promise<{
    success: boolean;
    data?: any;
    progress?: {
      completed: number;
      total: number;
      currentSource?: string;
    };
    error?: any;
  }> {
    try {
      console.log('🚀 Starting Wikipedia-first strategy:', { personId, personName });
      
      // Step 1: Start data aggregation with Wikipedia-first strategy
      const startResponse = await fetch(`${API_BASE_URL}/fetch/person-data`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personId,
          personName,
          sources: []
        })
      });
      
      if (!startResponse.ok) {
        throw new Error(`Failed to start Wikipedia-first strategy: ${startResponse.status}`);
      }
      
      const startData = await startResponse.json();
      const newSessionId = startResponse.headers.get('X-Session-Id');
      
      console.log('📋 Response headers:', Object.fromEntries(startResponse.headers.entries()));
      console.log('📋 Session ID from header:', newSessionId);
      
      if (!newSessionId) {
        console.error('❌ No X-Session-Id header found in response');
        console.error('📋 Available headers:', Object.fromEntries(startResponse.headers.entries()));
        throw new Error('No session ID received from Wikipedia-first strategy. Check CORS configuration.');
      }
      
      console.log('✅ Wikipedia-first strategy started with session:', newSessionId);
      
      // Step 2: Poll for progress updates until completion
      let completed = false;
      let pollCount = 0;
      const maxPolls = 120; // Maximum 120 polls (2 minutes) - increased timeout
      
      while (!completed && pollCount < maxPolls) {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
        pollCount++;
        
        try {
          const progressResponse = await fetch(`${API_BASE_URL}/fetch/person-data?sessionId=${newSessionId}`);
          
          if (!progressResponse.ok) {
            console.warn(`⚠️ Progress check failed (${progressResponse.status}), continuing...`);
            continue;
          }
          
          const progressData = await progressResponse.json();
          
          if (progressData.success) {
            if (progressData.data) {
              // Completed!
              console.log('✅ Wikipedia-first strategy completed successfully!');
              console.log('📊 Timeline Events:', progressData.data.timeline?.length || 0);
              console.log('📚 Data Sources:', progressData.data.sources?.length || 0);
              
              return {
                success: true,
                data: progressData.data
              };
            } else if (progressData.progress) {
              // Still in progress
              console.log(`🔄 Wikipedia-first progress: ${progressData.progress.currentSource}`);
            }
          } else if (progressData.error) {
            console.warn(`⚠️ Progress error: ${progressData.error.message}, continuing...`);
          }
        } catch (progressError) {
          console.warn(`⚠️ Progress polling error:`, progressError);
          // Continue polling despite errors
        }
      }
      
      throw new Error('Wikipedia-first strategy timeout after 2 minutes');
      
    } catch (error) {
      console.error('❌ Wikipedia-first strategy failed:', error);
      console.log('🔄 Trying fallback Wikipedia-first approach...');
      
      // Fallback: Use the test-person-selection endpoint which implements Wikipedia-first directly
      try {
        const fallbackResponse = await fetch(`${API_BASE_URL}/test-person-selection`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            personName
          })
        });
        
        if (!fallbackResponse.ok) {
          throw new Error(`Fallback Wikipedia-first failed: ${fallbackResponse.status}`);
        }
        
        const fallbackData = await fallbackResponse.json();
        
        if (fallbackData.success && fallbackData.person && fallbackData.timeline) {
          console.log('✅ Fallback Wikipedia-first strategy succeeded!');
          console.log('📊 Timeline Events:', fallbackData.timeline?.length || 0);
          
          // Convert the response to the expected format
          return {
            success: true,
            data: {
              timeline: fallbackData.timeline,
              personalInfo: {
                location: fallbackData.person.location,
                bio: fallbackData.person.bio,
                profileImage: fallbackData.person.profileImage // Include Wikipedia profile image
              },
              professionalInfo: {
                company: fallbackData.person.company,
                currentRole: fallbackData.person.profession
              },
              sources: [{
                platform: 'wikipedia',
                url: 'https://en.wikipedia.org',
                credibility: {
                  score: 0.95,
                  verificationStatus: 'verified'
                }
              }]
            }
          };
        } else {
          throw new Error('Fallback Wikipedia-first returned no data');
        }
        
      } catch (fallbackError) {
        console.error('❌ Fallback Wikipedia-first also failed:', fallbackError);
        throw error; // Throw the original error
      }
    }
  },

  // Check progress of person data fetching
  async checkPersonDataProgress(sessionId: string): Promise<{
    success: boolean;
    data?: any;
    progress?: {
      completed: number;
      total: number;
      currentSource?: string;
    };
    error?: any;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/fetch/person-data?sessionId=${encodeURIComponent(sessionId)}`);
      
      if (!response.ok) {
        throw new Error(`Failed to check progress: ${response.statusText}`);
      }
      
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error checking person data progress:', error);
      throw error;
    }
  },

  // Fetch profile image from multiple sources
  async fetchProfileImage(personName: string, additionalInfo?: {
    profession?: string;
    company?: string;
    location?: string;
  }): Promise<{
    success: boolean;
    images?: Array<{
      url: string;
      source: string;
      confidence: number;
    }>;
    primaryImage?: string;
    error?: string;
  }> {
    try {
      console.log('Fetching profile image for:', personName);
      
      const response = await fetch(`${API_BASE_URL}/fetch/profile-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personName,
          additionalInfo
        })
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch profile image: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Profile image response:', data);
      
      return data;
    } catch (error) {
      console.error('Error fetching profile image:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch profile image'
      };
    }
  }
};

// Helper function to map event categories from backend to frontend format
function mapEventCategory(categories: string[]): 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone' {
  if (!categories || categories.length === 0) {
    console.warn('No categories provided for event, defaulting to milestone');
    return 'milestone';
  }
  
  const category = categories[0]?.toLowerCase();
  
  if (category === 'birth') return 'birth';
  if (category === 'education') return 'education';
  if (category === 'career') return 'career';
  if (category === 'achievement') return 'achievement';
  if (category === 'personal') return 'personal';
  
  console.log('Unknown category:', category, 'using milestone');
  return 'milestone';
}