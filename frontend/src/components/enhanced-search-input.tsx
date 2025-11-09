import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Loader2, AlertCircle } from 'lucide-react';
import { Input } from './ui/input';

interface SearchState {
  query: string;
  isLoading: boolean;
  error?: string;
  hasSearched: boolean;
}

interface EnhancedSearchInputProps {
  onSearch: (query: string) => void;
  onClear?: () => void;
  initialQuery?: string;
  placeholder?: string;
  isLoading?: boolean;
  error?: string;
  disabled?: boolean;
  className?: string;
}

const EnhancedSearchInput: React.FC<EnhancedSearchInputProps> = ({
  onSearch,
  onClear,
  initialQuery = '',
  placeholder = "> search_neural_database --target [name]",
  isLoading = false,
  error,
  disabled = false,
  className = ''
}) => {
  const [searchState, setSearchState] = useState<SearchState>({
    query: initialQuery,
    isLoading: false,
    hasSearched: false
  });
  
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Update internal state when external loading state changes
  useEffect(() => {
    setSearchState(prev => ({ ...prev, isLoading }));
  }, [isLoading]);

  // Update internal state when external error changes
  useEffect(() => {
    setSearchState(prev => ({ ...prev, error }));
  }, [error]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newQuery = e.target.value;
    setSearchState(prev => ({
      ...prev,
      query: newQuery,
      error: undefined // Clear error when user types
    }));
  };

  const handleSearch = () => {
    const trimmedQuery = searchState.query.trim();
    if (!trimmedQuery || isLoading || disabled) return;

    setSearchState(prev => ({
      ...prev,
      isLoading: true,
      hasSearched: true,
      error: undefined
    }));

    onSearch(trimmedQuery);
  };

  const handleClear = () => {
    setSearchState({
      query: '',
      isLoading: false,
      hasSearched: false,
      error: undefined
    });
    
    if (onClear) {
      onClear();
    }
    
    // Focus input after clearing
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearch();
    } else if (e.key === 'Escape') {
      handleClear();
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const showClearButton = searchState.query.length > 0 && !isLoading;
  const showError = searchState.error && searchState.hasSearched;

  return (
    <div className={`w-full ${className}`}>
      {/* Search Input Container */}
      <div className="relative">
        {/* Search Icon */}
        <div 
          className={`absolute left-3 z-20 transition-all duration-300 ${
            isFocused || isLoading ? 'top-1/2 -translate-y-1/2' : 'top-1/2 -translate-y-1/2'
          }`}
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
          ) : (
            <Search className="w-4 h-4 text-primary" />
          )}
        </div>

        {/* Input Field */}
        <Input
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          value={searchState.query}
          onChange={handleInputChange}
          onKeyDown={handleKeyPress}
          onFocus={handleFocus}
          onBlur={handleBlur}
          disabled={disabled || isLoading}
          className={`
            h-12 pl-10 pr-12 text-sm cyber-border terminal-font 
            transition-all duration-300
            ${isFocused ? 'neon-glow' : ''}
            ${showError ? 'border-red-400 focus:border-red-400' : ''}
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          `}
          aria-label="Search for a person by name"
          aria-describedby={`
            ${showError ? 'search-error ' : ''}
            ${isLoading ? 'search-loading ' : ''}
            search-instructions
          `.trim()}
          aria-invalid={showError ? 'true' : 'false'}
          aria-expanded={false}
          role="searchbox"
        />

        {/* Clear Button */}
        {showClearButton && (
          <button
            onClick={handleClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-1 hover:bg-primary/10 rounded-sm transition-colors duration-200"
            aria-label="Clear search"
            tabIndex={-1}
          >
            <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
          </button>
        )}
      </div>

      {/* Error Message */}
      {showError && (
        <div 
          id="search-error"
          className="mt-2 flex items-center gap-2 text-sm text-red-400 terminal-font"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{searchState.error}</span>
        </div>
      )}

      {/* Loading State Message */}
      {isLoading && (
        <div 
          id="search-loading"
          className="mt-2 flex items-center gap-2 text-sm text-primary/80 terminal-font"
          role="status"
          aria-live="polite"
        >
          <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
          <span>NEURAL_SCAN_IN_PROGRESS</span>
          <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
        </div>
      )}

      {/* Search Instructions */}
      {!searchState.hasSearched && !isLoading && (
        <div 
          id="search-instructions"
          className="mt-2 text-xs text-muted-foreground terminal-font"
          role="note"
        >
          Press Enter to search • Escape to clear • Tab to navigate
        </div>
      )}
    </div>
  );
};

export default EnhancedSearchInput;