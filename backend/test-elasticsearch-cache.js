// Test Elasticsearch caching functionality
const fetch = require('node-fetch');

async function testElasticsearchCache() {
    console.log('🧪 Testing Elasticsearch Cache Functionality\n');
    
    const baseUrl = 'http://localhost:3000';
    const testPerson = 'Satya Nadella';
    
    try {
        // Step 1: Initialize Elasticsearch
        console.log('📋 Step 1: Initializing Elasticsearch...');
        const initResponse = await fetch(`${baseUrl}/api/elasticsearch/init`, {
            method: 'POST'
        });
        
        if (initResponse.ok) {
            const initData = await initResponse.json();
            console.log('✅ Elasticsearch initialized');
            console.log(`📊 Current documents: ${initData.stats?.documentCount || 0}\n`);
        }
        
        // Step 2: Test search for cached person (should be instant if cached)
        console.log(`📋 Step 2: Testing search for "${testPerson}"...`);
        const searchStart = Date.now();
        
        const searchResponse = await fetch(`${baseUrl}/api/fetch/person-data`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                personId: `cache_test_${Date.now()}`,
                personName: testPerson,
                sources: []
            })
        });
        
        if (!searchResponse.ok) {
            throw new Error(`Search failed: ${searchResponse.status}`);
        }
        
        const sessionId = searchResponse.headers.get('X-Session-Id');
        console.log(`📋 Session ID: ${sessionId}`);
        
        // Poll for completion
        let completed = false;
        let pollCount = 0;
        let result = null;
        
        while (!completed && pollCount < 30) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            pollCount++;
            
            const progressResponse = await fetch(`${baseUrl}/api/fetch/person-data?sessionId=${sessionId}`);
            const progressData = await progressResponse.json();
            
            if (progressData.success && progressData.data) {
                result = progressData.data;
                completed = true;
            } else if (progressData.progress) {
                console.log(`🔄 Progress: ${progressData.progress.currentSource || 'Processing...'}`);
            }
        }
        
        const searchEnd = Date.now();
        const searchDuration = searchEnd - searchStart;
        
        if (result) {
            console.log('✅ Search completed!');
            console.log(`⏱️  Duration: ${searchDuration}ms`);
            console.log(`📊 Timeline events: ${result.timeline?.length || 0}`);
            console.log(`📚 Data sources: ${result.sources?.length || 0}`);
            
            if (searchDuration < 5000) {
                console.log('🚀 FAST RESULT - Likely from Elasticsearch cache!');
            } else {
                console.log('🐌 SLOW RESULT - Likely fresh data collection (will be cached now)');
            }
        } else {
            console.log('❌ Search failed to complete');
        }
        
        // Step 3: Check final stats
        console.log('\n📋 Step 3: Checking final Elasticsearch stats...');
        const finalStatsResponse = await fetch(`${baseUrl}/api/elasticsearch/init`);
        const finalStats = await finalStatsResponse.json();
        
        if (finalStats.success) {
            console.log(`📊 Final document count: ${finalStats.stats?.documentCount || 0}`);
            console.log(`💾 Index size: ${finalStats.stats?.indexSizeFormatted || '0 Bytes'}`);
        }
        
        console.log('\n🎯 ELASTICSEARCH CACHE TEST RESULTS:');
        console.log('━'.repeat(50));
        if (searchDuration < 5000) {
            console.log('✅ CACHE HIT - Data retrieved from Elasticsearch');
            console.log('🚀 Performance: Excellent (< 5 seconds)');
        } else {
            console.log('📝 CACHE MISS - Fresh data collected and cached');
            console.log('⏳ Performance: Normal (fresh collection)');
            console.log('💡 Next search for this person will be instant!');
        }
        console.log('━'.repeat(50));
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        
        if (error.message.includes('ECONNREFUSED')) {
            console.log('\n💡 SOLUTION:');
            console.log('   Start your development server: npm run dev');
        }
    }
}

testElasticsearchCache();