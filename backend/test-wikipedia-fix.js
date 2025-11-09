// Test the improved Wikipedia search
const { searchWikipediaCandidates } = require('./dist/wiki.js');

async function testWikipediaSearch() {
    console.log('🧪 Testing Improved Wikipedia Search\n');
    
    const testQueries = [
        'William Henry Gates III',
        'Bill Gates',
        'Satya Nadella',
        'Elon Musk'
    ];
    
    for (const query of testQueries) {
        console.log(`📋 Testing: "${query}"`);
        try {
            const results = await searchWikipediaCandidates(query);
            console.log(`✅ Found ${results.length} candidates`);
            
            if (results.length > 0) {
                console.log(`   Best match: ${results[0].name}`);
                console.log(`   URL: ${results[0].source_url}`);
                console.log(`   Snippet: ${results[0].snippet.substring(0, 100)}...`);
            } else {
                console.log('   ❌ No candidates found');
            }
        } catch (error) {
            console.error(`   ❌ Error: ${error.message}`);
        }
        console.log('');
    }
}

testWikipediaSearch();