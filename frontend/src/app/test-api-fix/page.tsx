'use client';

import React, { useState } from 'react';

export default function TestAPIFix() {
  const [personName, setPersonName] = useState('Satya Nadella');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const addLog = (message: string) => {
    setLogs(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`]);
    console.log(message);
  };

  const testAPIFix = async () => {
    if (!personName.trim()) return;
    
    setIsLoading(true);
    setResult(null);
    setError(null);
    setLogs([]);
    
    try {
      addLog(`🚀 Testing API fix for: ${personName}`);
      
      // Import the API function dynamically to get fresh logs
      const { api } = await import('../../utils/api');
      
      addLog('📡 Calling api.fetchPersonData...');
      const response = await api.fetchPersonData(
        `test_${personName.toLowerCase().replace(/\s+/g, '_')}`,
        personName.trim()
      );
      
      addLog('✅ API call completed successfully!');
      addLog(`📊 Timeline Events: ${response.data?.timeline?.length || 0}`);
      addLog(`📚 Data Sources: ${response.data?.sources?.length || 0}`);
      
      setResult(response.data);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      addLog(`❌ API call failed: ${errorMessage}`);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-center">
          🔧 Test API Fix
        </h1>
        
        <div className="bg-gray-800 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">API Connection Test</h2>
          <p className="text-gray-300 mb-4">
            This tests the fixed API function with fallback mechanism for the Wikipedia-first strategy.
          </p>
          
          <div className="flex gap-4 mb-4">
            <input
              type="text"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="Enter person name"
              className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
              disabled={isLoading}
            />
            <button
              onClick={testAPIFix}
              disabled={isLoading || !personName.trim()}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded-lg font-medium"
            >
              {isLoading ? 'Testing...' : 'Test API Fix'}
            </button>
          </div>
          
          {/* Logs Display */}
          {logs.length > 0 && (
            <div className="bg-black rounded-lg p-4 mb-4 font-mono text-sm">
              <h3 className="text-green-400 font-semibold mb-2">📋 API Logs:</h3>
              {logs.map((log, index) => (
                <div key={index} className="text-gray-300 mb-1">
                  {log}
                </div>
              ))}
            </div>
          )}
          
          {/* Error Display */}
          {error && (
            <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4 mb-4">
              <h3 className="text-red-400 font-semibold mb-2">❌ Error</h3>
              <p className="text-gray-300 text-sm">{error}</p>
              
              <div className="mt-3 text-xs text-gray-400">
                <p><strong>Possible solutions:</strong></p>
                <ul className="list-disc list-inside mt-1">
                  <li>Make sure your Next.js server is running (npm run dev)</li>
                  <li>Check if the server is running on the correct port</li>
                  <li>Verify CORS headers are properly configured</li>
                </ul>
              </div>
            </div>
          )}
          
          {/* Results Display */}
          {result && (
            <div className="bg-green-900/20 border border-green-500/30 rounded-lg p-4">
              <h3 className="text-green-400 font-semibold mb-4">✅ API Fix Working!</h3>
              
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
              
              {/* Timeline Events */}
              {result.timeline && result.timeline.length > 0 && (
                <div>
                  <p className="text-sm text-gray-400 mb-2">Timeline Events (First 3)</p>
                  <div className="space-y-2">
                    {result.timeline.slice(0, 3).map((event: any, index: number) => (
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
                    {result.timeline.length > 3 && (
                      <p className="text-gray-400 text-sm">... and {result.timeline.length - 3} more events</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-3">🔧 What This Tests</h3>
          <ul className="text-gray-300 space-y-2 text-sm">
            <li>✅ API connection to backend</li>
            <li>✅ Session-based Wikipedia-first strategy</li>
            <li>✅ Fallback mechanism if session fails</li>
            <li>✅ CORS header configuration</li>
            <li>✅ Error handling and logging</li>
          </ul>
          
          <div className="mt-4 p-3 bg-blue-900/20 border border-blue-500/30 rounded">
            <p className="text-blue-400 text-sm font-semibold">💡 How It Works:</p>
            <p className="text-gray-300 text-sm mt-1">
              1. First tries session-based Wikipedia-first strategy<br/>
              2. If that fails (session ID issues), uses direct Wikipedia-first endpoint<br/>
              3. Returns rich timeline data with 8-15+ events for famous people
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}