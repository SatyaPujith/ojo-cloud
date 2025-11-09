// Test script to verify multiple person detection
const { ComprehensiveDataCollector } = require('./dist/lib/comprehensive-data-collector');
const { AIPersonAnalyzer } = require('./dist/lib/ai-person-analyzer');

async function testMultiplePersonDetection() {
  try {
    console.log('🧪 Testing multiple person detection for common name...');
    
    // Test with a common name that should have multiple persons
    const testQuery = 'Satya';
    
    console.log(`\n📊 Testing query: "${testQuery}"`);
    
    // Step 1: Collect comprehensive data
    console.log('Step 1: Collecting comprehensive data...');
    const dataCollector = new ComprehensiveDataCollector();
    const comprehensiveData = await dataCollector.collectAllData(testQuery);
    
    console.log(`✅ Collected data from ${comprehensiveData.collectedSources.length} sources`);
    
    // Step 2: Analyze with AI
    console.log('Step 2: Analyzing with AI...');
    const aiAnalyzer = new AIPersonAnalyzer();
    const aiAnalysis = await aiAnalyzer.analyzeAllData(comprehensiveData);
    
    console.log(`\n🎯 RESULTS:`);
    console.log(`- Total sources analyzed: ${aiAnalysis.totalSourcesAnalyzed}`);
    console.log(`- Distinct persons found: ${aiAnalysis.distinctPersonsFound}`);
    console.log(`- AI reasoning: ${aiAnalysis.aiReasoning}`);
    
    console.log(`\n👥 PERSONS IDENTIFIED:`);
    aiAnalysis.persons.forEach((person, index) => {
      console.log(`\nPerson ${index + 1}:`);
      console.log(`  Name: ${person.name}`);
      console.log(`  Confidence: ${person.confidence}`);
      console.log(`  Sources: ${person.sources.length}`);
      console.log(`  Profession: ${person.refinedProfile.profession}`);
      console.log(`  Location: ${person.refinedProfile.location || 'Not specified'}`);
      console.log(`  Company: ${person.refinedProfile.company || 'Not specified'}`);
      console.log(`  Timeline events: ${person.comprehensiveTimeline.length}`);
    });
    
    // Test success criteria
    if (aiAnalysis.distinctPersonsFound > 1) {
      console.log(`\n✅ SUCCESS: Multiple persons detected (${aiAnalysis.distinctPersonsFound})`);
    } else {
      console.log(`\n⚠️  WARNING: Only ${aiAnalysis.distinctPersonsFound} person detected for common name "${testQuery}"`);
      console.log('This might indicate the AI is not properly distinguishing between different persons.');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testMultiplePersonDetection();