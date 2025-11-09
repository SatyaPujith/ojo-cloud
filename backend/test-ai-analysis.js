// Test script to verify AI analysis logic for multiple person detection
const { AIPersonAnalyzer } = require('./dist/ai-person-analyzer');

async function testAIAnalysisLogic() {
  try {
    console.log('🧪 Testing AI analysis logic for multiple person detection...');
    
    // Create mock comprehensive data that represents multiple different persons with the same first name
    const mockComprehensiveData = {
      query: 'Satya',
      totalSources: 4,
      collectedSources: [
        {
          url: 'https://linkedin.com/in/satya-nadella',
          title: 'Satya Nadella - CEO at Microsoft',
          snippet: 'Satya Nadella is the CEO of Microsoft Corporation. He joined Microsoft in 1992 and became CEO in 2014. Born in Hyderabad, India, he studied at Manipal Institute of Technology.',
          platform: 'linkedin',
          extractedText: 'Satya Nadella is the Chief Executive Officer of Microsoft Corporation. He has been with Microsoft since 1992 and became CEO in February 2014. Born in Hyderabad, India, Satya studied at Manipal Institute of Technology and later earned his MBA from Wharton School. Under his leadership, Microsoft has focused on cloud computing and AI.',
          dates: ['1992', '2014', '1967'],
          events: ['Joined Microsoft in 1992', 'Became CEO in 2014', 'Born in Hyderabad'],
          personalInfo: {
            name: 'Satya Nadella',
            company: 'Microsoft',
            location: 'Seattle',
            profession: 'CEO'
          }
        },
        {
          url: 'https://github.com/satya-pujith',
          title: 'Satya Pujith - Software Engineer',
          snippet: 'Satya Pujith is a software engineer specializing in web development. Currently working on React and Node.js projects. Based in Bangalore, India.',
          platform: 'github',
          extractedText: 'Satya Pujith is a passionate software engineer with expertise in full-stack web development. He specializes in React, Node.js, and modern JavaScript frameworks. Currently based in Bangalore, India, working on various open-source projects and contributing to the developer community.',
          dates: ['2020', '2021', '2022'],
          events: ['Started programming in 2020', 'Joined tech company in 2021', 'Open source contributions in 2022'],
          personalInfo: {
            name: 'Satya Pujith',
            company: 'Tech Startup',
            location: 'Bangalore',
            profession: 'Software Engineer'
          }
        },
        {
          url: 'https://university.edu/faculty/satya-kumar',
          title: 'Dr. Satya Kumar - Professor of Computer Science',
          snippet: 'Dr. Satya Kumar is a Professor of Computer Science at IIT Delhi. His research focuses on machine learning and artificial intelligence. He has published over 50 research papers.',
          platform: 'academic',
          extractedText: 'Dr. Satya Kumar is a distinguished Professor of Computer Science at the Indian Institute of Technology Delhi. His research interests include machine learning, artificial intelligence, and data mining. He has published over 50 peer-reviewed papers in top-tier conferences and journals. He received his PhD from Stanford University in 2005.',
          dates: ['2005', '2010', '2015'],
          events: ['PhD from Stanford in 2005', 'Joined IIT Delhi in 2010', 'Promoted to Professor in 2015'],
          personalInfo: {
            name: 'Dr. Satya Kumar',
            company: 'IIT Delhi',
            location: 'Delhi',
            profession: 'Professor'
          }
        },
        {
          url: 'https://news.com/satya-sharma-entrepreneur',
          title: 'Satya Sharma - Startup Founder',
          snippet: 'Satya Sharma founded a fintech startup in Mumbai. The company focuses on digital payments and has raised $5M in funding. Previously worked at Goldman Sachs.',
          platform: 'news',
          extractedText: 'Satya Sharma is the founder and CEO of FinPay, a fintech startup based in Mumbai that focuses on digital payment solutions for small businesses. The company recently raised $5 million in Series A funding. Prior to founding FinPay, Satya worked as an investment banker at Goldman Sachs for 5 years. He holds an MBA from ISB Hyderabad.',
          dates: ['2018', '2020', '2023'],
          events: ['Founded FinPay in 2018', 'Left Goldman Sachs in 2020', 'Raised Series A in 2023'],
          personalInfo: {
            name: 'Satya Sharma',
            company: 'FinPay',
            location: 'Mumbai',
            profession: 'Entrepreneur'
          }
        }
      ],
      rawSearchResults: []
    };
    
    console.log(`\n📊 Testing with ${mockComprehensiveData.collectedSources.length} mock sources for query: "${mockComprehensiveData.query}"`);
    
    // Analyze with AI
    console.log('🤖 Running AI analysis...');
    const aiAnalyzer = new AIPersonAnalyzer();
    const aiAnalysis = await aiAnalyzer.analyzeAllData(mockComprehensiveData);
    
    console.log(`\n🎯 RESULTS:`);
    console.log(`- Total sources analyzed: ${aiAnalysis.totalSourcesAnalyzed}`);
    console.log(`- Distinct persons found: ${aiAnalysis.distinctPersonsFound}`);
    console.log(`- AI reasoning: ${aiAnalysis.aiReasoning}`);
    
    console.log(`\n👥 PERSONS IDENTIFIED:`);
    aiAnalysis.persons.forEach((person, index) => {
      console.log(`\nPerson ${index + 1}:`);
      console.log(`  Name: ${person.name}`);
      console.log(`  Confidence: ${person.confidence}`);
      console.log(`  Sources: ${person.sources.length}`);
      console.log(`  Profession: ${person.refinedProfile.profession}`);
      console.log(`  Location: ${person.refinedProfile.location || 'Not specified'}`);
      console.log(`  Company: ${person.refinedProfile.company || 'Not specified'}`);
      console.log(`  Timeline events: ${person.comprehensiveTimeline.length}`);
      console.log(`  Source URLs: ${person.sources.map(s => s.url).join(', ')}`);
    });
    
    // Test success criteria
    console.log(`\n📋 ANALYSIS:`);
    if (aiAnalysis.distinctPersonsFound === 4) {
      console.log(`✅ PERFECT: All 4 distinct persons correctly identified!`);
    } else if (aiAnalysis.distinctPersonsFound > 1) {
      console.log(`✅ GOOD: Multiple persons detected (${aiAnalysis.distinctPersonsFound}/4)`);
      console.log(`   This shows the AI can distinguish between different people with the same first name.`);
    } else {
      console.log(`❌ ISSUE: Only ${aiAnalysis.distinctPersonsFound} person detected`);
      console.log(`   The AI should have identified 4 distinct persons:`);
      console.log(`   1. Satya Nadella (Microsoft CEO)`);
      console.log(`   2. Satya Pujith (Software Engineer)`);
      console.log(`   3. Dr. Satya Kumar (Professor)`);
      console.log(`   4. Satya Sharma (Entrepreneur)`);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testAIAnalysisLogic();