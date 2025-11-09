'use client';

import React, { useState } from 'react';
import PersonConfirmationWithLoading from '../../components/PersonConfirmationWithLoading';

// Mock data representing the multiple persons from search results
const mockPersons = [
  {
    id: 'arun_subramanian_judge',
    name: 'Arun Subramanian',
    profession: 'US District Judge, New York',
    snippet: 'US District Judge for the Southern District of New York'
  },
  {
    id: 'arun_jaitley_politician',
    name: 'Arun Jaitley',
    profession: 'Indian Politician and Attorney',
    snippet: 'Former Finance Minister of India and senior BJP leader'
  },
  {
    id: 'arun_vijay_actor',
    name: 'Arun Vijay',
    profession: 'Tamil Actor',
    snippet: 'Indian actor who works primarily in Tamil cinema'
  },
  {
    id: 'arun_majumdar_stanford',
    name: 'Dr. Arun Majumdar',
    profession: 'Dean, Stanford',
    snippet: 'Dean of Stanford School of Engineering'
  }
];

interface PersonData {
  timeline?: Array<{
    date: string;
    title: string;
    description: string;
    category: string;
    source: string;
  }>;
  professionalInfo?: {
    company?: string;
    currentRole?: string;
  };
  personalInfo?: {
    location?: string;
  };
  sources?: Array<{
    platform: string;
    url: string;
  }>;
}

