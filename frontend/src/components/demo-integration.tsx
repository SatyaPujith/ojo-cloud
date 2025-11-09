import React, { useState } from 'react';
import PersonSearchFlow from './person-search-flow';
import { PersonSearchResult } from '../types/person-search';

/**
 * Demo component showing how to integrate the new disambiguation UI
 * This can be used to replace the existing search functionality in App.tsx
 */
const DemoIntegration: React.FC = () => {
  const [selectedPerson, setSelectedPerson] = useState<PersonSearchResult | null>(null);

  const handlePersonConfirmed = (person: PersonSearchResult) => {
    console.log('Person confirmed:', person);
    setSelectedPerson(person);
    
    // Here you would typically:
    // 1. Call the backend API to fetch comprehensive person data
    // 2. Navigate to the profile view
    // 3. Update the application state
    
    // For demo purposes, just log the selection
    alert(`Selected: ${person.name} (${person.profession})`);
  };

  const handleBack = () => {
    setSelectedPerson(null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground dark">
      {!selectedPerson ? (
        <PersonSearchFlow 
          onPersonConfirmed={handlePersonConfirmed}
          onBack={handleBack}
        />
      ) : (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-primary mb-4">
              Person Selected: {selectedPerson.name}
            </h1>
            <p className="text-muted-foreground mb-4">
              {selectedPerson.profession}
            </p>
            <button
              onClick={handleBack}
              className="px-4 py-2 cyber-border rounded-md text-sm terminal-font hover:neon-glow transition-all duration-300"
            >
              Back to Search
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DemoIntegration;