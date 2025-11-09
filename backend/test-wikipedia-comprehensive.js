// Test script to verify Wikipedia comprehensive search
const { searchWikipedia } = require('./lib/wiki.ts');

async function testWikipediaSearch() {
  try {
    console.log('Testing Wikipedia comprehensive search for Elon Musk...');
    
    const results = await searchWikipedia('Elon Musk');
    
    console.log(`Found ${results.length} Wikipedia results`);
    
    if (results.length > 0) {
      const firstResult = results[0];
      console.log('First result:');
      console.log('- URL:', firstResult.url);
      console.log('- Extract length:', firstResult.extract.length);
      console.log('- Has timeline:', firstResult.timeline ? firstResult.timeline.length : 0, 'events');
      console.log('- Extract preview:', firstResult.extract.substring(0, 200) + '...');
      
      if (firstResult.timeline && firstResult.timeline.length > 0) {
        console.log('Timeline events:');
        firstResult.timeline.slice(0, 3).forEach((event, i) => {
          console.log(`  ${i + 1}. ${event.date}: ${event.event_text}`);
        });
      }
    }
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testWikipediaSearch();