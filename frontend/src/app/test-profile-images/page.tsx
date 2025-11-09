'use client';

import React, { useState } from 'react';

interface PersonData {
  personalInfo?: {
    profileImage?: string;
    location?: string;
    bio?: string;
  };
  professionalInfo?: {
    company?: string;
    currentRole?: string;
  };
  timeline?: Array<{
    date: string;
    title: string;
    description: string;
    category: string;
    source: string;
  }>;
  sources?: Array<{
    platform: string;
    url: string;
  }>;
}

export default function TestProfileImages() {
  const [personName, setPersonName] = useState('Satya Nadella');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<PersonData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const testProfileImage = async () => {
    if (!personName.trim()) return;
    
    setIsLoading(true);
    setResult(null);
    setError(null);
    
    try {
      console.log(`🖼️ Testing profile image fetching for: ${personName}`);
      
      // Import the API function dynamically
      const { api } = await import('../../utils/api');
      
      const response = await api.fetchPersonData(
        `test_${personName.toLowerCase().replace(/\s+/g, '_')}`,
        personName.trim()
      );
      
      console.log('✅ API response received:', response.data);
      console.log('🖼️ Profile image URL:', response.data?.personalInfo?.profileImage);
      
      setResult(response.data);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error('❌ Profile image test failed:', errorMessage);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-center">
          🖼️ Test Wikipedia Profile Images
        </h1>
        
        <div className="bg-gray-800 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Wikipedia Profile Image Test</h2>
          <p className="text-gray-300 mb-4">
            This tests if Wikipedia profile images are being fetched and included in the person data.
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
              onClick={testProfileImage}
              disabled={isLoading || !personName.trim()}
              className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 rounded-lg font-medium"
            >
              {isLoading ? 'Testing...' : 'Test Profile Image'}
            </button>
          </div>
          
          {/* Loading State */}
          {isLoading && (
            <div className="bg-purple-900/20 border border-purple-500/30 rounded-lg p-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-purple-400/20 border-t-purple-400 rounded-full animate-spin"></div>
                <span className="text-purple-400">Fetching Wikipedia profile image...</span>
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
              <h3 className="text-green-400 font-semibold mb-4">✅ Profile Image Test Results</h3>
              
              {/* Profile Image Display */}
              <div className="mb-6">
                <h4 className="text-white font-semibold mb-3">🖼️ Profile Image</h4>
                {result.personalInfo?.profileImage ? (
                  <div className="flex items-start gap-4">
                    <img
                      src={result.personalInfo.profileImage}
                      alt={personName}
                      className="w-32 h-32 rounded-lg object-cover border-2 border-green-500"
                      onError={(e) => {
                        console.error('Image failed to load:', result.personalInfo?.profileImage);
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                    <div>
                      <p className="text-green-400 font-semibold">✅ Wikipedia Profile Image Found!</p>
                      <p className="text-gray-300 text-sm mt-1">
                        <strong>URL:</strong> {result.personalInfo.profileImage}
                      </p>
                      <p className="text-gray-400 text-xs mt-2">
                        This image was fetched from Wikipedia and will be displayed in the main UI.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-4 bg-yellow-900/20 border border-yellow-500/30 rounded">
                    <div className="w-16 h-16 bg-gray-700 rounded-lg flex items-center justify-center">
                      <span className="text-gray-400 text-2xl">👤</span>
                    </div>
                    <div>
                      <p className="text-yellow-400 font-semibold">⚠️ No Profile Image Found</p>
                      <p className="text-gray-300 text-sm">
                        Wikipedia data was fetched but no profile image was available.
                      </p>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Basic Info */}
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
              
              {result.professionalInfo?.company && (
                <div className="mb-2">
                  <p className="text-sm text-gray-400">Company</p>
                  <p className="text-white">{result.professionalInfo.company}</p>
                </div>
              )}
              
              {result.personalInfo?.location && (
                <div className="mb-4">
                  <p className="text-sm text-gray-400">Location</p>
                  <p className="text-white">{result.personalInfo.location}</p>
                </div>
              )}
              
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
            </div>
          )}
        </div>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-3">🖼️ What This Tests</h3>
          <ul className="text-gray-300 space-y-2 text-sm">
            <li>✅ Wikipedia profile image fetching</li>
            <li>✅ Image URL inclusion in API response</li>
            <li>✅ Image display in frontend</li>
            <li>✅ Fallback when no image available</li>
            <li>✅ Integration with Wikipedia-first strategy</li>
          </ul>
          
          <div className="mt-4 p-3 bg-purple-900/20 border border-purple-500/30 rounded">
            <p className="text-purple-400 text-sm font-semibold">💡 Expected Results:</p>
            <p className="text-gray-300 text-sm mt-1">
              For famous people like Satya Nadella, you should see their Wikipedia profile image displayed above.
              The image URL should be included in personalInfo.profileImage and displayed in your main UI.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}