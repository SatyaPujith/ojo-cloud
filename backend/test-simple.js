// Simple test to check if the reverted logic works
const { SmartSearchController } = require('./dist/lib/smart-search-controller');

async function testSearch() {
  try {
    const controller = new SmartSearchController();
    
    console.log('Testing "Satya Pujith"...');
    const result = await controller.searchPerson('Satya Pujith');
    
    console.log('Strategy:', result.strategy);
    console.log('Common name detected:', result.commonNameDetected);
    console.log('Requires disambiguation:', result.requiresDisambiguation);
    console.log('Number of candidates:', result.candidates.length);
    
    if (result.candidates.length > 0) {
      console.log('First candidate:', result.candidates[0].name);
    }
    
  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

testSearch();