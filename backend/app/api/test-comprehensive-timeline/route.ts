import { NextRequest, NextResponse } from 'next/server';
import { AIPersonAnalyzer, AnalyzedPerson } from '@/lib/ai-person-analyzer';

export async function GET(request: NextRequest) {
  try {
    console.log('🧪 Testing comprehensive timeline generation...');
    
    // Create a mock analyzed person (like what would come from person selection)
    const mockAnalyzedPerson: AnalyzedPerson = {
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
            position: 'CEO and Executive Chairman',
            spouse: 'Anupama Nadella',
            children: 3
          }
        },
        {
          url: 'https://www.microsoft.com/en-us/about/leadership/satya-nadella',
          title: 'Satya Nadella - Microsoft Leadership',
          snippet: 'As Chairman and CEO, Satya is leading the transformation of Microsoft to empower every person and organization on the planet to achieve more.',
          platform: 'corporate',
          extractedText: `Satya Nadella is Chairman and Chief Executive Officer of Microsoft. Before being named CEO in February 2014, Nadella held leadership roles in both enterprise and consumer businesses across the company.

Joining Microsoft in 1992, Nadella has spearheaded major strategy and technical shifts across the company's portfolio of products and services, most notably the company's move to the cloud and the development of one of the largest cloud infrastructures in the world supporting billions of interactions per day across more than 200 countries and regions.

Previously, Nadella was executive vice president of Microsoft's Cloud and Enterprise group. In this role, he led the transformation of the company's business and technology culture from client-server software to cloud infrastructure and services. This transformation included the development of Microsoft Azure, which has become one of the world's leading cloud platforms.

During his tenure as CEO, Microsoft's market capitalization has grown from approximately $300 billion to over $2 trillion, making it one of the most valuable companies in the world. Under his leadership, Microsoft has made significant acquisitions including LinkedIn, GitHub, and Activision Blizzard.

Nadella holds a bachelor's degree in electrical engineering from Manipal Institute of Technology in India, a master's degree in computer science from the University of Wisconsin-Milwaukee and a master's degree in business administration from the Wharton School of the University of Pennsylvania.

He is married to Anupama and they have three children. The family resides in Bellevue, Washington.`,
          dates: ['1992', '2014', '2016', '2018', '2022'],
          events: [
            'Joined Microsoft in 1992',
            'Named CEO in February 2014',
            'Led Microsoft Azure development',
            'Oversaw LinkedIn acquisition',
            'Oversaw GitHub acquisition',
            'Led Activision Blizzard acquisition discussions'
          ]
        }
      ],
      refinedProfile: {
        name: 'Satya Narayana Nadella',
        profession: 'CEO and Executive Chairman',
        location: 'Bellevue, Washington',
        company: 'Microsoft',
        bio: 'Satya Nadella is the CEO and Executive Chairman of Microsoft, leading the company\'s transformation to cloud computing and AI. Under his leadership since 2014, Microsoft\'s market cap has grown from $300B to over $2T.',
        profileImage: 'https://example.com/satya-nadella.jpg'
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
    
    // Test comprehensive timeline generation
    const aiAnalyzer = new AIPersonAnalyzer();
    const enhancedPerson = await aiAnalyzer.generateComprehensiveTimeline(mockAnalyzedPerson);
    
    console.log(`✅ Generated timeline with ${enhancedPerson.comprehensiveTimeline.length} events`);
    
    return NextResponse.json({
      success: true,
      originalTimelineEvents: mockAnalyzedPerson.comprehensiveTimeline.length,
      enhancedTimelineEvents: enhancedPerson.comprehensiveTimeline.length,
      person: {
        name: enhancedPerson.name,
        profession: enhancedPerson.refinedProfile.profession,
        confidence: enhancedPerson.confidence
      },
      timeline: enhancedPerson.comprehensiveTimeline.map(event => ({
        date: event.date,
        title: event.title,
        description: event.description,
        category: event.category,
        source: event.source,
        confidence: event.confidence
      })),
      analysis: {
        totalSources: enhancedPerson.sources.length,
        timelineImprovement: `${enhancedPerson.comprehensiveTimeline.length - mockAnalyzedPerson.comprehensiveTimeline.length} additional events`,
        message: enhancedPerson.comprehensiveTimeline.length > mockAnalyzedPerson.comprehensiveTimeline.length 
          ? 'Timeline successfully enhanced with more detailed events!'
          : 'Timeline generation completed (no additional events found)'
      }
    });

  } catch (error) {
    console.error('❌ Comprehensive timeline test failed:', error);
    
    return NextResponse.json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        stack: error instanceof Error ? error.stack : undefined
      }
    }, { status: 500 });
  }
}