// Quick test to debug the smart search issue
const { SmartSearchController } = require('./lib/smart-search-controller');

async function testSmartSearch() {
  console.log('🧪 Testing Smart Search Controller...');
  
  const controller = new SmartSearchController();
  
  // Test with a famous person who should be in Wikipedia
  const testQueries = [
    'Elon Musk',
    'Satya Nadella', 
    'Bill Gates',
    'Albert Einstein'
  ];
  
  for (const query of testQueries) {
    console.log(`\n🔍 Testing: "${query}"`);
    try {
      const result = await controller.searchPerson(query);
      console.log(`Strategy: ${result.strategy}`);
      console.log(`Candidates: ${result.candidates.length}`);
      console.log(`Common name: ${result.commonNameDetected}`);
      console.log(`Requires disambiguation: ${result.requiresDisambiguation}`);
      
      if (result.candidates.length > 0) {
        console.log(`First candidate: ${result.candidates[0].name} (${result.candidates[0].source_type})`);
      }
    } catch (error) {
      console.error(`Error testing ${query}:`, error.message);
    }
  }
}

testSmartSearch().catch(console.error);