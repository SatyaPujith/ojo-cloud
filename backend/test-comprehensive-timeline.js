// Test comprehensive timeline generation
const { AIPersonAnalyzer } = require('./dist/ai-person-analyzer');

async function testComprehensiveTimeline() {
  try {
    console.log('🧪 Testing comprehensive timeline generation...');
    
    // Create a mock analyzed person (like what would come from person selection)
    const mockAnalyzedPerson = {
      id: 'test_satya_nadella',
      name: 'Satya Nadella',
      confidence: 0.9,
      sources: [
        {
          url: 'https://en.wikipedia.org/wiki/Satya_Nadella',
          title: 'Satya Nadella - Wikipedia',
          snippet: 'Satya Narayana Nadella is an Indian-American business executive. He is the executive chairman and CEO of Microsoft, succeeding Steve Ballmer in 2014 as CEO and John W. Thompson in 2021 as chairman.',
          platform: 'wikipedia',
          extractedText: `Satya Narayana Nadella (Telugu: సత్య నారాయణ నాదెళ్ల, born 19 August 1967) is an Indian-American business executive. He is the executive chairman and CEO of Microsoft, succeeding Steve Ballmer in 2014 as CEO and John W. Thompson in 2021 as chairman. Before becoming CEO, he was the executive vice president of Microsoft's cloud and enterprise group, responsible for building and running the company's computing platforms.

Born in Hyderabad, India, Nadella studied at Manipal Institute of Technology and the University of Wisconsin–Milwaukee, and later earned an MBA from the Wharton School of the University of Pennsylvania. He joined Microsoft in 1992 and quickly rose through the ranks, holding leadership positions in both the server and tools business and the online services division.

Under Nadella's leadership, Microsoft has undergone a cultural transformation, shifting from a "know-it-all" to a "learn-it-all" culture. He has led the company's move to cloud computing and has overseen the development of Microsoft Azure, which has become one of the leading cloud platforms. He has also been instrumental in Microsoft's acquisitions, including LinkedIn for $26.2 billion in 2016 and GitHub for $7.5 billion in 2018.

Nadella is known for his collaborative leadership style and his focus on empathy and inclusion. He has been recognized as one of the most influential people in technology and has received numerous awards for his leadership. In 2018, he was named CEO of the Year by CNN Business, and in 2019, he was included in Time magazine's list of the 100 most influential people in the world.

Personal life: Nadella is married to Anupama, whom he met at Manipal Institute of Technology. They have three children. His eldest son, Zain, was born with cerebral palsy, which has influenced Nadella's perspective on accessibility and inclusion in technology.`,
          dates: ['1967', '1992', '2014', '2016', '2018', '2021'],
          events: [
            'Born in Hyderabad, India in 1967',
            'Studied at Manipal Institute of Technology',
            'Earned MBA from Wharton School',
            'Joined Microsoft in 1992',
            'Became CEO of Microsoft in 2014',
            'Led LinkedIn acquisition for $26.2 billion in 2016',
            'Led GitHub acquisition for $7.5 billion in 2018',
            'Became executive chairman in 2021'
          ],
          personalInfo: {
            name: 'Satya Narayana Nadella',
            dateOfBirth: '1967-08-19',
            placeOfBirth: 'Hyderabad, India',
            education: ['Manipal Institute of Technology', 'University of Wisconsin–Milwaukee', 'Wharton School'],
            company: 'Microsoft',
            position: 'CEO and Executive Chairman'
          }
        }
      ],
      refinedProfile: {
        name: 'Satya Narayana Nadella',
        profession: 'CEO and Executive Chairman',
        location: 'Bellevue, Washington',
        company: 'Microsoft',
        bio: 'Satya Nadella is the CEO and Executive Chairman of Microsoft, leading the company\'s transformation to cloud computing and AI.'
      },
      comprehensiveTimeline: [
        {
          date: '1967-08-19',
          title: 'Born in Hyderabad',
          description: 'Satya Narayana Nadella was born in Hyderabad, India',
          detailedDescription: 'Born in Hyderabad, India to a Telugu family',
          category: 'birth',
          source: 'wikipedia',
          confidence: 1.0
        },
        {
          date: '1992',
          title: 'Joined Microsoft',
          description: 'Started career at Microsoft',
          detailedDescription: 'Joined Microsoft and began his journey in technology',
          category: 'career',
          source: 'microsoft',
          confidence: 0.9
        }
      ]
    };

    console.log(`📊 Testing with mock person: ${mockAnalyzedPerson.name}`);
    console.log(`📅 Original timeline events: ${mockAnalyzedPerson.comprehensiveTimeline.length}`);
    
    // Test comprehensive timeline generation
    const aiAnalyzer = new AIPersonAnalyzer();
    const enhancedPerson = await aiAnalyzer.generateComprehensiveTimeline(mockAnalyzedPerson);
    
    console.log(`\n🎯 RESULTS:`);
    console.log(`- Original timeline events: ${mockAnalyzedPerson.comprehensiveTimeline.length}`);
    console.log(`- Enhanced timeline events: ${enhancedPerson.comprehensiveTimeline.length}`);
    console.log(`- Improvement: +${enhancedPerson.comprehensiveTimeline.length - mockAnalyzedPerson.comprehensiveTimeline.length} events`);
    console.log(`- Person confidence: ${enhancedPerson.confidence}`);
    
    console.log(`\n📅 ENHANCED TIMELINE:`);
    enhancedPerson.comprehensiveTimeline.forEach((event, index) => {
      console.log(`\n${index + 1}. ${event.date} - ${event.title}`);
      console.log(`   Category: ${event.category}`);
      console.log(`   Description: ${event.description}`);
      console.log(`   Source: ${event.source} (Confidence: ${event.confidence})`);
      if (event.detailedDescription && event.detailedDescription !== event.description) {
        console.log(`   Details: ${event.detailedDescription}`);
      }
    });
    
    // Test success criteria
    console.log(`\n📋 ANALYSIS:`);
    if (enhancedPerson.comprehensiveTimeline.length > mockAnalyzedPerson.comprehensiveTimeline.length) {
      console.log(`✅ SUCCESS: Timeline enhanced with ${enhancedPerson.comprehensiveTimeline.length - mockAnalyzedPerson.comprehensiveTimeline.length} additional events!`);
      console.log(`   This shows the AI can extract comprehensive timeline data from sources.`);
    } else if (enhancedPerson.comprehensiveTimeline.length === mockAnalyzedPerson.comprehensiveTimeline.length) {
      console.log(`⚠️  SAME: Timeline has same number of events (${enhancedPerson.comprehensiveTimeline.length})`);
      console.log(`   The AI may have enhanced existing events or no additional data was found.`);
    } else {
      console.log(`❌ ISSUE: Timeline has fewer events than original`);
      console.log(`   This suggests an issue with the timeline generation process.`);
    }
    
    // Check for detailed descriptions
    const detailedEvents = enhancedPerson.comprehensiveTimeline.filter(event => 
      event.detailedDescription && event.detailedDescription.length > event.description.length + 10
    );
    
    console.log(`\n📝 DETAIL ANALYSIS:`);
    console.log(`- Events with detailed descriptions: ${detailedEvents.length}/${enhancedPerson.comprehensiveTimeline.length}`);
    console.log(`- Average description length: ${Math.round(enhancedPerson.comprehensiveTimeline.reduce((sum, event) => sum + (event.description?.length || 0), 0) / enhancedPerson.comprehensiveTimeline.length)} characters`);
    
    if (detailedEvents.length > 0) {
      console.log(`✅ Good: ${detailedEvents.length} events have enhanced detailed descriptions`);
    } else {
      console.log(`⚠️  Note: No events have significantly enhanced detailed descriptions`);
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testComprehensiveTimeline();