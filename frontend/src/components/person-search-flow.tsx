import React, { useState, useCallback } from 'react';
import { AlertCircle } from 'lucide-react';
import EnhancedSearchInput from './enhanced-search-input';
import DisambiguationInterface from './disambiguation-interface';
import ConfirmationDialog from './confirmation-dialog';
import { PersonSearchResult } from '../types/person-search';

interface PersonSearchFlowProps {
  onPersonConfirmed: (person: PersonSearchResult) => void;
  onBack?: () => void;
  className?: string;
}

type SearchFlowState = 'search' | 'disambiguation' | 'confirmation' | 'fetching';

interface SearchError {
  message: string;
  type: 'network' | 'no_results' | 'api_error' | 'validation';
}

const PersonSearchFlow: React.FC<PersonSearchFlowProps> = ({
  onPersonConfirmed,
  onBack,
  className = ''
}) => {
  const [flowState, setFlowState] = useState<SearchFlowState>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PersonSearchResult[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<PersonSearchResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<SearchError | null>(null);
  const [progressMessage, setProgressMessage] = useState<string>('');

  // Real API call to search for persons
  const searchPersons = async (query: string): Promise<PersonSearchResult[]> => {
    try {
      // Import the API utility
      const { api } = await import('../utils/api');
      
      // Call the search API
      const response = await api.searchProfiles(query);
      
      console.log('API Response:', response);
      
      // Check if we have persons data (new format)
      if (response.persons && Array.isArray(response.persons)) {
        return response.persons;
      }
      
      // Check if we have candidates data (fallback format)
      if (response.candidates && Array.isArray(response.candidates)) {
        // Convert candidates to PersonSearchResult format
        return response.candidates.map((candidate: any, index: number) => ({
          id: `candidate-${index}`,
          name: candidate.name || 'Unknown',
          profession: candidate.descriptor || 'Unknown',
          primarySource: candidate.source_type || 'Unknown',
          confidence: candidate.confidence || 0.5,
          previewData: {
            profileImage: candidate.image_url,
            location: extractLocationFromSnippet(candidate.snippet),
            company: extractCompanyFromSnippet(candidate.snippet),
            title: candidate.name,
            platforms: [candidate.source_type],
            sourceUrl: candidate.source_url,
            snippet: candidate.snippet
          }
        }));
      }
      
      // If no results, return empty array
      return [];
      
    } catch (error) {
      console.error('Search API error:', error);
      throw new Error('Failed to search for persons');
    }
  };
  
  // Helper functions to extract data from snippets
  const extractLocationFromSnippet = (snippet: string): string | undefined => {
    if (!snippet) return undefined;
    const locationPattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*([A-Z]{2}|[A-Z][a-z]+)/g;
    const match = locationPattern.exec(snippet);
    return match ? `${match[1]}, ${match[2]}` : undefined;
  };
  
  const extractCompanyFromSnippet = (snippet: string): string | undefined => {
    if (!snippet) return undefined;
    const companyIndicators = ['at ', 'works at ', 'employed by ', 'CEO of ', 'founder of '];
    const text = snippet.toLowerCase();
    
    for (const indicator of companyIndicators) {
      const index = text.indexOf(indicator);
      if (index !== -1) {
        const afterIndicator = snippet.substring(index + indicator.length);
        const companyMatch = afterIndicator.match(/^([^.,;]+)/);
        if (companyMatch) {
          return companyMatch[1].trim();
        }
      }
    }
    return undefined;
  };

  const handleSearch = useCallback(async (query: string) => {
    setSearchQuery(query);
    setIsLoading(true);
    setError(null);
    setSearchResults([]);

    try {
      const results = await searchPersons(query);
      
      if (results.length === 0) {
        setError({
          message: `No results found for "${query}". Try a different name or spelling.`,
          type: 'no_results'
        });
        setFlowState('search');
      } else if (results.length === 1) {
        // Single result - go directly to confirmation
        setSelectedPerson(results[0]);
        setFlowState('confirmation');
      } else {
        // Multiple results - show disambiguation
        setSearchResults(results);
        setFlowState('disambiguation');
      }
    } catch (err) {
      console.error('Search error:', err);
      setError({
        message: err instanceof Error ? err.message : 'An unexpected error occurred',
        type: 'api_error'
      });
      setFlowState('search');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handlePersonSelect = useCallback((person: PersonSearchResult) => {
    setSelectedPerson(person);
    setFlowState('confirmation');
  }, []);

  const handleConfirmPerson = useCallback(async () => {
    if (!selectedPerson) return;

    setIsLoading(true);
    setFlowState('fetching');
    setProgressMessage('🔄 Initializing Wikipedia-first strategy...');

    try {
      console.log(`🎯 User confirmed person selection: ${selectedPerson.name}`);
      console.log(`📋 Starting Wikipedia-first strategy...`);

      // STEP 1: Start data aggregation with Wikipedia-first strategy
      const startResponse = await fetch('/api/fetch/person-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personId: selectedPerson.id,
          personName: selectedPerson.name,
          sources: []
        })
      });

      if (!startResponse.ok) {
        throw new Error('Failed to start data aggregation');
      }

      const startData = await startResponse.json();
      const sessionId = startResponse.headers.get('X-Session-Id');

      if (!sessionId) {
        throw new Error('No session ID received');
      }

      console.log(`✅ Data aggregation started with session: ${sessionId}`);
      setProgressMessage('📚 Searching Wikipedia for comprehensive biographical data...');

      // STEP 2: Poll for progress updates with Wikipedia-first strategy
      let completed = false;
      let pollCount = 0;
      const maxPolls = 60; // Maximum 60 polls (1 minute)

      while (!completed && pollCount < maxPolls) {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
        pollCount++;

        const progressResponse = await fetch(`/api/fetch/person-data?sessionId=${sessionId}`);

        if (!progressResponse.ok) {
          throw new Error('Failed to get progress');
        }

        const progressData = await progressResponse.json();

        if (progressData.success) {
          if (progressData.data) {
            // Completed! Wikipedia-first strategy finished
            console.log(`✅ Wikipedia-first strategy completed!`);
            console.log(`📊 Timeline Events: ${progressData.data.timeline?.length || 0}`);
            console.log(`📚 Data Sources: ${progressData.data.sources?.length || 0}`);
            
            setProgressMessage('✅ Wikipedia-first strategy completed successfully!');
            
            // Check if Wikipedia source was used
            const hasWikipediaSource = progressData.data.sources?.some((s: any) => s.platform === 'wikipedia');
            console.log(`📚 Wikipedia Source: ${hasWikipediaSource ? '✅ Used' : '❌ Not found'}`);
            
            // Create enhanced person object with Wikipedia data
            const enhancedPerson = {
              ...selectedPerson,
              wikipediaData: progressData.data,
              hasWikipediaSource,
              timelineEvents: progressData.data.timeline?.length || 0
            };
            
            onPersonConfirmed(enhancedPerson);
            completed = true;
          } else if (progressData.progress) {
            // Still in progress - update the progress message
            const currentMessage = progressData.progress.currentSource || 'Processing...';
            setProgressMessage(currentMessage);
            console.log(`🔄 Progress: ${currentMessage}`);
          }
        } else {
          throw new Error(progressData.error?.message || 'Unknown error');
        }
      }

      if (!completed) {
        throw new Error('Wikipedia-first strategy timeout - please try again');
      }

    } catch (err) {
      console.error('❌ Wikipedia-first strategy failed:', err);
      setError({
        message: err instanceof Error ? err.message : 'Failed to fetch person data with Wikipedia-first strategy. Please try again.',
        type: 'api_error'
      });
      setFlowState('confirmation');
    } finally {
      setIsLoading(false);
      setProgressMessage('');
    }
  }, [selectedPerson, onPersonConfirmed]);

  const handleBackToSearch = useCallback(() => {
    setFlowState('search');
    setSearchResults([]);
    setSelectedPerson(null);
    setError(null);
  }, []);

  const handleBackToDisambiguation = useCallback(() => {
    setFlowState('disambiguation');
    setSelectedPerson(null);
    setError(null);
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setSearchResults([]);
    setSelectedPerson(null);
    setError(null);
    setFlowState('search');
  }, []);

  // Render based on current flow state
  switch (flowState) {
    case 'search':
      return (
        <div className={`min-h-screen bg-background text-foreground ${className}`}>
          {/* Terminal Header */}
          <div className="fixed top-0 left-0 right-0 h-8 bg-black/80 border-b border-primary/30 flex items-center px-4 z-50">
            <div className="flex gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
            </div>
            <div className="flex-1 text-center">
              <span className="text-xs text-primary/70 terminal-font">ojo://neural-search-interface</span>
            </div>
          </div>

          <div className="relative min-h-screen flex flex-col items-center justify-center px-6 pt-8">
            {/* Hero Content */}
            <div className="text-center mb-8 z-10">
              <h1 className="text-4xl md:text-6xl font-bold mb-3 text-primary tracking-widest" 
                  style={{ fontFamily: 'Orbitron, sans-serif', textShadow: '0 0 20px rgba(0, 207, 255, 0.8)' }}>
                ojo
              </h1>
              <p className="text-base md:text-lg text-muted-foreground mb-2 terminal-font">
                neural biography mapping system
              </p>
              <div className="flex items-center justify-center gap-2 text-primary/60">
                <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
                <span className="text-xs terminal-font">AI.NEURAL.NET.ACTIVE</span>
                <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
              </div>
            </div>

            {/* Search Interface */}
            <div className="w-full max-w-xl z-10">
              <EnhancedSearchInput
                onSearch={handleSearch}
                onClear={handleClearSearch}
                initialQuery={searchQuery}
                isLoading={isLoading}
                error={error?.message}
                className="mb-4"
              />

              {/* Error Display */}
              {error && (
                <div className="mt-4 p-4 cyber-border rounded-lg bg-red-400/10 border-red-400/30">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-red-400 terminal-font font-semibold mb-1">
                        NEURAL_SCAN_ERROR
                      </p>
                      <p className="text-sm text-muted-foreground terminal-font">
                        {error.message}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Status indicator */}
            <div className="mt-8 flex items-center gap-2 text-xs text-primary/60 terminal-font">
              <div className="w-1 h-1 bg-primary rounded-full animate-pulse"></div>
              <span>SYSTEM.STATUS: ONLINE</span>
              <div className="w-1 h-1 bg-primary rounded-full animate-pulse"></div>
              <span>READY.FOR.NEURAL.SCAN</span>
            </div>
          </div>
        </div>
      );

    case 'disambiguation':
      return (
        <DisambiguationInterface
          query={searchQuery}
          results={searchResults}
          onPersonSelect={handlePersonSelect}
          onBack={handleBackToSearch}
          isLoading={isLoading}
          className={className}
        />
      );

    case 'confirmation':
    case 'fetching':
      return (
        <div className={className}>
          <DisambiguationInterface
            query={searchQuery}
            results={searchResults}
            onPersonSelect={handlePersonSelect}
            onBack={handleBackToSearch}
            isLoading={false}
            className={className}
          />
          
          {selectedPerson && (
            <ConfirmationDialog
              person={selectedPerson}
              onConfirm={handleConfirmPerson}
              onCancel={handleBackToDisambiguation}
              isOpen={true}
              isLoading={flowState === 'fetching'}
              progressMessage={progressMessage}
            />
          )}
        </div>
      );

    default:
      return null;
  }
};

export default PersonSearchFlow;