// Test the API endpoint directly to verify it's working
const fetch = require('node-fetch');

async function testAPIEndpoint() {
  console.log('🧪 TESTING API ENDPOINT DIRECTLY');
  console.log('This tests if the /api/fetch/person-data endpoint is working...\n');
  
  try {
    // Test different possible API URLs
    const possibleUrls = [
      'http://localhost:3000/api/fetch/person-data',
      'http://localhost:5173/api/fetch/person-data',
      'http://localhost:3001/api/fetch/person-data'
    ];
    
    for (const apiUrl of possibleUrls) {
      console.log(`🔍 Testing API URL: ${apiUrl}`);
      
      try {
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            personId: 'test_satya_nadella',
            personName: 'Satya Nadella',
            sources: []
          })
        });
        
        console.log(`📊 Response Status: ${response.status}`);
        console.log(`📋 Response Headers:`, Object.fromEntries(response.headers.entries()));
        
        if (response.ok) {
          const data = await response.json();
          const sessionId = response.headers.get('X-Session-Id');
          
          console.log(`✅ API ENDPOINT WORKING!`);
          console.log(`📋 Session ID: ${sessionId}`);
          console.log(`📊 Response Data:`, data);
          
          if (sessionId) {
            console.log(`\n🎉 SUCCESS: X-Session-Id header is properly exposed!`);
            console.log(`   The Wikipedia-first strategy should now work.`);
          } else {
            console.log(`\n❌ ISSUE: X-Session-Id header not found in response`);
            console.log(`   This will cause the "No session ID received" error`);
          }
          
          return; // Success, exit the loop
        } else {
          const errorText = await response.text();
          console.log(`❌ Error Response: ${errorText}`);
        }
        
      } catch (error) {
        console.log(`❌ Connection Error: ${error.message}`);
      }
      
      console.log(''); // Empty line between attempts
    }
    
    console.log('❌ ALL API ENDPOINTS FAILED');
    console.log('\n💡 POSSIBLE SOLUTIONS:');
    console.log('1. Make sure your Next.js development server is running:');
    console.log('   npm run dev');
    console.log('');
    console.log('2. Check which port your Next.js server is running on');
    console.log('   It should show something like "Local: http://localhost:3000"');
    console.log('');
    console.log('3. Update the API_BASE_URL in frontend/src/utils/api.ts if needed');
    
  } catch (error) {
    console.error('❌ TEST FAILED:', error.message);
  }
}

// Run the test
testAPIEndpoint();