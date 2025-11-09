import React, { useState } from 'react';
import { MapPin, Building, ExternalLink, CheckCircle } from 'lucide-react';
import { PersonSearchResult } from '../types/person-search';
import ProfileImage from './ProfileImage';

interface PersonCardProps {
  person: PersonSearchResult;
  onSelect: (person: PersonSearchResult) => void;
  isSelected?: boolean;
  className?: string;
}

const PersonCard: React.FC<PersonCardProps> = ({ 
  person, 
  onSelect, 
  isSelected = false,
  className = '' 
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const handleClick = () => {
    onSelect(person);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(person);
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-green-400';
    if (confidence >= 0.6) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getConfidenceText = (confidence: number) => {
    if (confidence >= 0.8) return 'High';
    if (confidence >= 0.6) return 'Medium';
    return 'Low';
  };

  // Create detailed aria-label for screen readers
  const ariaLabel = `
    Select ${person.name}, ${person.profession}. 
    ${person.previewData.company ? `Works at ${person.previewData.company}. ` : ''}
    ${person.previewData.location ? `Located in ${person.previewData.location}. ` : ''}
    Confidence: ${getConfidenceText(person.confidence)}. 
    Available on ${person.previewData.platforms.join(', ')}.
  `.replace(/\s+/g, ' ').trim();

  return (
    <div
      className={`
        relative group cursor-pointer transition-all duration-300 
        cyber-border rounded-lg p-4 
        ${isSelected ? 'neon-glow bg-primary/10 ring-2 ring-primary/50' : 'hover:neon-glow hover:bg-primary/5'}
        ${isFocused ? 'ring-2 ring-primary/70 outline-none' : ''}
        ${isHovered ? 'transform scale-105' : ''}
        ${className}
      `}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={handleFocus}
      onBlur={handleBlur}
      tabIndex={0}
      role="button"
      aria-label={ariaLabel}
      aria-pressed={isSelected}
      aria-describedby={`person-${person.id}-details`}
    >
      {/* Selection indicator */}
      {isSelected && (
        <div className="absolute top-2 right-2 z-10">
          <CheckCircle className="w-5 h-5 text-primary neon-text" />
        </div>
      )}

      {/* Main content */}
      <div className="flex items-start gap-4">
        {/* Profile image */}
        <div className="shrink-0">
          <ProfileImage
            personName={person.name}
            existingImage={person.previewData.profileImage}
            additionalInfo={{
              profession: person.profession,
              company: person.previewData.company,
              location: person.previewData.location
            }}
            size="md"
            showSource={false}
            enableFetch={true}
          />
        </div>

        {/* Person info */}
        <div className="flex-1 min-w-0" id={`person-${person.id}-details`}>
          <div className="flex items-start justify-between mb-2">
            <h3 
              className="text-lg font-semibold text-foreground terminal-font truncate"
              id={`person-${person.id}-name`}
            >
              {person.name}
            </h3>
            <div 
              className={`text-xs terminal-font ${getConfidenceColor(person.confidence)}`}
              aria-label={`Confidence level: ${getConfidenceText(person.confidence)}, ${Math.round(person.confidence * 100)} percent`}
            >
              {getConfidenceText(person.confidence)}
            </div>
          </div>

          <p 
            className="text-sm text-primary mb-2 terminal-font"
            id={`person-${person.id}-profession`}
          >
            {person.profession}
          </p>

          {/* Additional info */}
          <div className="space-y-1">
            {person.previewData.company && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Building className="w-3 h-3" />
                <span className="truncate">{person.previewData.company}</span>
              </div>
            )}
            
            {person.previewData.location && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="w-3 h-3" />
                <span className="truncate">{person.previewData.location}</span>
              </div>
            )}

            {person.previewData.title && (
              <div className="text-xs text-muted-foreground truncate">
                {person.previewData.title}
              </div>
            )}
          </div>

          {/* Platforms */}
          {person.previewData.platforms.length > 0 && (
            <div className="mt-3" role="group" aria-label="Available platforms">
              <div className="flex flex-wrap gap-1">
                {person.previewData.platforms.slice(0, 3).map((platform, index) => (
                  <span
                    key={index}
                    className="px-2 py-1 text-xs cyber-border rounded-md text-primary/80 terminal-font"
                    role="text"
                    aria-label={`Available on ${platform}`}
                  >
                    {platform}
                  </span>
                ))}
                {person.previewData.platforms.length > 3 && (
                  <span 
                    className="px-2 py-1 text-xs text-muted-foreground terminal-font"
                    aria-label={`And ${person.previewData.platforms.length - 3} more platforms`}
                  >
                    +{person.previewData.platforms.length - 3} more
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Primary source */}
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <ExternalLink className="w-3 h-3" />
            <span>Primary: {person.primarySource}</span>
          </div>
        </div>
      </div>

      {/* Hover overlay with additional info */}
      {isHovered && (
        <div className="absolute inset-0 bg-primary/5 rounded-lg pointer-events-none transition-opacity duration-300">
          <div className="absolute bottom-2 left-4 right-4">
            <div className="text-xs text-primary/80 terminal-font">
              Click to select this person
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PersonCard;