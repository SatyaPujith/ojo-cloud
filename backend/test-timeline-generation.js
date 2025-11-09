const { DataAggregationOrchestrator } = require('./lib/data-aggregation-orchestrator');

async function testTimelineGeneration() {
  console.log('🧪 Testing Enhanced Timeline Generation');
  console.log('=====================================');
  
  try {
    const orchestrator = new DataAggregationOrchestrator();
    
    console.log('📊 Starting data aggregation for: Satya Pujith');
    
    const result = await orchestrator.aggregatePersonData(
      'Satya Pujith',
      [], // No known sources
      false // Don't skip AI
    );
    
    console.log('\n✅ Timeline Generation Results:');
    console.log('==============================');
    console.log(`📈 Total Timeline Events: ${result.timeline?.length || 0}`);
    console.log(`📊 Sources Collected: ${result.sources?.length || 0}`);
    console.log(`🎯 Events per Source: ${result.sources?.length > 0 ? Math.round((result.timeline?.length || 0) / result.sources.length) : 0}`);
    
    if (result.timeline && result.timeline.length > 0) {
      console.log('\n📋 Sample Timeline Events:');
      console.log('==========================');
      
      result.timeline.slice(0, 5).forEach((event, index) => {
        console.log(`\n${index + 1}. ${event.title || 'Untitled Event'}`);
        console.log(`   📅 Date: ${event.date || 'No date'}`);
        console.log(`   📂 Category: ${event.category || 'Unknown'}`);
        console.log(`   📝 Description: ${event.description || 'No description'}`);
        console.log(`   🔗 Source: ${event.source || 'Unknown'}`);
        console.log(`   ⭐ Confidence: ${event.confidence || 'N/A'}`);
      });
      
      if (result.timeline.length > 5) {
        console.log(`\n... and ${result.timeline.length - 5} more events`);
      }
      
      // Analyze timeline quality
      console.log('\n📊 Timeline Quality Analysis:');
      console.log('=============================');
      
      const categories = {};
      const sourcesUsed = {};
      let eventsWithDates = 0;
      let eventsWithDetailedDesc = 0;
      
      result.timeline.forEach(event => {
        // Count categories
        const category = event.category || 'unknown';
        categories[category] = (categories[category] || 0) + 1;
        
        // Count sources
        const source = event.source || 'unknown';
        sourcesUsed[source] = (sourcesUsed[source] || 0) + 1;
        
        // Count events with dates
        if (event.date) eventsWithDates++;
        
        // Count events with detailed descriptions
        if (event.description && event.description.length > 50) eventsWithDetailedDesc++;
      });
      
      console.log(`📅 Events with dates: ${eventsWithDates}/${result.timeline.length}`);
      console.log(`📝 Events with detailed descriptions: ${eventsWithDetailedDesc}/${result.timeline.length}`);
      console.log(`📂 Categories found: ${Object.keys(categories).join(', ')}`);
      console.log(`🔗 Sources used: ${Object.keys(sourcesUsed).join(', ')}`);
      
      console.log('\n📈 Category Distribution:');
      Object.entries(categories).forEach(([category, count]) => {
        console.log(`   ${category}: ${count} events`);
      });
      
      console.log('\n🔗 Source Distribution:');
      Object.entries(sourcesUsed).forEach(([source, count]) => {
        console.log(`   ${source}: ${count} events`);
      });
    }
    
    console.log('\n🎉 Timeline generation test completed successfully!');
    
  } catch (error) {
    console.error('❌ Timeline generation test failed:', error);
  }
}

// Run the test
testTimelineGeneration().then(() => {
  console.log('\n✅ Test completed');
  process.exit(0);
}).catch(error => {
  console.error('❌ Test failed:', error);
  process.exit(1);
});