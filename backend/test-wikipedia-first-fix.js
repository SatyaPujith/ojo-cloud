// Test the Wikipedia-first strategy fix
const fetch = require('node-fetch');

async function testWikipediaFirstFix() {
    console.log('🧪 Testing Wikipedia-First Strategy Fix\n');
    
    const baseUrl = 'http://localhost:3000';
    const testPerson = 'William Henry Gates III';
    
    try {
        console.log(`📋 Testing Wikipedia-first for: "${testPerson}"`);
        console.log('Expected: Should find Bill Gates on Wikipedia and NOT do multi-source search\n');
        
        const searchStart = Date.now();
        
        const searchResponse = await fetch(`${baseUrl}/api/fetch/person-data`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                personId: `wikipedia_test_${Date.now()}`,
                personName: testPerson,
                sources: []
            })
        });
        
        if (!searchResponse.ok) {
            throw new Error(`Search failed: ${searchResponse.status}`);
        }
        
        const sessionId = searchResponse.headers.get('X-Session-Id');
        console.log(`📋 Session ID: ${sessionId}`);
        
        // Monitor the logs to see if it does multi-source search
        let completed = false;
        let pollCount = 0;
        let result = null;
        let foundWikipediaSuccess = false;
        let foundMultiSourceSearch = false;
        
        while (!completed && pollCount < 60) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            pollCount++;
            
            const progressResponse = await fetch(`${baseUrl}/api/fetch/person-data?sessionId=${sessionId}`);
            const progressData = await progressResponse.json();
            
            if (progressData.success && progressData.data) {
                result = progressData.data;
                completed = true;
            } else if (progressData.progress) {
                const progress = progressData.progress.currentSource || '';
                console.log(`🔄 Progress: ${progress}`);
                
                if (progress.includes('Wikipedia success')) {
                    foundWikipediaSuccess = true;
                }
                if (progress.includes('STARTING MULTI-SOURCE SEARCH')) {
                    foundMultiSourceSearch = true;
                }
            }
        }
        
        const searchEnd = Date.now();
        const searchDuration = searchEnd - searchStart;
        
        console.log('\n🎯 TEST RESULTS:');
        console.log('━'.repeat(50));
        
        if (result) {
            console.log('✅ Search completed successfully');
            console.log(`⏱️  Duration: ${searchDuration}ms`);
            console.log(`📊 Timeline events: ${result.timeline?.length || 0}`);
            console.log(`📚 Data sources: ${result.sources?.length || 0}`);
            
            if (foundWikipediaSuccess && !foundMultiSourceSearch) {
                console.log('🎉 SUCCESS: Wikipedia-first strategy worked!');
                console.log('✅ Found data on Wikipedia');
                console.log('✅ Did NOT trigger multi-source search');
                console.log('✅ Performance optimized');
            } else if (foundWikipediaSuccess && foundMultiSourceSearch) {
                console.log('⚠️  PARTIAL SUCCESS: Found Wikipedia but still did multi-source');
                console.log('✅ Found data on Wikipedia');
                console.log('❌ Still triggered multi-source search (unnecessary)');
            } else if (!foundWikipediaSuccess && foundMultiSourceSearch) {
                console.log('❌ FAILED: Wikipedia-first did not work');
                console.log('❌ Did not find data on Wikipedia');
                console.log('❌ Had to use multi-source search');
            } else {
                console.log('❓ UNCLEAR: Could not determine search strategy used');
            }
        } else {
            console.log('❌ Search failed to complete');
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

testWikipediaFirstFix();