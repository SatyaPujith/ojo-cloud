import { Client } from '@elastic/elasticsearch';

export interface ElasticsearchPersonData {
    personName: string;
    personId: string;
    personalInfo?: {
        location?: string;
        profileImage?: string;
        dateOfBirth?: string;
        education?: any[];
        languages?: string[];
    };
    professionalInfo?: {
        company?: string;
        currentRole?: string;
        industry?: string;
        experience?: any[];
        skills?: string[];
        certifications?: any[];
        projects?: any[];
    };
    timeline?: Array<{
        date: string;
        title: string;
        description: string;
        category: string;
        source: string;
    }>;
    sources?: Array<{
        platform: string;
        url: string;
        credibility?: any;
        lastUpdated?: Date;
        dataPoints?: string[];
    }>;
    achievements?: any[];
    createdAt: Date;
    expiresAt: Date; // 15 days from creation
}

export class ElasticsearchService {
    private client: Client | null = null;
    private index = 'ojo-search';

    constructor() {
        const elasticsearchNode = process.env.ELASTICSEARCH_NODE;
        const elasticsearchApiKey = process.env.ELASTICSEARCH_API_KEY;

        // Only initialize client if env vars are present and not dummy values
        if (elasticsearchNode && elasticsearchApiKey && 
            elasticsearchNode !== 'http://dummy:9200' && 
            elasticsearchApiKey !== 'dummy') {
            this.client = new Client({
                node: elasticsearchNode,
                auth: {
                    apiKey: elasticsearchApiKey
                }
            });
        }
    }

    private ensureClient(): Client {
        if (!this.client) {
            throw new Error('ELASTICSEARCH_NODE and ELASTICSEARCH_API_KEY environment variables are required');
        }
        return this.client;
    }

    /**
     * Initialize the Elasticsearch index with proper mapping
     */
    async initializeIndex(): Promise<void> {
        try {
            console.log('🔍 Initializing Elasticsearch index...');

            // Check if index exists
            const indexExists = await this.ensureClient().indices.exists({ index: this.index });

            if (!indexExists) {
                console.log('📝 Creating Elasticsearch index with mapping...');

                // Create index with mapping
                await this.ensureClient().indices.create({
                    index: this.index,
                    mappings: {
                        properties: {
                            personName: { type: 'text', analyzer: 'standard' },
                            personId: { type: 'keyword' },
                            personalInfo: {
                                properties: {
                                    location: { type: 'text' },
                                    profileImage: { type: 'keyword' },
                                    dateOfBirth: { type: 'date' },
                                    education: { type: 'object' },
                                    languages: { type: 'keyword' }
                                }
                            },
                            professionalInfo: {
                                properties: {
                                    company: { type: 'text' },
                                    currentRole: { type: 'text' },
                                    industry: { type: 'text' },
                                    experience: { type: 'object' },
                                    skills: { type: 'keyword' },
                                    certifications: { type: 'object' },
                                    projects: { type: 'object' }
                                }
                            },
                            timeline: {
                                type: 'nested',
                                properties: {
                                    date: { type: 'date' },
                                    title: { type: 'text' },
                                    description: { type: 'text' },
                                    category: { type: 'keyword' },
                                    source: { type: 'keyword' }
                                }
                            },
                            sources: {
                                type: 'nested',
                                properties: {
                                    platform: { type: 'keyword' },
                                    url: { type: 'keyword' },
                                    lastUpdated: { type: 'date' }
                                }
                            },
                            achievements: { type: 'object' },
                            createdAt: { type: 'date' },
                            expiresAt: { type: 'date' }
                        }
                    }
                } as any);

                console.log('✅ Elasticsearch index created successfully');
            } else {
                console.log('✅ Elasticsearch index already exists');
            }
        } catch (error) {
            console.error('❌ Failed to initialize Elasticsearch index:', error);
            throw error;
        }
    }

    /**
     * Search for a person by exact name match
     */
    async searchPersonByName(personName: string): Promise<ElasticsearchPersonData | null> {
        try {
            console.log(`🔍 Searching Elasticsearch for: ${personName}`);

            const response = await this.ensureClient().search({
                index: this.index,
                query: {
                    bool: {
                        must: [
                            {
                                match_phrase: {
                                    personName: personName
                                }
                            },
                            {
                                range: {
                                    expiresAt: {
                                        gte: new Date() // Only return non-expired records
                                    }
                                }
                            }
                        ]
                    }
                },
                size: 1
            } as any);

            if (response.hits.hits.length > 0) {
                const hit = response.hits.hits[0];
                const personData = hit._source as ElasticsearchPersonData;

                console.log(`✅ Found person in Elasticsearch: ${personName}`);
                console.log(`📊 Timeline events: ${personData.timeline?.length || 0}`);
                console.log(`📚 Data sources: ${personData.sources?.length || 0}`);
                console.log(`⏰ Expires at: ${personData.expiresAt}`);

                return personData;
            } else {
                console.log(`❌ Person not found in Elasticsearch: ${personName}`);
                return null;
            }
        } catch (error) {
            console.error('❌ Elasticsearch search failed:', error);
            return null; // Return null on error to fall back to normal flow
        }
    }

