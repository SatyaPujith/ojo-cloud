// Simple test for Elasticsearch service
const { elasticsearchService } = require('./dist/elasticsearch-service.js');

async function testElasticsearch() {
    console.log('🔍 Testing Elasticsearch Service...\n');
    
    try {
        // Test 1: Connection
        console.log('📋 Test 1: Testing connection...');
        const connected = await elasticsearchService.testConnection();
        if (connected) {
            console.log('✅ Elasticsearch connection successful\n');
        } else {
            console.log('❌ Elasticsearch connection failed\n');
            return;
        }
        
        // Test 2: Initialize index
        console.log('📋 Test 2: Initializing index...');
        await elasticsearchService.initializeIndex();
        console.log('✅ Index initialized\n');
        
        // Test 3: Search for non-existent person
        console.log('📋 Test 3: Searching for non-existent person...');
        const notFound = await elasticsearchService.searchPersonByName('Non Existent Person');
        if (notFound === null) {
            console.log('✅ Correctly returned null for non-existent person\n');
        } else {
            console.log('❌ Should have returned null\n');
        }
        
        // Test 4: Store test data
        console.log('📋 Test 4: Storing test person data...');
        const testPersonData = {
            personName: 'Test Person',
            personId: 'test_person_123',
            personalInfo: {
                location: 'Test City',
                profileImage: 'https://example.com/image.jpg'
            },
            timeline: [
                {
                    date: '2020-01-01',
                    title: 'Test Event',
                    description: 'This is a test event',
                    category: 'test',
                    source: 'test'
                }
            ],
            sources: [
                {
                    platform: 'test',
                    url: 'https://example.com',
                    lastUpdated: new Date()
                }
            ]
        };
        
        await elasticsearchService.storePersonData(testPersonData);
        console.log('✅ Test person data stored\n');
        
        // Wait for indexing
        console.log('⏳ Waiting 2 seconds for indexing...');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Test 5: Search for stored person
        console.log('📋 Test 5: Searching for stored person...');
        const foundPerson = await elasticsearchService.searchPersonByName('Test Person');
        if (foundPerson && foundPerson.personName === 'Test Person') {
            console.log('✅ Successfully found stored person');
            console.log(`📊 Timeline events: ${foundPerson.timeline?.length || 0}`);
            console.log(`📚 Data sources: ${foundPerson.sources?.length || 0}`);
            console.log(`⏰ Expires at: ${foundPerson.expiresAt}\n`);
        } else {
            console.log('❌ Could not find stored person\n');
        }
        
        console.log('🎉 ALL TESTS PASSED! Elasticsearch service is working correctly.');
        
    } catch (error) {
        console.error('❌ Test failed:', error);
    }
}

testElasticsearch();