export default function PersonSelectionWithLoading() {
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [personData, setPersonData] = useState<PersonData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePersonSelect = (personId: string) => {
    setSelectedPerson(personId);
    setPersonData(null);
    setError(null);
  };

  const handleDataComplete = (data: PersonData) => {
    setPersonData(data);
    setSelectedPerson(null);
  };

  const handleError = (errorMessage: string) => {
    setError(errorMessage);
    setSelectedPerson(null);
  };

  const handleBackToSelection = () => {
    setSelectedPerson(null);
    setPersonData(null);
    setError(null);
  };

  return (
    <div className="container">
      <h1>Person Selection with Loading States</h1>
      <p>This demonstrates the Wikipedia-first strategy with proper loading states.</p>

      {!selectedPerson && !personData && !error && (
        <div className="person-selection">
          <h2>Search Results for "Arun"</h2>
          <p>Select a person to get their comprehensive profile:</p>
          
          <div className="persons-grid">
            {mockPersons.map((person) => (
              <div key={person.id} className="person-card">
                <h3>{person.name}</h3>
                <p className="profession">{person.profession}</p>
                <p className="snippet">{person.snippet}</p>
                <button 
                  onClick={() => handlePersonSelect(person.id)}
                  className="select-button"
                >
                  Select This Person
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedPerson && (
        <div className="confirmation-section">
          <h2>Confirming Person Selection</h2>
          <PersonConfirmationWithLoading
            personId={selectedPerson}
            personName={mockPersons.find(p => p.id === selectedPerson)?.name || 'Unknown'}
            onComplete={handleDataComplete}
            onError={handleError}
          />
          <button onClick={handleBackToSelection} className="back-button">
            ← Back to Selection
          </button>
        </div>
      )}

      {personData && (
        <div className="results-section">
          <h2>Profile Results</h2>
          <div className="results-card">
            <h3>Timeline Events: {personData.timeline?.length || 0}</h3>
            <p><strong>Company:</strong> {personData.professionalInfo?.company || 'N/A'}</p>
            <p><strong>Role:</strong> {personData.professionalInfo?.currentRole || 'N/A'}</p>
            <p><strong>Location:</strong> {personData.personalInfo?.location || 'N/A'}</p>
            <p><strong>Sources:</strong> {personData.sources?.length || 0}</p>
            
            {personData.sources && personData.sources.length > 0 && (
              <div className="sources">
                <h4>Data Sources:</h4>
                {personData.sources.map((source, index) => (
                  <div key={index} className="source-item">
                    <span className="source-platform">{source.platform}</span>
                    <a href={source.url} target="_blank" rel="noopener noreferrer">
                      {source.url}
                    </a>
                  </div>
                ))}
              </div>
            )}

            {personData.timeline && personData.timeline.length > 0 && (
              <div className="timeline">
                <h4>Timeline Events (First 5):</h4>
                {personData.timeline.slice(0, 5).map((event, index) => (
                  <div key={index} className="timeline-event">
                    <div className="event-date">{event.date}</div>
                    <div className="event-content">
                      <h5>{event.title}</h5>
                      <p>{event.description}</p>
                      <small>Category: {event.category} | Source: {event.source}</small>
                    </div>
                  </div>
                ))}
                {personData.timeline.length > 5 && (
                  <p>... and {personData.timeline.length - 5} more events</p>
                )}
              </div>
            )}
          </div>
          
          <button onClick={handleBackToSelection} className="back-button">
            ← Search Again
          </button>
        </div>
      )}

      {error && (
        <div className="error-section">
          <h2>Error Occurred</h2>
          <div className="error-card">
            <p>{error}</p>
          </div>
          <button onClick={handleBackToSelection} className="back-button">
            ← Try Again
          </button>
        </div>
      )}

      <style jsx>{`
        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        h1 {
          color: #333;
          text-align: center;
          margin-bottom: 10px;
        }

        .container > p {
          text-align: center;
          color: #666;
          margin-bottom: 30px;
        }

        .persons-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 20px;
          margin-top: 20px;
        }

        .person-card {
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 20px;
          background: white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          transition: transform 0.2s ease;
        }

        .person-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 8px rgba(0,0,0,0.15);
        }

        .person-card h3 {
          margin: 0 0 10px 0;
          color: #333;
        }

        .profession {
          color: #007bff;
          font-weight: 600;
          margin: 0 0 10px 0;
        }

        .snippet {
          color: #666;
          font-size: 14px;
          margin: 0 0 15px 0;
          line-height: 1.4;
        }

        .select-button {
          background: #28a745;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
          width: 100%;
        }

        .select-button:hover {
          background: #218838;
        }

        .confirmation-section,
        .results-section,
        .error-section {
          margin-top: 30px;
        }

        .results-card,
        .error-card {
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 20px;
          background: white;
          margin: 20px 0;
        }

        .results-card h3 {
          color: #28a745;
          margin: 0 0 15px 0;
        }

        .results-card p {
          margin: 5px 0;
          color: #333;
        }

        .sources {
          margin-top: 20px;
        }

        .sources h4 {
          color: #333;
          margin: 0 0 10px 0;
        }

        .source-item {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 5px 0;
          padding: 8px;
          background: #f8f9fa;
          border-radius: 4px;
        }

        .source-platform {
          background: #007bff;
          color: white;
          padding: 2px 8px;
          border-radius: 12px;
          font-size: 12px;
          font-weight: bold;
        }

        .source-item a {
          color: #007bff;
          text-decoration: none;
          font-size: 14px;
        }

        .source-item a:hover {
          text-decoration: underline;
        }

        .timeline {
          margin-top: 20px;
        }

        .timeline h4 {
          color: #333;
          margin: 0 0 15px 0;
        }

        .timeline-event {
          display: flex;
          gap: 15px;
          margin: 15px 0;
          padding: 15px;
          border-left: 3px solid #007bff;
          background: #f8f9fa;
          border-radius: 0 6px 6px 0;
        }

        .event-date {
          font-weight: bold;
          color: #007bff;
          min-width: 100px;
          font-size: 14px;
        }

        .event-content h5 {
          margin: 0 0 5px 0;
          color: #333;
        }

        .event-content p {
          margin: 0 0 5px 0;
          color: #666;
          line-height: 1.4;
        }

        .event-content small {
          color: #999;
        }

        .error-card {
          border-color: #dc3545;
          background: #f8d7da;
          color: #721c24;
        }

        .back-button {
          background: #6c757d;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 6px;
          cursor: pointer;
          margin-top: 20px;
        }

        .back-button:hover {
          background: #5a6268;
        }
      `}</style>
    </div>
  );
}