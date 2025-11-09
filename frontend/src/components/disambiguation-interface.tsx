import React, { useState, useEffect, useRef } from 'react';
import { Search, Users, ArrowLeft, Loader2 } from 'lucide-react';
import PersonCard from './person-card';
import { PersonSearchResult } from '../types/person-search';

interface DisambiguationInterfaceProps {
  query: string;
  results: PersonSearchResult[];
  onPersonSelect: (person: PersonSearchResult) => void;
  onBack: () => void;
  isLoading?: boolean;
  className?: string;
}

const DisambiguationInterface: React.FC<DisambiguationInterfaceProps> = ({
  query,
  results,
  onPersonSelect,
  onBack,
  isLoading = false,
  className = ''
}) => {
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Reset selection when results change
  useEffect(() => {
    setSelectedPersonId(null);
    setIsConfirming(false);
    setFocusedIndex(0);
    cardRefs.current = new Array(results.length).fill(null);
  }, [results]);

  // Focus management
  useEffect(() => {
    if (results.length > 0 && cardRefs.current[focusedIndex]) {
      cardRefs.current[focusedIndex]?.focus();
    }
  }, [focusedIndex, results.length]);

  const handlePersonSelect = (person: PersonSearchResult) => {
    setSelectedPersonId(person.id);
  };

  const handleConfirmSelection = () => {
    const selectedPerson = results.find(p => p.id === selectedPersonId);
    if (selectedPerson) {
      setIsConfirming(true);
      onPersonSelect(selectedPerson);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onBack();
    } else if (e.key === 'Enter' && selectedPersonId) {
      handleConfirmSelection();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex(prev => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      // Grid navigation for larger screens
      if (e.key === 'ArrowRight') {
        setFocusedIndex(prev => Math.min(prev + 1, results.length - 1));
      } else {
        setFocusedIndex(prev => Math.max(prev - 1, 0));
      }
    } else if (e.key === ' ' && focusedIndex >= 0) {
      e.preventDefault();
      handlePersonSelect(results[focusedIndex]);
    }
  };

  const handlePersonCardKeyDown = (e: React.KeyboardEvent, index: number) => {
    // Let the card handle its own key events, but update our focus tracking
    if (e.key === 'Enter' || e.key === ' ') {
      setFocusedIndex(index);
    }
  };

  if (isLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${className}`}>
        <div className="text-center">
          <div className="relative mb-4">
            <div className="w-16 h-16 border-2 border-primary/20 border-t-primary rounded-sm animate-spin mx-auto"></div>
            <div className="absolute inset-0 w-16 h-16 border border-primary/40 rounded-sm mx-auto animate-pulse"></div>
          </div>
          <p className="text-lg text-primary animate-pulse terminal-font mb-2">
            ANALYZING_NEURAL_PATTERNS
          </p>
          <p className="text-sm text-primary/60 terminal-font">
            searching_for: {query}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={`min-h-screen bg-background text-foreground ${className}`}
      onKeyDown={handleKeyDown}
      tabIndex={-1}
      role="main"
      aria-label="Person disambiguation interface"
    >
      {/* Terminal Header */}
      <div className="fixed top-0 left-0 right-0 h-8 bg-black/80 border-b border-primary/30 flex items-center px-4 z-50">
        <div className="flex gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
          <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
          <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
        </div>
        <div className="flex-1 text-center">
          <span className="text-xs text-primary/70 terminal-font">ojo://disambiguation-matrix</span>
        </div>
      </div>

      <div className="pt-12 px-6 pb-6">
        {/* Header */}
        <div className="max-w-4xl mx-auto mb-8">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-primary/80 hover:text-primary transition-colors duration-200 mb-6 terminal-font"
            aria-label="Go back to search"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>back_to_search</span>
          </button>

          <div className="text-center mb-6">
            <div className="flex items-center justify-center mb-4">
              <div className="w-12 h-12 cyber-border rounded-lg flex items-center justify-center neon-glow">
                <Users className="w-6 h-6 text-primary neon-text" />
              </div>
            </div>
            
            <h1 
              className="text-2xl md:text-3xl font-bold mb-2 text-primary tracking-widest terminal-font"
              id="disambiguation-title"
            >
              DISAMBIGUATION_REQUIRED
            </h1>
            
            <p 
              className="text-muted-foreground terminal-font mb-2"
              id="disambiguation-description"
            >
              Multiple neural patterns detected for: <span className="text-primary">{query}</span>
            </p>
            
            <div className="flex items-center justify-center gap-2 text-primary/60" role="status" aria-live="polite">
              <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
              <span className="text-xs terminal-font">
                {results.length} CANDIDATES_FOUND
              </span>
              <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>

        {/* Results Grid */}
        <div className="max-w-6xl mx-auto">
          <div 
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8"
            role="grid"
            aria-labelledby="disambiguation-title"
            aria-describedby="disambiguation-description"
          >
            {results.map((person, index) => (
              <div
                key={person.id}
                role="gridcell"
                ref={el => { cardRefs.current[index] = el; }}
                onKeyDown={(e) => handlePersonCardKeyDown(e, index)}
              >
                <PersonCard
                  person={person}
                  onSelect={handlePersonSelect}
                  isSelected={selectedPersonId === person.id}
                  className="h-full"
                />
              </div>
            ))}
          </div>

          {/* Selection Actions */}
          {selectedPersonId && (
            <div className="fixed bottom-6 left-6 right-6 z-40">
              <div className="max-w-md mx-auto cyber-border rounded-lg bg-background/95 backdrop-blur-sm p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-sm text-primary terminal-font mb-1">
                      SELECTION_CONFIRMED
                    </p>
                    <p className="text-xs text-muted-foreground terminal-font">
                      {results.find(p => p.id === selectedPersonId)?.name}
                    </p>
                  </div>
                  
                  <button
                    onClick={handleConfirmSelection}
                    disabled={isConfirming}
                    className="px-4 py-2 cyber-border rounded-md text-sm terminal-font hover:neon-glow transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    aria-label="Confirm selection and proceed"
                  >
                    {isConfirming ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>PROCESSING</span>
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" />
                        <span>FETCH_DATA</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="max-w-4xl mx-auto mt-8 text-center">
          <div 
            className="cyber-border rounded-lg p-4 bg-primary/5"
            role="region"
            aria-labelledby="instructions-title"
          >
            <p 
              id="instructions-title"
              className="text-sm text-muted-foreground terminal-font mb-2"
            >
              NEURAL_INTERFACE_INSTRUCTIONS
            </p>
            <div className="text-xs text-primary/60 terminal-font space-y-1" role="list">
              <p role="listitem">• Click on a person card to select them</p>
              <p role="listitem">• Use arrow keys to navigate between cards</p>
              <p role="listitem">• Press Space or Enter to select a card</p>
              <p role="listitem">• Press Escape to return to search</p>
              <p role="listitem">• Confidence levels indicate match accuracy</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DisambiguationInterface;