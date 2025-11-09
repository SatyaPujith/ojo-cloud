// Test script to clear Elasticsearch data
const fetch = require('node-fetch');

async function clearElasticsearchData() {
    console.log('🧹 Clearing Elasticsearch Data\n');
    
    const baseUrl = 'http://localhost:3000';
    
    try {
        // Clear all data
        console.log('📋 Clearing all cached data...');
        const clearResponse = await fetch(`${baseUrl}/api/elasticsearch/cleanup`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                action: 'clear_all'
            })
        });
        
        if (clearResponse.ok) {
            const clearData = await clearResponse.json();
            console.log('✅ All data cleared successfully');
            console.log(`📊 Documents remaining: ${clearData.stats?.documentCount || 0}`);
            console.log(`💾 Index size: ${clearData.stats?.indexSizeFormatted || '0 Bytes'}`);
        } else {
            console.error('❌ Failed to clear data:', clearResponse.status);
        }
        
    } catch (error) {
        console.error('❌ Error:', error.message);
        
        if (error.message.includes('ECONNREFUSED')) {
            console.log('\n💡 SOLUTION:');
            console.log('   Start your development server: npm run dev');
        }
    }
}

clearElasticsearchData();