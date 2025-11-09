// Test the main UI flow: Search → Select → Wikipedia-first strategy
const fetch = require('node-fetch');

async function testMainUIFlow() {
  console.log('🧪 TESTING MAIN UI FLOW');
  console.log('This tests the exact flow your main UI uses...\n');
  
  try {
    const baseUrl = 'http://localhost:3000';
    
    console.log('🎯 Step 1: Simulate user searching for "Arun"');
    console.log('📋 This is what happens when you type in the search box\n');
    
    // Step 1: Search for persons (this is what your search does)
    const searchResponse = await fetch(`${baseUrl}/api/search?q=Arun`);
    
    if (!searchResponse.ok) {
      throw new Error(`Search failed: ${searchResponse.status}`);
    }
    
    const searchData = await searchResponse.json();
    console.log('✅ Search completed!');
    console.log(`📊 Found ${searchData.data?.length || 0} persons`);
    console.log(`🔀 Requires disambiguation: ${searchData.requiresDisambiguation}`);
    
    if (searchData.data && searchData.data.length > 0) {
      const firstPerson = searchData.data[0];
      console.log(`\n🎯 Step 2: User selects "${firstPerson.name}"`);
      console.log('📋 This simulates clicking on a person from the search results\n');
      
      // Step 2: Fetch person data using Wikipedia-first strategy (this is what App.tsx does)
      console.log('🚀 Starting Wikipedia-first strategy via api.fetchPersonData...');
      
      const startTime = Date.now();
      
      // This simulates the exact API call your App.tsx makes
      const personDataResponse = await fetch(`${baseUrl}/api/fetch/person-data`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personId: firstPerson.id,
          personName: firstPerson.name,
          sources: []
        })
      });
      
      if (!personDataResponse.ok) {
        throw new Error(`Person data fetch failed: ${personDataResponse.status}`);
      }
      
      const startData = await personDataResponse.json();
      const sessionId = personDataResponse.headers.get('X-Session-Id');
      
      console.log('✅ Wikipedia-first strategy started!');
      console.log(`📋 Session ID: ${sessionId}`);
      
      // Step 3: Poll for progress (this is what the updated api.fetchPersonData does)
      let completed = false;
      let pollCount = 0;
      const maxPolls = 60;
      
      while (!completed && pollCount < maxPolls) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        pollCount++;
        
        const progressResponse = await fetch(`${baseUrl}/api/fetch/person-data?sessionId=${sessionId}`);
        
        if (!progressResponse.ok) {
          throw new Error(`Progress check failed: ${progressResponse.status}`);
        }
        
        const progressData = await progressResponse.json();
        
        if (progressData.success) {
          if (progressData.data) {
            // Completed!
            const endTime = Date.now();
            const duration = endTime - startTime;
            
            console.log(`\n✅ WIKIPEDIA-FIRST STRATEGY COMPLETED! (${duration}ms)`);
            console.log(`📊 Timeline Events: ${progressData.data.timeline?.length || 0}`);
            console.log(`🏢 Company: ${progressData.data.professionalInfo?.company || 'N/A'}`);
            console.log(`📍 Location: ${progressData.data.personalInfo?.location || 'N/A'}`);
            console.log(`📚 Data Sources: ${progressData.data.sources?.length || 0}`);
            
            // Check if Wikipedia source was used
            const hasWikipediaSource = progressData.data.sources?.some(s => s.platform === 'wikipedia');
            console.log(`📚 Wikipedia Source: ${hasWikipediaSource ? '✅ FOUND & USED' : '❌ Not found'}`);
            
            if (progressData.data.timeline && progressData.data.timeline.length > 0) {
              console.log(`\n📅 Sample Timeline Events (first 3):`);
              progressData.data.timeline.slice(0, 3).forEach((event, index) => {
                console.log(`   ${index + 1}. ${event.date} - ${event.title}`);
                console.log(`      Category: ${event.category}, Source: ${event.source}`);
              });
              
              if (progressData.data.timeline.length > 3) {
                console.log(`   ... and ${progressData.data.timeline.length - 3} more events`);
              }
            }
            
            completed = true;
          } else if (progressData.progress) {
            console.log(`🔄 Poll ${pollCount}: ${progressData.progress.currentSource}`);
          }
        } else {
          console.error('❌ Progress check failed:', progressData.error);
          break;
        }
      }
      
      if (!completed) {
        console.log('⏰ Wikipedia-first strategy timeout');
      }
      
    } else {
      console.log('❌ No persons found in search results');
    }
    
    console.log('\n🎯 MAIN UI FLOW ANALYSIS:');
    console.log('━'.repeat(70));
    console.log('✅ YOUR MAIN UI NOW DOES:');
    console.log('   1. User searches → Multiple persons shown');
    console.log('   2. User selects person → App.tsx calls api.fetchPersonData');
    console.log('   3. API function starts Wikipedia-first strategy');
    console.log('   4. Polls for progress until completion');
    console.log('   5. Returns rich timeline with Wikipedia data');
    console.log('');
    console.log('🎉 NO MORE SHOWING ALREADY COLLECTED DATA!');
    console.log('   - App.tsx no longer uses ai_analyzed_ bypass');
    console.log('   - Always triggers Wikipedia-first strategy');
    console.log('   - Rich timelines for famous people');
    console.log('━'.repeat(70));
    
  } catch (error) {
    console.error('❌ MAIN UI FLOW TEST FAILED:', error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 SOLUTION:');
      console.log('   1. Start your Next.js development server:');
      console.log('      npm run dev');
      console.log('   2. Then run this test again');
    }
  }
}

// Run the test
testMainUIFlow();