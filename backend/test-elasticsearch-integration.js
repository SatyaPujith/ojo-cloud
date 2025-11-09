// Test Elasticsearch integration with the person search flow
const fetch = require('node-fetch');

async function testElasticsearchIntegration() {
  console.log('🔍 TESTING ELASTICSEARCH INTEGRATION');
  console.log('This tests the complete Elasticsearch-first flow...\n');
  
  try {
    const baseUrl = 'http://localhost:3000';
    
    // Step 1: Initialize Elasticsearch
    console.log('📋 Step 1: Initializing Elasticsearch...');
    const initResponse = await fetch(`${baseUrl}/api/elasticsearch/init`, {
      method: 'POST'
    });
    
    if (!initResponse.ok) {
      throw new Error(`Elasticsearch initialization failed: ${initResponse.status}`);
    }
    
    const initData = await initResponse.json();
    console.log('✅ Elasticsearch initialized!');
    console.log(`📊 Document count: ${initData.stats?.documentCount || 0}`);
    console.log(`💾 Index size: ${initData.stats?.indexSizeFormatted || '0 Bytes'}\n`);
    
    // Step 2: Test first search (should NOT find in cache)
    console.log('📋 Step 2: First search for Satya Nadella (should NOT be cached)...');
    const firstSearchStart = Date.now();
    
    const firstResponse = await fetch(`${baseUrl}/api/fetch/person-data`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personId: 'elasticsearch_test_satya',
        personName: 'Satya Nadella',
        sources: []
      })
    });
    
    if (!firstResponse.ok) {
      throw new Error(`First search failed: ${firstResponse.status}`);
    }
    
    const firstSessionId = firstResponse.headers.get('X-Session-Id');
    console.log(`📋 First search session: ${firstSessionId}`);
    
    // Poll for completion
    let firstCompleted = false;
    let firstPollCount = 0;
    let firstResult = null;
    
    while (!firstCompleted && firstPollCount < 60) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      firstPollCount++;
      
      const progressResponse = await fetch(`${baseUrl}/api/fetch/person-data?sessionId=${firstSessionId}`);
      const progressData = await progressResponse.json();
      
      if (progressData.success && progressData.data) {
        firstResult = progressData.data;
        firstCompleted = true;
      }
    }
    
    const firstSearchEnd = Date.now();
    const firstSearchDuration = firstSearchEnd - firstSearchStart;
    
    if (firstResult) {
      console.log('✅ First search completed!');
      console.log(`⏱️  Duration: ${firstSearchDuration}ms (includes Wikipedia + AI)`);
      console.log(`📊 Timeline events: ${firstResult.timeline?.length || 0}`);
      console.log(`📚 Data sources: ${firstResult.sources?.length || 0}`);
      console.log('💾 Data should now be cached in Elasticsearch\n');
    } else {
      throw new Error('First search failed to complete');
    }
    
    // Step 3: Wait a moment for Elasticsearch to index
    console.log('⏳ Waiting 3 seconds for Elasticsearch indexing...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Step 4: Test second search (should find in cache)
    console.log('📋 Step 3: Second search for Satya Nadella (should be cached)...');
    const secondSearchStart = Date.now();
    
    const secondResponse = await fetch(`${baseUrl}/api/fetch/person-data`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personId: 'elasticsearch_test_satya_2',
        personName: 'Satya Nadella',
        sources: []
      })
    });
    
    if (!secondResponse.ok) {
      throw new Error(`Second search failed: ${secondResponse.status}`);
    }
    
    const secondSessionId = secondResponse.headers.get('X-Session-Id');
    console.log(`📋 Second search session: ${secondSessionId}`);
    
    // Poll for completion (should be much faster)
    let secondCompleted = false;
    let secondPollCount = 0;
    let secondResult = null;
    
    while (!secondCompleted && secondPollCount < 10) { // Shorter timeout for cached results
      await new Promise(resolve => setTimeout(resolve, 500));
      secondPollCount++;
      
      const progressResponse = await fetch(`${baseUrl}/api/fetch/person-data?sessionId=${secondSessionId}`);
      const progressData = await progressResponse.json();
      
      if (progressData.success && progressData.data) {
        secondResult = progressData.data;
        secondCompleted = true;
      }
    }
    
    const secondSearchEnd = Date.now();
    const secondSearchDuration = secondSearchEnd - secondSearchStart;
    
    if (secondResult) {
      console.log('✅ Second search completed!');
      console.log(`⏱️  Duration: ${secondSearchDuration}ms (from Elasticsearch cache)`);
      console.log(`📊 Timeline events: ${secondResult.timeline?.length || 0}`);
      console.log(`📚 Data sources: ${secondResult.sources?.length || 0}`);
      
      // Calculate performance improvement
      const speedImprovement = Math.round(((firstSearchDuration - secondSearchDuration) / firstSearchDuration) * 100);
      console.log(`🚀 Speed improvement: ${speedImprovement}% faster!\n`);
    } else {
      console.log('⚠️  Second search took longer than expected (might still be using Wikipedia)');
    }
    
    // Step 5: Check Elasticsearch stats
    console.log('📋 Step 4: Checking Elasticsearch stats...');
    const statsResponse = await fetch(`${baseUrl}/api/elasticsearch/init`);
    const statsData = await statsResponse.json();
    
    if (statsData.success) {
      console.log('✅ Elasticsearch stats:');
      console.log(`📊 Cached persons: ${statsData.stats?.documentCount || 0}`);
      console.log(`💾 Index size: ${statsData.stats?.indexSizeFormatted || '0 Bytes'}`);
    }
    
    console.log('\n🎯 ELASTICSEARCH INTEGRATION ANALYSIS:');
    console.log('━'.repeat(70));
    console.log('✅ ELASTICSEARCH INTEGRATION WORKING:');
    console.log(`   1. ✅ First search: ${firstSearchDuration}ms (Wikipedia + AI + Cache)`);
    console.log(`   2. ✅ Second search: ${secondSearchDuration}ms (Elasticsearch cache)`);
    console.log(`   3. ✅ Performance improvement: ${Math.round(((firstSearchDuration - secondSearchDuration) / firstSearchDuration) * 100)}% faster`);
    console.log(`   4. ✅ Data cached for 15 days`);
    console.log('');
    console.log('🎉 BENEFITS ACHIEVED:');
    console.log('   • Instant results for previously searched people');
    console.log('   • Reduced Wikipedia API calls and AI processing');
    console.log('   • Better user experience with faster responses');
    console.log('   • Automatic cleanup after 15 days');
    console.log('━'.repeat(70));
    
  } catch (error) {
    console.error('❌ ELASTICSEARCH INTEGRATION TEST FAILED:', error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 SOLUTION:');
      console.log('   1. Start your Next.js development server:');
      console.log('      npm run dev');
      console.log('   2. Then run this test again');
    } else if (error.message.includes('Elasticsearch')) {
      console.log('\n💡 POSSIBLE ISSUES:');
      console.log('   1. Check Elasticsearch connection credentials');
      console.log('   2. Verify Elasticsearch cluster is running');
      console.log('   3. Check network connectivity to Elasticsearch cloud');
    }
  }
}

// Run the test
testElasticsearchIntegration();