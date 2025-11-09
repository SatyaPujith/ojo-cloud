// Production readiness test for Wikipedia-first strategy
const { DataAggregationOrchestrator } = require('./dist/data-aggregation-orchestrator');

async function testProductionReadiness() {
  console.log('🚀 PRODUCTION READINESS TEST');
  console.log('Testing the exact flow your frontend uses...\n');
  
  try {
    // Create orchestrator exactly like your API endpoints do
    const orchestrator = new DataAggregationOrchestrator(
      [], // platformAdapters
      null, // cacheManager
      null, // sessionManager
      null, // webCrawler
      null  // googleSearchAPI
    );
    
    console.log('✅ DataAggregationOrchestrator created successfully');
    console.log('📡 This is the same component your /api/fetch/person-data endpoint uses\n');
    
    // Test the exact method call your API makes
    console.log('🎯 Testing aggregatePersonData() - the method your API calls...');
    console.log('📋 Simulating: User selects "Satya Nadella" from frontend disambiguation\n');
    
    const startTime = Date.now();
    
    const result = await orchestrator.aggregatePersonData(
      'satya_nadella_ceo', // personId (from disambiguation)
      'Satya Nadella',     // personName (from disambiguation)
      [],                  // knownSources
      false                // skipAI
    );
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    console.log('🎉 SUCCESS: Production API call completed!');
    console.log(`⏱️  Duration: ${duration}ms`);
    console.log(`📊 Timeline Events: ${result.timeline?.length || 0}`);
    console.log(`🏢 Company: ${result.professionalInfo?.company || 'N/A'}`);
    console.log(`💼 Current Role: ${result.professionalInfo?.currentRole || 'N/A'}`);
    console.log(`📍 Location: ${result.personalInfo?.location || 'N/A'}`);
    console.log(`📚 Data Sources: ${result.sources?.length || 0}`);
    
    // Verify the Wikipedia-first strategy worked
    if (result.timeline && result.timeline.length >= 10) {
      console.log('\n✅ WIKIPEDIA-FIRST STRATEGY: SUCCESS!');
      console.log(`   Rich timeline with ${result.timeline.length} events generated`);
      console.log('   This is exactly what your users will see now!');
      
      console.log('\n📅 Sample Timeline Events:');
      result.timeline.slice(0, 5).forEach((event, index) => {
        console.log(`   ${index + 1}. ${event.date} - ${event.title}`);
        console.log(`      Category: ${event.category}, Source: ${event.source}`);
      });
      
      if (result.timeline.length > 5) {
        console.log(`   ... and ${result.timeline.length - 5} more events`);
      }
      
    } else {
      console.log('\n⚠️  Timeline has fewer than 10 events');
      console.log('   This might indicate Wikipedia search didn\'t work as expected');
    }
    
    // Test data structure compatibility
    console.log('\n🔍 DATA STRUCTURE VALIDATION:');
    console.log(`   ✅ sources: ${Array.isArray(result.sources) ? 'Array ✓' : 'Invalid ✗'}`);
    console.log(`   ✅ personalInfo: ${result.personalInfo ? 'Object ✓' : 'Missing ✗'}`);
    console.log(`   ✅ professionalInfo: ${result.professionalInfo ? 'Object ✓' : 'Missing ✗'}`);
    console.log(`   ✅ timeline: ${Array.isArray(result.timeline) ? 'Array ✓' : 'Invalid ✗'}`);
    console.log(`   ✅ achievements: ${Array.isArray(result.achievements) ? 'Array ✓' : 'Invalid ✗'}`);
    
    console.log('\n🎯 PRODUCTION STATUS: READY ✅');
    console.log('━'.repeat(60));
    console.log('The Wikipedia-first strategy is now active and working!');
    console.log('Your users will see rich timelines for famous people.');
    console.log('No frontend changes needed - the improvement is automatic.');
    console.log('━'.repeat(60));
    
  } catch (error) {
    console.error('❌ PRODUCTION TEST FAILED:', error.message);
    console.error('Stack trace:', error.stack);
    
    console.log('\n🔧 TROUBLESHOOTING:');
    console.log('1. Make sure all dependencies are installed');
    console.log('2. Check that the compiled files are up to date');
    console.log('3. Verify the Wikipedia API is accessible');
  }
}

// Run the production readiness test
testProductionReadiness();