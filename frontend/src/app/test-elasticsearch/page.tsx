'use client';

import React, { useState, useEffect } from 'react';

interface ElasticsearchStats {
  connected: boolean;
  indexExists: boolean;
  documentCount: number;
  indexSize: number;
  indexSizeFormatted: string;
}

interface PersonData {
  personalInfo?: {
    profileImage?: string;
    location?: string;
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

export default function TestElasticsearch() {
  const [stats, setStats] = useState<ElasticsearchStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [personName, setPersonName] = useState('Satya Nadella');
  const [testResult, setTestResult] = useState<PersonData | null>(null);
  const [testLogs, setTestLogs] = useState<string[]>([]);

  const addLog = (message: string) => {
    setTestLogs(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`]);
    console.log(message);
  };

  // Load Elasticsearch stats on component mount
  useEffect(() => {
    loadElasticsearchStats();
  }, []);

  const loadElasticsearchStats = async () => {
    try {
      const response = await fetch('/api/elasticsearch/init');
      const data = await response.json();
      
      if (data.success) {
        setStats(data.stats);
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Failed to load Elasticsearch stats');
    }
  };

  const initializeElasticsearch = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/elasticsearch/init', {
        method: 'POST'
      });
      
      const data = await response.json();
      
      if (data.success) {
        setStats(data.stats);
        addLog('✅ Elasticsearch initialized successfully');
      } else {
        setError(data.error);
        addLog(`❌ Elasticsearch initialization failed: ${data.error}`);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      addLog(`❌ Elasticsearch initialization failed: ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  const resetElasticsearch = async () => {
    setIsLoading(true);
    
    try {
      const response = await fetch('/api/elasticsearch/init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reset: true })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setStats(data.stats);
        addLog('✅ Elasticsearch index reset successfully (mapping fixed)');
      } else {
        addLog(`❌ Elasticsearch reset failed: ${data.error}`);
      }
    } catch (err) {
      addLog(`❌ Elasticsearch reset failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const cleanupElasticsearch = async () => {
    setIsLoading(true);
    
    try {
      const response = await fetch('/api/elasticsearch/cleanup', {
        method: 'POST'
      });
      
      const data = await response.json();
      
      if (data.success) {
        setStats(prev => prev ? { ...prev, ...data.stats } : null);
        addLog('✅ Elasticsearch cleanup completed');
      } else {
        addLog(`❌ Elasticsearch cleanup failed: ${data.error}`);
      }
    } catch (err) {
      addLog(`❌ Elasticsearch cleanup failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const testElasticsearchFlow = async () => {
    if (!personName.trim()) return;
    
    setIsLoading(true);
    setTestResult(null);
    setTestLogs([]);
    
    try {
      addLog(`🔍 Testing Elasticsearch-first flow for: ${personName}`);
      
      // Import the API function dynamically
      const { api } = await import('../../utils/api');
      
      addLog('📡 Calling api.fetchPersonData (should check Elasticsearch first)...');
      const response = await api.fetchPersonData(
        `test_${personName.toLowerCase().replace(/\s+/g, '_')}`,
        personName.trim()
      );
      
      addLog('✅ API call completed successfully!');
      addLog(`📊 Timeline Events: ${response.data?.timeline?.length || 0}`);
      addLog(`📚 Data Sources: ${response.data?.sources?.length || 0}`);
      
      setTestResult(response.data);
      
      // Refresh stats to see if data was cached
      await loadElasticsearchStats();
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      addLog(`❌ Test failed: ${errorMessage}`);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-center">
          🔍 Test Elasticsearch Integration
        </h1>
        
        {/* Elasticsearch Status */}
        <div className="bg-gray-800 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Elasticsearch Status</h2>
          
          {stats ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="bg-gray-700 rounded p-3">
                <p className="text-sm text-gray-400">Connection</p>
                <p className={`font-bold ${stats.connected ? 'text-green-400' : 'text-red-400'}`}>
                  {stats.connected ? '✅ Connected' : '❌ Disconnected'}
                </p>
              </div>
              <div className="bg-gray-700 rounded p-3">
                <p className="text-sm text-gray-400">Index</p>
                <p className={`font-bold ${stats.indexExists ? 'text-green-400' : 'text-yellow-400'}`}>
                  {stats.indexExists ? '✅ Exists' : '⚠️ Missing'}
                </p>
              </div>
              <div className="bg-gray-700 rounded p-3">
                <p className="text-sm text-gray-400">Cached Persons</p>
                <p className="text-xl font-bold text-blue-400">{stats.documentCount}</p>
              </div>
              <div className="bg-gray-700 rounded p-3">
                <p className="text-sm text-gray-400">Index Size</p>
                <p className="text-sm font-bold text-purple-400">{stats.indexSizeFormatted}</p>
              </div>
            </div>
          ) : (
            <div className="bg-yellow-900/20 border border-yellow-500/30 rounded p-4 mb-4">
              <p className="text-yellow-400">Loading Elasticsearch status...</p>
            </div>
          )}
          
          <div className="flex gap-4 flex-wrap">
            <button
              onClick={initializeElasticsearch}
              disabled={isLoading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded font-medium"
            >
              {isLoading ? 'Initializing...' : 'Initialize Elasticsearch'}
            </button>
            <button
              onClick={resetElasticsearch}
              disabled={isLoading}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 rounded font-medium"
            >
              {isLoading ? 'Resetting...' : 'Reset Index (Fix Mapping)'}
            </button>
            <button
              onClick={cleanupElasticsearch}
              disabled={isLoading}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 rounded font-medium"
            >
              {isLoading ? 'Cleaning...' : 'Cleanup Expired Records'}
            </button>
            <button
              onClick={loadElasticsearchStats}
              disabled={isLoading}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-500 rounded font-medium"
            >
              Refresh Stats
            </button>
          </div>
        </div>
        
        {/* Test Elasticsearch Flow */}
        <div className="bg-gray-800 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Test Elasticsearch-First Flow</h2>
          <p className="text-gray-300 mb-4">
            This tests the complete flow: Elasticsearch cache → Wikipedia → AI analysis → Store in Elasticsearch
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
              onClick={testElasticsearchFlow}
              disabled={isLoading || !personName.trim()}
              className="px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 rounded-lg font-medium"
            >
              {isLoading ? 'Testing...' : 'Test Elasticsearch Flow'}
            </button>
          </div>
          
          {/* Test Logs */}
          {testLogs.length > 0 && (
            <div className="bg-black rounded-lg p-4 mb-4 font-mono text-sm max-h-64 overflow-y-auto">
              <h3 className="text-green-400 font-semibold mb-2">📋 Test Logs:</h3>
              {testLogs.map((log, index) => (
                <div key={index} className="text-gray-300 mb-1">
                  {log}
                </div>
              ))}
            </div>
          )}
          
          {/* Test Results */}
          {testResult && (
            <div className="bg-green-900/20 border border-green-500/30 rounded-lg p-4">
              <h3 className="text-green-400 font-semibold mb-4">✅ Test Results</h3>
              
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm text-gray-400">Timeline Events</p>
                  <p className="text-xl font-bold text-green-400">{testResult.timeline?.length || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-400">Data Sources</p>
                  <p className="text-xl font-bold text-green-400">{testResult.sources?.length || 0}</p>
                </div>
              </div>
              
              {testResult.professionalInfo?.company && (
                <div className="mb-2">
                  <p className="text-sm text-gray-400">Company</p>
                  <p className="text-white">{testResult.professionalInfo.company}</p>
                </div>
              )}
              
              {testResult.personalInfo?.location && (
                <div className="mb-4">
                  <p className="text-sm text-gray-400">Location</p>
                  <p className="text-white">{testResult.personalInfo.location}</p>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Error Display */}
        {error && (
          <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4 mb-8">
            <h3 className="text-red-400 font-semibold mb-2">❌ Error</h3>
            <p className="text-gray-300 text-sm">{error}</p>
          </div>
        )}
        
        {/* Information */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-3">🔍 How Elasticsearch Integration Works</h3>
          <ul className="text-gray-300 space-y-2 text-sm">
            <li>✅ <strong>Step 1:</strong> User confirms person → Check Elasticsearch cache first</li>
            <li>✅ <strong>Step 2:</strong> If cached data found → Return immediately (super fast!)</li>
            <li>✅ <strong>Step 3:</strong> If not cached → Search Wikipedia + AI analysis</li>
            <li>✅ <strong>Step 4:</strong> Store results in Elasticsearch for 15 days</li>
            <li>✅ <strong>Step 5:</strong> Next search for same person → Instant results from cache</li>
          </ul>
          
          <div className="mt-4 p-3 bg-blue-900/20 border border-blue-500/30 rounded">
            <p className="text-blue-400 text-sm font-semibold">💡 Benefits:</p>
            <p className="text-gray-300 text-sm mt-1">
              • <strong>Performance:</strong> Cached results return in milliseconds<br/>
              • <strong>Cost Savings:</strong> Reduces Wikipedia API calls and AI processing<br/>
              • <strong>User Experience:</strong> Instant results for previously searched people<br/>
              • <strong>Auto-Cleanup:</strong> Data expires after 15 days to stay fresh
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}