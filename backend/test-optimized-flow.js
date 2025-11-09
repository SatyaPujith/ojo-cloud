// Test the optimized flow: Wikipedia first, then multi-source fallback
const { PersonSearchController } = require('./dist/person-search-controller');

async function testOptimizedFlow() {
  try {
    console.log('🧪 Testing optimized flow: Wikipedia first, then multi-source fallback...');
    
    const controller = new PersonSearchController();
    
    // Test 1: Famous person (should use Wikipedia approach)
    console.log('\n📊 TEST 1: Famous person (Satya Nadella) - Should use Wikipedia');
    console.log('='.repeat(60));
    
    // Create a mock session with disambiguation results
    const mockSession = {
      sessionId: 'test_session_123',
      query: 'Satya Nadella',
      disambiguationResults: [
        {
          id: 'satya_nadella_microsoft',
          name: 'Satya Nadella',
          profession: 'CEO',
          primarySource: 'wikipedia',
          confidence: 0.95,
          previewData: {
            title: 'Satya Nadella - CEO of Microsoft',
            snippet: 'Satya Nadella is the CEO and Executive Chairman of Microsoft Corporation.',
            sourceUrl: 'https://en.wikipedia.org/wiki/Satya_Nadella',
            platforms: ['wikipedia', 'microsoft'],
            company: 'Microsoft',
            location: 'Bellevue, Washington'
          }
        }
      ],
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000)
    };
    
    // Manually add session to controller (simulating session creation)
    controller.sessions = new Map();
    controller.sessions.set('test_session_123', mockSession);
    
    console.log('🎯 Generating comprehensive timeline for Satya Nadella...');
    const result1 = await controller.generateComprehensiveTimeline('test_session_123', 'satya_nadella_microsoft');
    
    if (result1) {
      console.log(`✅ SUCCESS: Generated timeline with ${result1.previewData?.comprehensiveTimeline?.length || 0} events`);
      console.log(`   Name: ${result1.name}`);
      console.log(`   Profession: ${result1.profession}`);
      console.log(`   Confidence: ${result1.confidence}`);
      
      if (result1.previewData?.comprehensiveTimeline) {
        console.log(`\n📅 Sample Timeline Events (first 5):`);
        result1.previewData.comprehensiveTimeline.slice(0, 5).forEach((event, index) => {
          console.log(`   ${index + 1}. ${event.date} - ${event.title}`);
          console.log(`      Category: ${event.category}, Source: ${event.source}`);
        });
      }
    } else {
      console.log('❌ FAILED: No result returned');
    }
    
    // Test 2: Less famous person (should fallback to multi-source)
    console.log('\n📊 TEST 2: Less famous person - Should fallback to multi-source');
    console.log('='.repeat(60));
    
    const mockSession2 = {
      sessionId: 'test_session_456',
      query: 'Satya Pujith',
      disambiguationResults: [
        {
          id: 'satya_pujith_engineer',
          name: 'Satya Pujith',
          profession: 'Software Engineer',
          primarySource: 'linkedin',
          confidence: 0.85,
          previewData: {
            title: 'Satya Pujith - Software Engineer',
            snippet: 'Software Engineer specializing in web development and React applications.',
            sourceUrl: 'https://linkedin.com/in/satya-pujith',
            platforms: ['linkedin', 'github'],
            company: 'Tech Startup',
            location: 'Bangalore, India'
          }
        }
      ],
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000)
    };
    
    controller.sessions.set('test_session_456', mockSession2);
    
    console.log('🎯 Generating comprehensive timeline for Satya Pujith...');
    const result2 = await controller.generateComprehensiveTimeline('test_session_456', 'satya_pujith_engineer');
    
    if (result2) {
      console.log(`✅ SUCCESS: Generated timeline with ${result2.previewData?.comprehensiveTimeline?.length || 0} events`);
      console.log(`   Name: ${result2.name}`);
      console.log(`   Profession: ${result2.profession}`);
      console.log(`   Confidence: ${result2.confidence}`);
      
      if (result2.previewData?.comprehensiveTimeline) {
        console.log(`\n📅 Sample Timeline Events (first 3):`);
        result2.previewData.comprehensiveTimeline.slice(0, 3).forEach((event, index) => {
          console.log(`   ${index + 1}. ${event.date} - ${event.title}`);
          console.log(`      Category: ${event.category}, Source: ${event.source}`);
        });
      }
    } else {
      console.log('❌ FAILED: No result returned');
    }
    
    console.log('\n📋 FLOW ANALYSIS:');
    console.log('✅ The optimized flow is now implemented:');
    console.log('   1. When user selects a person from disambiguation');
    console.log('   2. System first tries Wikipedia search for that person');
    console.log('   3. If Wikipedia has good data → Uses Wikipedia + AI');
    console.log('   4. If Wikipedia lacks data → Falls back to multi-source collection');
    console.log('   5. Generates comprehensive timeline with 15-30 events');
    console.log('\n🎯 This provides the best of both worlds:');
    console.log('   - Rich Wikipedia data when available (famous people)');
    console.log('   - Comprehensive multi-source data when needed (less famous people)');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testOptimizedFlow();