'use client';

import { useState } from 'react';

interface TimelineEvent {
  date: string;
  title: string;
  description: string;
  detailedDescription: string;
  category: string;
  source: string;
  confidence: number;
}

interface PersonResult {
  success: boolean;
  strategy?: string;
  person?: {
    name: string;
    profession: string;
    company?: string;
    location?: string;
    bio?: string;
    profileImage?: string;
  };
  timeline?: TimelineEvent[];
  analysis?: {
    totalEvents: number;
    sources: number;
    dataSource: string;
    message: string;
  };
  message?: string;
  error?: {
    message: string;
  };
}

export default function TestPersonSelection() {
  const [personName, setPersonName] = useState('Satya Nadella');
  const [result, setResult] = useState<PersonResult | null>(null);
  const [loading, setLoading] = useState(false);

  const testPersonSelection = async () => {
    if (!personName.trim()) return;
    
    setLoading(true);
    setResult(null);
    
    try {
      const response = await fetch('/api/test-person-selection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personName: personName.trim()
        })
      });
      
      const data = await response.json();
      setResult(data);
    } catch (error) {
      setResult({
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-center">
          🧪 Test Wikipedia-First Person Selection
        </h1>
        
        <div className="bg-gray-800 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Test Person Selection Strategy</h2>
          <p className="text-gray-300 mb-4">
            This tests the Wikipedia-first strategy: when you select a person, the system tries Wikipedia first for rich data, 
            then falls back to existing data if Wikipedia doesn't have information.
          </p>
          
          <div className="flex gap-4 mb-4">
            <input
              type="text"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="Enter person name (e.g., Satya Nadella)"
              className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
            />
            <button
              onClick={testPersonSelection}
              disabled={loading || !personName.trim()}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded-lg font-medium"
            >
              {loading ? 'Testing...' : 'Test Selection'}
            </button>
          </div>
          
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setPersonName('Satya Nadella')}
              className="px-3 py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm"
            >
              Satya Nadella
            </button>
            <button
              onClick={() => setPersonName('Elon Musk')}
              className="px-3 py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm"
            >
              Elon Musk
            </button>
            <button
              onClick={() => setPersonName('Unknown Person')}
              className="px-3 py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm"
            >
              Unknown Person
            </button>
          </div>
        </div>

        {result && (
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Results</h2>
            
            {result.success ? (
              <div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  <div className="bg-gray-700 rounded-lg p-4">
                    <h3 className="font-semibold text-green-400 mb-2">✅ Success</h3>
                    <p><strong>Strategy:</strong> {result.strategy}</p>
                    <p><strong>Name:</strong> {result.person?.name}</p>
                    <p><strong>Profession:</strong> {result.person?.profession}</p>
                    {result.person?.company && <p><strong>Company:</strong> {result.person.company}</p>}
                    {result.person?.location && <p><strong>Location:</strong> {result.person.location}</p>}
                  </div>
                  
                  <div className="bg-gray-700 rounded-lg p-4">
                    <h3 className="font-semibold text-blue-400 mb-2">📊 Analysis</h3>
                    <p><strong>Timeline Events:</strong> {result.analysis?.totalEvents || 0}</p>
                    <p><strong>Data Source:</strong> {result.analysis?.dataSource}</p>
                    <p><strong>Sources:</strong> {result.analysis?.sources || 0}</p>
                  </div>
                </div>

                {result.analysis?.message && (
                  <div className="bg-blue-900/50 border border-blue-700 rounded-lg p-4 mb-6">
                    <p className="text-blue-200">{result.analysis.message}</p>
                  </div>
                )}

                {result.message && (
                  <div className="bg-yellow-900/50 border border-yellow-700 rounded-lg p-4 mb-6">
                    <p className="text-yellow-200">{result.message}</p>
                  </div>
                )}

                {result.person?.bio && (
                  <div className="bg-gray-700 rounded-lg p-4 mb-6">
                    <h3 className="font-semibold mb-2">Biography</h3>
                    <p className="text-gray-300">{result.person.bio}</p>
                  </div>
                )}

                {result.timeline && result.timeline.length > 0 && (
                  <div className="bg-gray-700 rounded-lg p-4">
                    <h3 className="font-semibold mb-4">📅 Timeline ({result.timeline.length} events)</h3>
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {result.timeline.map((event, index) => (
                        <div key={index} className="border-l-2 border-blue-500 pl-4 py-2">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-blue-400 font-medium">{event.date}</span>
                            <span className="text-xs bg-gray-600 px-2 py-1 rounded">{event.category}</span>
                            <span className="text-xs text-gray-400">{event.source}</span>
                          </div>
                          <h4 className="font-medium">{event.title}</h4>
                          <p className="text-gray-300 text-sm">{event.description}</p>
                          {event.detailedDescription && event.detailedDescription !== event.description && (
                            <p className="text-gray-400 text-xs mt-1">{event.detailedDescription}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-red-900/50 border border-red-700 rounded-lg p-4">
                <h3 className="font-semibold text-red-400 mb-2">❌ Error</h3>
                <p className="text-red-200">{result.error?.message}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}