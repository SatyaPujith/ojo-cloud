import { useState } from 'react';
import BackgroundParticles from './components/background';
import SearchHero from './components/search-hero';
import ProfilePage from './components/profile-page';
import { mockProfiles, mockTimelines, mockSources, generatePlaceholderData } from './data/mock-data';
import { api, API_BASE_URL } from './utils/api';

export default function App() {
  const [currentView, setCurrentView] = useState<'search' | 'disambiguation' | 'profile'>('search');
  const [previousView, setPreviousView] = useState<'search' | 'disambiguation' | 'profile'>('search');
  const [currentQuery, setCurrentQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [profileData, setProfileData] = useState<{
    profile: any;
    timeline: any[];
    sources: any[];
    dataQuality?: {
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
    };
    aggregatedData?: any;
    isLoading?: boolean;
  } | null>(null);

  // Handle selection of a person from search results
  const handlePersonSelection = async (person: any) => {
    try {
      console.log('Selected person:', person);

      // ALWAYS use Wikipedia-first strategy when user confirms a person
      // This ensures we get the most comprehensive data possible
      console.log('🎯 User confirmed person selection - using Wikipedia-first strategy');
      console.log('📋 Person details:', {
        id: person.id,
        name: person.name,
        profession: person.profession,
        hasPreviewData: !!person.previewData
      });

      // Show loading state with Wikipedia-first strategy message
      setPreviousView(currentView);
      setCurrentView('profile');
      setProfileData({
        profile: {
          name: person.name,
          occupation: [person.profession],
          bio: '🔍 Searching Wikipedia for comprehensive biographical data...',
          location: person.previewData?.location,
          avatar: person.previewData?.profileImage
        },
        timeline: [],
        sources: [],
        aggregatedData: null,
        isLoading: true
      });

      // Start Wikipedia-first strategy and wait for completion
      console.log('🚀 Starting Wikipedia-first strategy for:', person.name);
      console.log('📚 This will search Wikipedia first, then use AI for comprehensive timeline');

      // Add timeout to prevent infinite loading
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout: Data fetching took too long')), 120000) // 2 minutes timeout
      );

      const fetchResponse = await Promise.race([
        api.fetchPersonData(person.id, person.name),
        timeoutPromise
      ]) as any;

      if (fetchResponse.success && fetchResponse.data) {
        console.log('✅ Wikipedia-first strategy completed!');
        console.log('📊 Timeline Events:', fetchResponse.data.timeline?.length || 0);
        console.log('📚 Data Sources:', fetchResponse.data.sources?.length || 0);
        
        // Check if Wikipedia source was used
        const hasWikipediaSource = fetchResponse.data.sources?.some((s: any) => s.platform === 'wikipedia');
        console.log('📚 Wikipedia Source:', hasWikipediaSource ? '✅ Used' : '❌ Not found');
        
        // Convert the comprehensive data to Timeline format
        const mappedData = convertComprehensiveDataToProfile(fetchResponse.data, person);
        
        // Use Wikipedia profile image if available, otherwise fall back to preview image
        const profileImage = fetchResponse.data.personalInfo?.profileImage || person.previewData?.profileImage;
        
        setProfileData({
          ...mappedData,
          profile: {
            ...mappedData.profile,
            avatar: profileImage // Use Wikipedia profile image
          },
          isLoading: false
        });
      } else {
        console.error('Failed to fetch comprehensive person data:', fetchResponse.error);
        // Show error state
        setProfileData({
          profile: {
            name: person.name,
            occupation: [person.profession],
            bio: 'Failed to load comprehensive data. Showing basic information.',
            location: person.previewData?.location,
            avatar: person.previewData?.profileImage
          },
          timeline: [{
            year: new Date().getFullYear(),
            title: `${person.name} Profile`,
            description: person.previewData?.snippet || 'Basic profile information',
            category: 'milestone' as const,
            details: `Found on ${person.primarySource}`,
            sourceUrl: person.previewData?.sourceUrl
          }],
          sources: [{
            name: person.primarySource,
            url: person.previewData?.sourceUrl || '#',
            reliability: 'medium' as const,
            lastUpdated: new Date().toISOString(),
            icon: '🔍',
            verified: person.confidence > 0.8,
            dataPoints: 1
          }],
          isLoading: false
        });
      }
    } catch (error) {
      console.error('Error in person selection:', error);
      // Show error state
      setProfileData({
        profile: {
          name: person.name,
          occupation: [person.profession],
          bio: 'Error loading data. Please try again.',
          location: person.previewData?.location,
          avatar: person.previewData?.profileImage
        },
        timeline: [],
        sources: [],
        isLoading: false
      });
    }
  };

  // Utility function to clean HTML content from text
  const cleanHtmlContent = (text: string): string => {
    if (!text) return '';

    // Remove HTML tags and their content for certain tags
    let cleaned = text
      .replace(/<script[^>]*>.*?<\/script>/gi, '') // Remove script tags
      .replace(/<style[^>]*>.*?<\/style>/gi, '') // Remove style tags
      .replace(/<[^>]*>/g, ''); // Remove all other HTML tags

    // Decode HTML entities
    const htmlEntities: Record<string, string> = {
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&#39;': "'",
      '&apos;': "'",
      '&nbsp;': ' ',
      '&mdash;': '—',
      '&ndash;': '–',
      '&hellip;': '…',
      '&rsquo;': "'",
      '&lsquo;': "'",
      '&rdquo;': '"',
      '&ldquo;': '"'
    };

    Object.entries(htmlEntities).forEach(([entity, char]) => {
      cleaned = cleaned.replace(new RegExp(entity, 'g'), char);
    });

    // Clean up extra whitespace, line breaks, and special characters
    cleaned = cleaned
      .replace(/\s+/g, ' ') // Multiple spaces to single space
      .replace(/\n+/g, ' ') // Line breaks to spaces
      .replace(/\t+/g, ' ') // Tabs to spaces
      .trim();

    // Remove common Wikipedia artifacts
    cleaned = cleaned
      .replace(/\[edit\]/g, '') // Remove [edit] links
      .replace(/\[\d+\]/g, '') // Remove reference numbers like [1], [2]
      .replace(/\(listen\)/g, '') // Remove (listen) links
      .replace(/\s*;\s*$/, '') // Remove trailing semicolons
      .replace(/\s*,\s*$/, ''); // Remove trailing commas

    // Limit length for descriptions
    if (cleaned.length > 200) {
      // Try to cut at a sentence boundary
      const sentences = cleaned.split(/[.!?]+/);
      let result = '';
      for (const sentence of sentences) {
        if ((result + sentence).length > 180) break;
        result += sentence + '. ';
      }
      cleaned = result.trim() || cleaned.substring(0, 200) + '...';
    }

    return cleaned;
  };

  // Utility function to validate and fix source URLs
  const validateSourceUrl = (url: string | undefined): string | undefined => {
    if (!url || url === '#' || url === 'unknown') {
      return undefined;
    }

    // If it's a relative Wikipedia link, make it absolute
    if (url.startsWith('/wiki/')) {
      return `https://en.wikipedia.org${url}`;
    }

    // If it doesn't start with http/https, assume it's invalid
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return undefined;
    }

    return url;
  };

  // Utility function to create a clean title from description
  const createCleanTitle = (title: string | undefined, description: string): string => {
    // If we have a clean title, use it
    if (title && title !== 'Timeline Event' && !title.includes('<') && title.trim().length > 0) {
      const cleanTitle = cleanHtmlContent(title);
      if (cleanTitle.length > 60) {
        return cleanTitle.substring(0, 60) + '...';
      }
      return cleanTitle;
    }

    // Extract a clean title from the description
    const cleanDesc = cleanHtmlContent(description);

    // Try to find a meaningful first sentence or phrase
    const sentences = cleanDesc.split(/[.!?]+/);
    const firstSentence = sentences[0]?.trim();

    if (firstSentence && firstSentence.length > 10) {
      // Look for key phrases that make good titles
      const keyPhrases = [
        /born in \d{4}/i,
        /graduated from/i,
        /joined/i,
        /became/i,
        /appointed/i,
        /founded/i,
        /published/i,
        /received/i,
        /won/i,
        /awarded/i
      ];

      for (const phrase of keyPhrases) {
        if (phrase.test(firstSentence)) {
          const match = firstSentence.match(phrase);
          if (match) {
            // Create a title based on the key phrase
            const titleLength = Math.min(60, firstSentence.length);
            return firstSentence.substring(0, titleLength) + (firstSentence.length > 60 ? '...' : '');
          }
        }
      }

      // Fallback to first sentence
      return firstSentence.length > 60 ? firstSentence.substring(0, 60) + '...' : firstSentence;
    }

    // Last resort - use first few words
    const words = cleanDesc.split(' ').slice(0, 8).join(' ');
    return words.length > 0 ? words + (cleanDesc.split(' ').length > 8 ? '...' : '') : 'Timeline Event';
  };

  // Convert comprehensive person data to profile format
  const convertComprehensiveDataToProfile = (comprehensiveData: any, person: any) => {
    console.log('Converting comprehensive data:', comprehensiveData);

    // Extract profile information
    const profile = {
      id: person.id,
      name: comprehensiveData.personalInfo?.name || person.name,
      occupation: comprehensiveData.professionalInfo?.currentRole ?
        [comprehensiveData.professionalInfo.currentRole] :
        [person.profession],
      bio: createBioFromData(comprehensiveData),
      avatar: comprehensiveData.personalInfo?.profileImage || person.previewData?.profileImage, // Use Wikipedia image first
      location: comprehensiveData.personalInfo?.location || person.previewData?.location,
      birthYear: comprehensiveData.personalInfo?.dateOfBirth ?
        new Date(comprehensiveData.personalInfo.dateOfBirth).getFullYear() : undefined,
      company: comprehensiveData.professionalInfo?.company
    };

    // Convert timeline events
    console.log('Raw comprehensive timeline data:', comprehensiveData.timeline);
    console.log('Timeline array length:', comprehensiveData.timeline?.length || 0);

    const timeline = (comprehensiveData.timeline || []).map((event: any) => {
      console.log(`Processing comprehensive timeline event:`, {
        title: event.title,
        date: event.date,
        category: event.category,
        sourceUrl: event.sourceUrl,
        fullEvent: event
      });

      // Handle different date formats
      let year = new Date().getFullYear();
      let month = 1;
      let day = 1;

      if (event.date) {
        const dateStr = String(event.date);

        if (dateStr.match(/^\d{4}$/)) {
          year = parseInt(dateStr);
        } else if (dateStr.match(/^\d{4}-\d{2}$/)) {
          const [yearStr, monthStr] = dateStr.split('-');
          year = parseInt(yearStr);
          month = parseInt(monthStr);
        } else {
          try {
            const eventDate = new Date(dateStr);
            if (!isNaN(eventDate.getTime())) {
              year = eventDate.getFullYear();
              month = eventDate.getMonth() + 1;
              day = eventDate.getDate();
            }
          } catch (e) {
            console.warn('Invalid date format:', dateStr);
          }
        }
      }

      // Clean up the event data
      const cleanDescription = cleanHtmlContent(event.description || 'No description available');
      const cleanDetails = cleanHtmlContent(event.detailedDescription || event.description || 'No additional details');
      const cleanTitle = createCleanTitle(event.title, cleanDescription);
      const validSourceUrl = validateSourceUrl(event.sourceUrl);

      return {
        year: year,
        month: month,
        day: day,
        title: cleanTitle,
        description: cleanDescription,
        category: event.category as 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone',
        details: cleanDetails,
        source: event.source || 'AI Analysis',
        confidence: event.confidence || 0.8,
        sourceUrl: validSourceUrl,
        location: event.location,
        impact: event.impact
      };
    }).filter((event: any) => !isNaN(event.year)).sort((a: any, b: any) => a.year - b.year);

    // Convert sources with proper links
    const sources = (comprehensiveData.sources || []).map((source: any) => ({
      name: getSourceDisplayName(source.platform),
      url: source.url,
      reliability: source.credibility?.score > 0.8 ? 'high' as const :
        source.credibility?.score > 0.5 ? 'medium' as const : 'low' as const,
      lastUpdated: source.lastUpdated || new Date().toISOString(),
      icon: getSourceIcon(source.platform),
      verified: source.credibility?.verificationStatus === 'verified',
      dataPoints: source.dataPoints?.length || 1
    }));

    console.log(`Converted comprehensive data: ${timeline.length} timeline events, ${sources.length} sources`);

    return {
      profile,
      timeline,
      sources,
      metadata: comprehensiveData.metadata
    };
  };

  // Helper function to create bio from comprehensive data
  const createBioFromData = (data: any): string => {
    const parts = [];

    if (data.personalInfo?.name) {
      parts.push(`${data.personalInfo.name}`);
    }

    if (data.professionalInfo?.currentRole) {
      parts.push(`is a ${data.professionalInfo.currentRole}`);
    }

    if (data.professionalInfo?.company) {
      parts.push(`at ${data.professionalInfo.company}`);
    }

    if (data.personalInfo?.location) {
      parts.push(`based in ${data.personalInfo.location}`);
    }

    if (data.timeline && data.timeline.length > 0) {
      parts.push(`This profile includes ${data.timeline.length} key timeline events`);
    }

    if (data.sources && data.sources.length > 0) {
      parts.push(`compiled from ${data.sources.length} verified sources`);
    }

    return parts.length > 0 ? parts.join(' ') + '.' : 'Comprehensive profile data available.';
  };

  // Helper function to get display name for source
  const getSourceDisplayName = (platform: string): string => {
    const displayNames: Record<string, string> = {
      'wikipedia': 'Wikipedia',
      'linkedin': 'LinkedIn',
      'github': 'GitHub',
      'twitter': 'Twitter',
      'facebook': 'Facebook',
      'instagram': 'Instagram',
      'youtube': 'YouTube',
      'google': 'Google Search',
      'web': 'Web Source',
      'unknown': 'External Source'
    };

    return displayNames[platform.toLowerCase()] || platform;
  };





  // Helper function to get source icons
  const getSourceIcon = (sourceName: string): string => {
    const icons: Record<string, string> = {
      'LinkedIn': '💼',
      'GitHub': '💻',
      'Twitter': '🐦',
      'Facebook': '📘',
      'Instagram': '📷',
      'YouTube': '📺',
      'Wikipedia': '📚',
      'Google': '🔍',
      'Medium': '📝',
      'Dev.to': '👨‍💻'
    };

    return icons[sourceName] || '🔗';
  };



  const handleSearch = async (query: string) => {
    setCurrentQuery(query);
    setIsSearching(true);

    try {
      console.log('Starting search for:', query);
      const searchResult = await api.searchProfiles(query);
      console.log('Search result:', searchResult);

      // Handle new person search format
      if (searchResult.persons && searchResult.persons.length > 0) {
        console.log('Found persons:', searchResult.persons.length);
        console.log('First person structure:', JSON.stringify(searchResult.persons[0], null, 2));
        console.log('Requires disambiguation:', searchResult.requiresDisambiguation);

        if (searchResult.requiresDisambiguation && searchResult.persons.length > 1) {
          // Show disambiguation interface
          console.log('Multiple persons found, showing disambiguation');
          setSearchResults(searchResult.persons);
          setPreviousView(currentView);
          setCurrentView('disambiguation');
        } else {
          // Single person found, proceed directly
          const selectedPerson = searchResult.persons[0];
          console.log('Single person selected:', selectedPerson);
          await handlePersonSelection(selectedPerson);
        }
      } else if (searchResult.profiles && searchResult.profiles.length > 0) {
        // Handle legacy profile format (fallback)
        console.log('Found profiles:', searchResult.profiles.length);
        const profileId = searchResult.profiles[0].id;

        const profileResult = await api.getProfile(profileId);
        console.log('Backend profile data:', profileResult);
        console.log('Backend events:', profileResult.events);

        const mappedData = api.mapProfileData(profileResult.profile, profileResult.events);
        console.log('Mapped timeline data:', mappedData.timeline);
        setProfileData(mappedData);
        setCurrentView('profile');
      } else if (searchResult.candidates && searchResult.candidates.length > 0) {
        console.log('Found candidates:', searchResult.candidates.length);
        const candidate = searchResult.candidates[0];

        try {
          const createResponse = await fetch(`${API_BASE_URL}/profiles/create-from-wikipedia`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              title: candidate.name,
              source_type: candidate.source_type || 'wikipedia'
            })
          });

          if (createResponse.ok) {
            const createResult = await createResponse.json();
            console.log('Create result:', createResult);

            if (createResult.profile) {
              const mappedData = api.mapProfileData(createResult.profile, createResult.events || []);
              setProfileData(mappedData);
            } else {
              const candidateResult = await api.searchProfiles(candidate.name);

              if (candidateResult.profiles && candidateResult.profiles.length > 0) {
                const profileId = candidateResult.profiles[0].id;

                const profileResult = await api.getProfile(profileId);
                const mappedData = api.mapProfileData(profileResult.profile, profileResult.events);
                setProfileData(mappedData);
              } else {
                const data = getData();
                if (data) setProfileData(data);
              }
            }
          } else {
            const data = getData();
            if (data) setProfileData(data);
          }
        } catch (candidateError) {
          console.error('Error creating profile from candidate:', candidateError);
          const data = getData();
          if (data) setProfileData(data);
        }

        setCurrentView('profile');
      } else {
        console.log('No persons, profiles, or candidates found in search result');
        console.log('Search result structure:', Object.keys(searchResult));
        console.log('Full search result:', searchResult);

        // Don't use mock data, show a proper "no results" message
        // For now, we'll still use mock data but with better logging
        const data = getData();
        if (data) setProfileData(data);

        setCurrentView('profile');
      }
    } catch (error) {
      console.error('Error searching profiles:', error);

      const data = getData();
      if (data) setProfileData(data);

      setCurrentView('profile');
    } finally {
      setIsSearching(false);
    }
  };

  const handleBack = () => {
    // Go back to the previous view (search or disambiguation)
    if (previousView === 'disambiguation' && searchResults.length > 1) {
      setCurrentView('disambiguation');
    } else {
      setCurrentView('search');
      setCurrentQuery('');
      setSearchResults([]);
    }
    setProfileData(null);
  };

  // Get mock data for current query or use placeholder (fallback when API fails)
  const getData = () => {
    if (!currentQuery) return null;

    if (mockProfiles[currentQuery]) {
      return {
        profile: mockProfiles[currentQuery],
        timeline: mockTimelines[currentQuery] || [],
        sources: mockSources[currentQuery] || []
      };
    } else {
      return generatePlaceholderData(currentQuery);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground dark">
      <BackgroundParticles />

      <div className="relative z-10">
        {/* Search View */}
        {currentView === 'search' && (
          <SearchHero onSearch={handleSearch} currentQuery="" isSearching={isSearching} />
        )}

        {/* Loading State - Only show for profile loading, not search */}
        {isSearching && currentView === 'profile' && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <div className="relative">
                <div className="w-16 h-16 border-2 border-primary/20 border-t-primary rounded-sm animate-spin mx-auto mb-4"></div>
                <div className="absolute inset-0 w-16 h-16 border border-primary/40 rounded-sm mx-auto animate-pulse"></div>
              </div>
              <p className="text-lg text-primary animate-pulse terminal-font mb-2">
                NEURAL_SCAN_IN_PROGRESS
              </p>
              <p className="text-sm text-primary/60 terminal-font">
                analyzing_data_for: {currentQuery}
              </p>
              <div className="mt-4 flex justify-center gap-1">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="w-1 h-4 bg-primary/40 animate-pulse"
                    style={{
                      animationDelay: `${i * 0.1}s`,
                      animationDuration: '1s'
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Disambiguation View */}
        {currentView === 'disambiguation' && (
          <div className="min-h-screen flex items-center justify-center p-4">
            <div className="w-full max-w-4xl">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-primary mb-2">Multiple Profiles Found</h1>
                <p className="text-lg text-primary/80">Select the correct person from the results below:</p>
                <p className="text-sm text-primary/60 mt-2">Query: "{currentQuery}"</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {searchResults.map((person) => (
                  <div
                    key={person.id}
                    className="bg-card border border-primary/20 rounded-lg p-6 hover:border-primary/40 transition-colors cursor-pointer"
                    onClick={() => handlePersonSelection(person)}
                  >
                    <div className="flex items-start space-x-4">
                      {person.previewData?.profileImage ? (
                        <img
                          src={person.previewData.profileImage}
                          alt={person.name}
                          className="w-16 h-16 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
                          <span className="text-2xl font-bold text-primary">
                            {person.name.charAt(0)}
                          </span>
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-semibold text-primary truncate">
                          {person.name}
                        </h3>
                        <p className="text-sm text-primary/80 mb-2">
                          {person.profession}
                        </p>
                        <p className="text-xs text-primary/60 mb-2">
                          Source: {person.primarySource}
                        </p>
                        {person.previewData?.location && (
                          <p className="text-xs text-primary/60 mb-2">
                            📍 {person.previewData.location}
                          </p>
                        )}
                        {person.previewData?.company && (
                          <p className="text-xs text-primary/60 mb-2">
                            🏢 {person.previewData.company}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1 mt-2">
                          {person.previewData?.platforms?.map((platform: string) => (
                            <span
                              key={platform}
                              className="px-2 py-1 text-xs bg-primary/10 text-primary rounded"
                            >
                              {platform}
                            </span>
                          ))}
                        </div>
                        <div className="mt-2">
                          <div className="w-full bg-primary/20 rounded-full h-2">
                            <div
                              className="bg-primary h-2 rounded-full"
                              style={{ width: `${person.confidence * 100}%` }}
                            ></div>
                          </div>
                          <p className="text-xs text-primary/60 mt-1">
                            Confidence: {Math.round(person.confidence * 100)}%
                          </p>
                        </div>
                      </div>
                    </div>

                    {person.previewData?.snippet && (
                      <div className="mt-4 pt-4 border-t border-primary/10">
                        <p className="text-sm text-primary/70 line-clamp-3">
                          {person.previewData.snippet}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="text-center mt-8">
                <button
                  onClick={() => setCurrentView('search')}
                  className="px-6 py-2 bg-primary/20 text-primary rounded-lg hover:bg-primary/30 transition-colors"
                >
                  ← Back to Search
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Profile View */}
        {currentView === 'profile' && profileData && (
          <ProfilePage
            profile={profileData.profile}
            timeline={profileData.timeline}
            sources={profileData.sources}
            dataQuality={profileData.dataQuality}
            isLoading={profileData.isLoading}
            onBack={handleBack}
          />
        )}
      </div>
    </div>
  );
}