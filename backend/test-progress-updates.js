// Test progress updates during Wikipedia-first strategy
const { DataAggregationOrchestrator } = require('./dist/data-aggregation-orchestrator');

async function testProgressUpdates() {
  console.log('🧪 TESTING PROGRESS UPDATES');
  console.log('This tests the loading states during Wikipedia-first strategy...\n');
  
  try {
    // Create orchestrator
    const orchestrator = new DataAggregationOrchestrator(
      [], // platformAdapters
      null, // cacheManager
      null, // sessionManager
      null, // webCrawler
      null  // googleSearchAPI
    );
    
    console.log('✅ DataAggregationOrchestrator created successfully\n');
    
    // Track progress messages
    const progressMessages = [];
    const progressCallback = (message) => {
      progressMessages.push({
        timestamp: new Date().toISOString(),
        message: message
      });
      console.log(`📊 PROGRESS: ${message}`);
    };
    
    console.log('🎯 Testing progress updates for famous person (Satya Nadella)');
    console.log('📋 Expected progress flow:');
    console.log('   1. 🔍 Searching Wikipedia...');
    console.log('   2. ✅ Found Wikipedia data! Processing...');
    console.log('   3. 🤖 Analyzing Wikipedia data with AI...');
    console.log('   4. ⚡ Generating comprehensive timeline...');
    console.log('   5. ✅ Wikipedia success: Generated timeline\n');
    
    const startTime = Date.now();
    
    // Test with progress callback
    const result = await orchestrator.aggregatePersonData(
      'confirmed_satya_nadella_123',
      'Satya Nadella',
      [],
      progressCallback // This should trigger progress updates
    );
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    console.log('\n🎉 SUCCESS: Progress tracking test completed!');
    console.log(`⏱️  Duration: ${duration}ms`);
    console.log(`📊 Timeline Events: ${result.timeline?.length || 0}`);
    console.log(`📚 Data Sources: ${result.sources?.length || 0}`);
    
    console.log('\n📋 PROGRESS MESSAGES CAPTURED:');
    console.log('='.repeat(70));
    
    if (progressMessages.length > 0) {
      progressMessages.forEach((progress, index) => {
        const time = new Date(progress.timestamp).toLocaleTimeString();
        console.log(`${index + 1}. [${time}] ${progress.message}`);
      });
      
      console.log('\n✅ PROGRESS TRACKING SUCCESS!');
      console.log(`   📊 Captured ${progressMessages.length} progress updates`);
      console.log('   🎯 UI can now show proper loading states');
      
      // Check for key progress stages
      const hasWikipediaSearch = progressMessages.some(p => p.message.includes('Searching Wikipedia'));
      const hasWikipediaFound = progressMessages.some(p => p.message.includes('Found Wikipedia data'));
      const hasAIAnalysis = progressMessages.some(p => p.message.includes('Analyzing') || p.message.includes('AI'));
      const hasTimelineGeneration = progressMessages.some(p => p.message.includes('timeline') || p.message.includes('Generated'));
      
      console.log('\n🔍 PROGRESS STAGE ANALYSIS:');
      console.log(`   Wikipedia Search: ${hasWikipediaSearch ? '✅' : '❌'}`);
      console.log(`   Wikipedia Found: ${hasWikipediaFound ? '✅' : '❌'}`);
      console.log(`   AI Analysis: ${hasAIAnalysis ? '✅' : '❌'}`);
      console.log(`   Timeline Generation: ${hasTimelineGeneration ? '✅' : '❌'}`);
      
    } else {
      console.log('⚠️  No progress messages captured');
      console.log('   This means the progress callback is not working properly');
      console.log('   The UI will not show loading states');
    }
    
    console.log('\n🎯 UI LOADING STATES IMPLEMENTATION:');
    console.log('━'.repeat(70));
    console.log('✅ WHAT THE UI SHOULD SHOW:');
    console.log('   1. User confirms person → Show "Loading..." immediately');
    console.log('   2. "🔍 Searching Wikipedia..." → Show Wikipedia search loading');
    console.log('   3. "✅ Found Wikipedia data!" → Show data processing loading');
    console.log('   4. "🤖 Analyzing with AI..." → Show AI analysis loading');
    console.log('   5. "⚡ Generating timeline..." → Show timeline creation loading');
    console.log('   6. "✅ Complete!" → Show final results');
    console.log('');
    console.log('📱 FRONTEND INTEGRATION:');
    console.log('   - Use the progress messages from /api/fetch/person-data');
    console.log('   - Show loading spinner with current progress message');
    console.log('   - Update progress message in real-time');
    console.log('   - Hide loading when status = "completed"');
    console.log('━'.repeat(70));
    
  } catch (error) {
    console.error('❌ PROGRESS UPDATES TEST FAILED:', error.message);
    console.error('Stack trace:', error.stack);
    
    console.log('\n🔧 TROUBLESHOOTING:');
    console.log('1. Check that progress callback is being called');
    console.log('2. Verify the orchestrator method signature');
    console.log('3. Ensure progress updates are implemented in all steps');
  }
}

// Run the test
testProgressUpdates();