    /**
     * Store person data in Elasticsearch with 15-day expiration
     */
    async storePersonData(personData: Omit<ElasticsearchPersonData, 'createdAt' | 'expiresAt'>): Promise<void> {
        try {
            console.log(`💾 Storing person data in Elasticsearch: ${personData.personName}`);

            const now = new Date();
            const expiresAt = new Date(now.getTime() + (15 * 24 * 60 * 60 * 1000)); // 15 days from now

            // Transform timeline dates to proper format for Elasticsearch
            const transformedTimeline = personData.timeline?.map(event => ({
                ...event,
                date: this.formatDateForElasticsearch(event.date)
            })) || [];

            const documentToStore: ElasticsearchPersonData = {
                ...personData,
                timeline: transformedTimeline,
                createdAt: now,
                expiresAt: expiresAt
            };

            await this.ensureClient().index({
                index: this.index,
                id: `person_${personData.personId}`,
                document: documentToStore
            } as any);

            console.log(`✅ Person data stored in Elasticsearch: ${personData.personName}`);
            console.log(`⏰ Will expire on: ${expiresAt.toISOString()}`);

        } catch (error) {
            console.error('❌ Failed to store person data in Elasticsearch:', error);
            // Don't throw error - this is not critical for the main flow
        }
    }

    /**
     * Clean up expired records (run periodically)
     */
    async cleanupExpiredRecords(): Promise<void> {
        try {
            console.log('🧹 Cleaning up expired Elasticsearch records...');

            const response = await this.ensureClient().deleteByQuery({
                index: this.index,
                query: {
                    range: {
                        expiresAt: {
                            lt: new Date() // Delete records that have expired
                        }
                    }
                }
            } as any);

            console.log(`✅ Cleaned up ${response.deleted} expired records from Elasticsearch`);

        } catch (error) {
            console.error('❌ Failed to cleanup expired Elasticsearch records:', error);
        }
    }

    /**
     * Test Elasticsearch connection
     */
    async testConnection(): Promise<boolean> {
        try {
            console.log('🔍 Testing Elasticsearch connection...');

            await this.ensureClient().ping();
            console.log('✅ Elasticsearch connection successful');
            return true;

        } catch (error) {
            console.error('❌ Elasticsearch connection failed:', error);
            return false;
        }
    }

    /**
     * Get index statistics
     */
    async getIndexStats(): Promise<any> {
        try {
            const response = await this.ensureClient().indices.stats({ index: this.index });
            return response;
        } catch (error) {
            console.error('❌ Failed to get Elasticsearch index stats:', error);
            return null;
        }
    }

    /**
     * Reset the Elasticsearch index (delete and recreate with correct mapping)
     */
    async resetIndex(): Promise<void> {
        try {
            console.log('🔄 Resetting Elasticsearch index...');

            // Check if index exists
            const indexExists = await this.ensureClient().indices.exists({ index: this.index });

            if (indexExists) {
                console.log('🗑️ Deleting existing index...');
                await this.ensureClient().indices.delete({ index: this.index });
                console.log('✅ Existing index deleted');
            }

            // Recreate the index
            await this.initializeIndex();
            console.log('✅ Index reset completed');

        } catch (error) {
            console.error('❌ Failed to reset Elasticsearch index:', error);
            throw error;
        }
    }

    /**
     * Delete all data from Elasticsearch index
     */
    async clearAllData(): Promise<void> {
        try {
            console.log('🧹 Clearing all data from Elasticsearch index...');

            const response = await this.ensureClient().deleteByQuery({
                index: this.index,
                query: {
                    match_all: {}
                }
            } as any);

            console.log(`✅ Cleared ${response.deleted || 0} documents from Elasticsearch`);

        } catch (error) {
            console.error('❌ Failed to clear Elasticsearch data:', error);
            throw error;
        }
    }

    /**
     * Delete specific person data from Elasticsearch
     */
    async deletePersonData(personName: string): Promise<void> {
        try {
            console.log(`🗑️ Deleting data for: ${personName}`);

            const response = await this.ensureClient().deleteByQuery({
                index: this.index,
                query: {
                    match_phrase: {
                        personName: personName
                    }
                }
            } as any);

            console.log(`✅ Deleted ${response.deleted || 0} documents for ${personName}`);

        } catch (error) {
            console.error(`❌ Failed to delete data for ${personName}:`, error);
            throw error;
        }
    }

    /**
     * Format date string for Elasticsearch date field
     */
    private formatDateForElasticsearch(dateString: string): string {
        try {
            // Handle various date formats that might come from timeline
            if (!dateString || dateString === 'Unknown' || dateString === 'null') {
                return new Date().toISOString(); // Use current date as fallback
            }

            // If it's already a valid ISO string, return as is
            if (dateString.includes('T') && dateString.includes('Z')) {
                return dateString;
            }

            // Handle year-only dates (e.g., "2014")
            if (/^\d{4}$/.test(dateString)) {
                return `${dateString}-01-01T00:00:00.000Z`;
            }

            // Handle YYYY-MM-DD format
            if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
                return `${dateString}T00:00:00.000Z`;
            }

            // Handle MM/DD/YYYY format
            if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateString)) {
                const [month, day, year] = dateString.split('/');
                return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T00:00:00.000Z`;
            }

            // Try to parse as Date and convert to ISO
            const parsedDate = new Date(dateString);
            if (!isNaN(parsedDate.getTime())) {
                return parsedDate.toISOString();
            }

            // If all else fails, use current date
            console.warn(`⚠️ Could not parse date: ${dateString}, using current date`);
            return new Date().toISOString();

        } catch (error) {
            console.warn(`⚠️ Error formatting date ${dateString}:`, error);
            return new Date().toISOString();
        }
    }
}

// Export singleton instance
export const elasticsearchService = new ElasticsearchService();
