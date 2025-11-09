// Test the complete flow: Person selection → Wikipedia-first strategy → Results
const fetch = require('node-fetch');

async function testCompleteFlow() {
  console.log('🧪 TESTING COMPLETE WIKIPEDIA-FIRST FLOW');
  console.log('This tests the exact flow your UI uses...\n');
  
  try {
    const baseUrl = 'http://localhost:3000';
    
    // Simulate what happens when user confirms a person selection
    console.log('🎯 Step 1: User confirms person selection (Satya Nadella)');
    console.log('📋 This simulates clicking "CONFIRM & FETCH" in your UI\n');
    
    // Step 1: Start data aggregation (same as your frontend does)
    const startResponse = await fetch(`${baseUrl}/api/fetch/person-data`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personId: 'confirmed_satya_nadella_123',
        personName: 'Satya Nadella',
        sources: []
      })
    });
    
    if (!startResponse.ok) {
      throw new Error(`Start request failed: ${startResponse.status}`);
    }
    
    const startData = await startResponse.json();
    const sessionId = startResponse.headers.get('X-Session-Id');
    
    console.log('✅ Data aggregation started!');
    console.log(`📋 Session ID: ${sessionId}`);
    console.log(`🔄 Initial Message: ${startData.progress?.currentSource}\n`);
    
    // Step 2: Poll for progress (same as your frontend does)
    console.log('📊 Step 2: Polling for Wikipedia-first strategy progress...');
    let completed = false;
    let pollCount = 0;
    const maxPolls = 60;
    const progressMessages = [];
    
    while (!completed && pollCount < maxPolls) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      pollCount++;
      
      const progressResponse = await fetch(`${baseUrl}/api/fetch/person-data?sessionId=${sessionId}`);
      
      if (!progressResponse.ok) {
        throw new Error(`Progress request failed: ${progressResponse.status}`);
      }
      
      const progressData = await progressResponse.json();
      
      if (progressData.success) {
        if (progressData.data) {
          // Completed!
          console.log(`\n✅ WIKIPEDIA-FIRST STRATEGY COMPLETED! (Poll ${pollCount})`);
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
          // Still in progress
          const message = progressData.progress.currentSource || 'Processing...';
          progressMessages.push(message);
          console.log(`🔄 Poll ${pollCount}: ${message}`);
        }
      } else {
        console.error('❌ Progress request failed:', progressData.error);
        break;
      }
    }
    
    if (!completed) {
      console.log('⏰ Polling timeout reached');
    }
    
    console.log('\n🎯 WIKIPEDIA-FIRST STRATEGY ANALYSIS:');
    console.log('━'.repeat(70));
    console.log('✅ WHAT HAPPENED:');
    console.log(`   - Total polls: ${pollCount}`);
    console.log(`   - Completion status: ${completed ? 'SUCCESS' : 'TIMEOUT'}`);
    console.log(`   - Progress messages captured: ${progressMessages.length}`);
    
    if (progressMessages.length > 0) {
      console.log('\n📋 PROGRESS MESSAGES CAPTURED:');
      progressMessages.forEach((msg, index) => {
        console.log(`   ${index + 1}. ${msg}`);
      });
    }
    
    console.log('\n🎯 YOUR UI SHOULD NOW SHOW:');
    console.log('   1. User clicks "CONFIRM & FETCH" → Loading starts');
    console.log('   2. Progress messages update in real-time');
    console.log('   3. Wikipedia-first strategy executes');
    console.log('   4. Rich timeline results displayed');
    console.log('━'.repeat(70));
    
  } catch (error) {
    console.error('❌ COMPLETE FLOW TEST FAILED:', error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 SOLUTION:');
      console.log('   1. Start your Next.js development server:');
      console.log('      npm run dev');
      console.log('   2. Then run this test again');
    } else {
      console.log('\n🔧 POSSIBLE ISSUES:');
      console.log('   1. Check if the DataAggregationOrchestrator is working');
      console.log('   2. Verify Wikipedia search is functioning');
      console.log('   3. Ensure AI analysis is processing correctly');
    }
  }
}

// Run the test
testCompleteFlow();