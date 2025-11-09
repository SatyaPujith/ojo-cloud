'use client';

import React, { useState } from 'react';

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

export default function TestWikipediaFirst() {
  const [personName, setPersonName] = useState('Satya Nadella');
  const [isLoading, setIsLoading] = useState(false);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<PersonData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const testWikipediaFirst = async () => {
    if (!personName.trim()) return;
    
    setIsLoading(true);
    setProgressMessage('🔄 Initializing Wikipedia-first strategy...');
    setResult(null);
    setError(null);
    
    try {
      console.log(`🎯 Testing Wikipedia-first strategy for: ${personName}`);
      
      // Step 1: Start data aggregation
      const startResponse = await fetch('/api/fetch/person-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personId: `test_${personName.toLowerCase().replace(/\s+/g, '_')}`,
          personName: personName.trim(),
          sources: []
        })
      });

      if (!startResponse.ok) {
        throw new Error('Failed to start Wikipedia-first strategy');
      }

      const startData = await startResponse.json();
      const sessionId = startResponse.headers.get('X-Session-Id');

      if (!sessionId) {
        throw new Error('No session ID received');
      }

      console.log(`✅ Wikipedia-first strategy started with session: ${sessionId}`);
      setProgressMessage('📚 Searching Wikipedia for comprehensive biographical data...');

      // Step 2: Poll for progress updates
      let completed = false;
      let pollCount = 0;
      const maxPolls = 60;

      while (!completed && pollCount < maxPolls) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        pollCount++;

        const progressResponse = await fetch(`/api/fetch/person-data?sessionId=${sessionId}`);

        if (!progressResponse.ok) {
          throw new Error('Failed to get progress');
        }

        const progressData = await progressResponse.json();

        if (progressData.success) {
          if (progressData.data) {
            // Completed!
            console.log(`✅ Wikipedia-first strategy completed!`);
            setProgressMessage('✅ Wikipedia-first strategy completed successfully!');
            setResult(progressData.data);
            completed = true;
          } else if (progressData.progress) {
            // Update progress
            const message = progressData.progress.currentSource || 'Processing...';
            setProgressMessage(message);
            console.log(`🔄 Progress: ${message}`);
          }
        } else {
          throw new Error(progressData.error?.message || 'Unknown error');
        }
      }

      if (!completed) {
        throw new Error('Wikipedia-first strategy timeout');
      }

    } catch (err) {
      console.error('❌ Wikipedia-first strategy failed:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
      setProgressMessage('');
    }
  };

  const getProgressIcon = (message: string) => {
    if (message.includes('Wikipedia')) return '📚';
    if (message.includes('AI') || message.includes('Analyzing')) return '🤖';
    if (message.includes('timeline') || message.includes('Generating')) return '⚡';
    if (message.includes('Complete')) return '✅';
    return '🔄';
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-center">
          🧪 Test Wikipedia-First Strategy
        </h1>
        
        <div className="bg-gray-800 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Wikipedia-First Strategy Test</h2>
          <p className="text-gray-300 mb-4">
            This tests the exact Wikipedia-first strategy that should happen when you confirm a person selection.
            It will search Wikipedia first, then use AI to generate a comprehensive timeline.
          </p>
          
          <div className="flex gap-4 mb-4">
            <input
              type="text"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="Enter person name (e.g., Satya Nadella)"
              className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
              disabled={isLoading}
            />
            <button
              onClick={testWikipediaFirst}
              disabled={isLoading || !personName.trim()}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded-lg font-medium"
            >
              {isLoading ? 'Processing...' : 'Test Wikipedia-First'}
            </button>
          </div>
          
          {/* Progress Display */}
          {isLoading && (
            <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4 mb-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-5 h-5 border-2 border-blue-400/20 border-t-blue-400 rounded-full animate-spin"></div>
                <h3 className="text-blue-400 font-semibold">Wikipedia-First Strategy Active</h3>
              </div>
              
              <div className="flex items-center gap-2 text-sm">
                <span className="text-lg">{getProgressIcon(progressMessage)}</span>
                <span className="text-gray-300">{progressMessage || 'Initializing...'}</span>
              </div>
              
              <div className="mt-3 text-xs text-gray-400">
                This is the same process that happens when you confirm a person in the main UI.
              </div>
            </div>
          )}
          
          {/* Error Display */}
          {error && (
            <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4 mb-4">
              <h3 className="text-red-400 font-semibold mb-2">❌ Error</h3>
              <p className="text-gray-300 text-sm">{error}</p>
            </div>
          )}
          
          {/* Results Display */}
          {result && (
            <div className="bg-green-900/20 border border-green-500/30 rounded-lg p-4">
              <h3 className="text-green-400 font-semibold mb-4">✅ Wikipedia-First Strategy Results</h3>
              
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm text-gray-400">Timeline Events</p>
                  <p className="text-xl font-bold text-green-400">{result.timeline?.length || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-400">Data Sources</p>
                  <p className="text-xl font-bold text-green-400">{result.sources?.length || 0}</p>
                </div>
              </div>
              
              <div className="mb-4">
                <p className="text-sm text-gray-400">Company</p>
                <p className="text-white">{result.professionalInfo?.company || 'N/A'}</p>
              </div>
              
              <div className="mb-4">
                <p className="text-sm text-gray-400">Location</p>
                <p className="text-white">{result.personalInfo?.location || 'N/A'}</p>
              </div>
              
              {/* Data Sources */}
              {result.sources && result.sources.length > 0 && (
                <div className="mb-4">
                  <p className="text-sm text-gray-400 mb-2">Data Sources</p>
                  {result.sources.map((source, index) => (
                    <div key={index} className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${
                        source.platform === 'wikipedia' 
                          ? 'bg-blue-600 text-white' 
                          : 'bg-gray-600 text-gray-200'
                      }`}>
                        {source.platform}
                      </span>
                      <a 
                        href={source.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 text-sm truncate"
                      >
                        {source.url}
                      </a>
                    </div>
                  ))}
                </div>
              )}
              
              {/* Timeline Events */}
              {result.timeline && result.timeline.length > 0 && (
                <div>
                  <p className="text-sm text-gray-400 mb-2">Timeline Events (First 5)</p>
                  <div className="space-y-2">
                    {result.timeline.slice(0, 5).map((event, index) => (
                      <div key={index} className="bg-gray-800 rounded p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-blue-400 font-mono text-sm">{event.date}</span>
                          <span className="px-2 py-1 bg-gray-700 rounded text-xs">{event.category}</span>
                          <span className="px-2 py-1 bg-blue-600 rounded text-xs">{event.source}</span>
                        </div>
                        <h4 className="font-semibold text-white mb-1">{event.title}</h4>
                        <p className="text-gray-300 text-sm">{event.description}</p>
                      </div>
                    ))}
                    {result.timeline.length > 5 && (
                      <p className="text-gray-400 text-sm">... and {result.timeline.length - 5} more events</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-3">🎯 What This Tests</h3>
          <ul className="text-gray-300 space-y-2 text-sm">
            <li>✅ Wikipedia-first strategy activation</li>
            <li>✅ Real-time progress updates</li>
            <li>✅ AI analysis of Wikipedia data</li>
            <li>✅ Comprehensive timeline generation</li>
            <li>✅ Rich biographical data extraction</li>
          </ul>
          
          <div className="mt-4 p-3 bg-yellow-900/20 border border-yellow-500/30 rounded">
            <p className="text-yellow-400 text-sm font-semibold">💡 Expected Results:</p>
            <p className="text-gray-300 text-sm mt-1">
              For famous people like Satya Nadella, you should see 8-15+ timeline events with Wikipedia as a source.
              This is much better than the 1-3 events you were seeing before!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}