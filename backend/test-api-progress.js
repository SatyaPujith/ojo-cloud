// Test the actual API endpoint progress tracking
const fetch = require('node-fetch');

async function testAPIProgress() {
  console.log('🧪 TESTING API PROGRESS TRACKING');
  console.log('This tests the actual /api/fetch/person-data endpoint...\n');
  
  try {
    const baseUrl = 'http://localhost:3000'; // Adjust if your server runs on different port
    
    // Step 1: Start the data aggregation
    console.log('📤 Step 1: Starting data aggregation...');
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
    console.log(`📊 Initial Progress: ${startData.progress?.completed}/${startData.progress?.total}`);
    console.log(`🔄 Current Source: ${startData.progress?.currentSource}\n`);
    
    // Step 2: Poll for progress updates
    console.log('📊 Step 2: Polling for progress updates...');
    let completed = false;
    let pollCount = 0;
    const maxPolls = 30; // Maximum 30 polls (30 seconds)
    
    while (!completed && pollCount < maxPolls) {
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
      pollCount++;
      
      const progressResponse = await fetch(`${baseUrl}/api/fetch/person-data?sessionId=${sessionId}`);
      
      if (!progressResponse.ok) {
        throw new Error(`Progress request failed: ${progressResponse.status}`);
      }
      
      const progressData = await progressResponse.json();
      
      if (progressData.success) {
        if (progressData.data) {
          // Completed!
          console.log(`✅ COMPLETED! (Poll ${pollCount})`);
          console.log(`📊 Timeline Events: ${progressData.data.timeline?.length || 0}`);
          console.log(`🏢 Company: ${progressData.data.professionalInfo?.company || 'N/A'}`);
          console.log(`📚 Data Sources: ${progressData.data.sources?.length || 0}`);
          
          // Check if Wikipedia source is present
          const hasWikipediaSource = progressData.data.sources?.some(s => s.platform === 'wikipedia');
          console.log(`📚 Wikipedia Source: ${hasWikipediaSource ? '✅ Found' : '❌ Not found'}`);
          
          completed = true;
        } else if (progressData.progress) {
          // Still in progress
          console.log(`🔄 Poll ${pollCount}: ${progressData.progress.completed}/${progressData.progress.total} - ${progressData.progress.currentSource}`);
        }
      } else {
        console.error('❌ Progress request failed:', progressData.error);
        break;
      }
    }
    
    if (!completed) {
      console.log('⏰ Polling timeout reached');
    }
    
    console.log('\n🎯 API PROGRESS TRACKING ANALYSIS:');
    console.log('━'.repeat(70));
    console.log('✅ WHAT WE OBSERVED:');
    console.log(`   - Total polls: ${pollCount}`);
    console.log(`   - Completion status: ${completed ? 'Success' : 'Timeout'}`);
    console.log('   - Progress messages were tracked via API');
    console.log('');
    console.log('📱 FRONTEND IMPLEMENTATION GUIDE:');
    console.log('   1. POST to /api/fetch/person-data → Get sessionId');
    console.log('   2. Show loading spinner immediately');
    console.log('   3. Poll GET /api/fetch/person-data?sessionId=X every 1 second');
    console.log('   4. Update loading message with progress.currentSource');
    console.log('   5. When data is returned → Hide loading, show results');
    console.log('');
    console.log('🔄 LOADING STATES FOR UI:');
    console.log('   - "🔍 Searching Wikipedia..." → Show Wikipedia search');
    console.log('   - "✅ Found Wikipedia data!" → Show processing');
    console.log('   - "🤖 Analyzing with AI..." → Show AI analysis');
    console.log('   - "⚡ Generating timeline..." → Show timeline creation');
    console.log('   - "✅ Complete!" → Show final results');
    console.log('━'.repeat(70));
    
  } catch (error) {
    console.error('❌ API PROGRESS TEST FAILED:', error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 SOLUTION:');
      console.log('   1. Start your Next.js development server:');
      console.log('      npm run dev');
      console.log('   2. Then run this test again');
    }
  }
}

// Run the test
testAPIProgress();