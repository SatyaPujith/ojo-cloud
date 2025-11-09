/**
 * Example usage of platform scraping adapters
 * This file demonstrates how to use the platform adapters for different platforms
 */

import { PlatformAdapterFactory } from './platform-scraping-adapters';

export async function demonstratePlatformAdapters() {
  console.log('Platform Scraping Adapters Demo');
  console.log('================================');

  // Get all available platforms
  const platforms = PlatformAdapterFactory.getAvailablePlatforms();
  console.log('Available platforms:', platforms);

  // Test each adapter
  for (const platform of platforms) {
    const adapter = PlatformAdapterFactory.getAdapter(platform);
    if (adapter) {
      console.log(`\n${platform.toUpperCase()} Adapter:`);
      console.log(`- Platform: ${adapter.platform}`);
      console.log(`- Available: ${adapter.isAvailable()}`);
      
      // Test search functionality (most will return empty due to anti-scraping measures)
      try {
        const searchResults = await adapter.searchPerson('John Doe');
        console.log(`- Search results: ${searchResults.length} found`);
      } catch (error) {
        console.log(`- Search error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
  }

  // Example of fetching profile data (would require actual URLs)
  console.log('\nProfile Data Extraction Examples:');
  console.log('Note: These would require actual profile URLs to work');
  
  const githubAdapter = PlatformAdapterFactory.getAdapter('github');
  if (githubAdapter) {
    console.log('- GitHub: Can extract repositories, languages, and profile info');
  }

  const linkedinAdapter = PlatformAdapterFactory.getAdapter('linkedin');
  if (linkedinAdapter) {
    console.log('- LinkedIn: Can extract professional experience and skills');
  }

  const scholarAdapter = PlatformAdapterFactory.getAdapter('google-scholar');
  if (scholarAdapter) {
    console.log('- Google Scholar: Can extract publications and citations');
  }

  const gfgAdapter = PlatformAdapterFactory.getAdapter('geeksforgeeks');
  if (gfgAdapter) {
    console.log('- GeeksforGeeks: Can extract coding achievements and articles');
  }
}

// Example of how to use a specific adapter
export async function exampleGitHubUsage(username: string) {
  const adapter = PlatformAdapterFactory.getAdapter('github');
  if (!adapter) {
    throw new Error('GitHub adapter not available');
  }

  try {
    // Build profile URL
    const profileUrl = `https://github.com/${username}`;
    
    // Fetch person data
    const personData = await adapter.fetchPersonData(profileUrl);
    
    console.log('GitHub Profile Data:', {
      name: personData.name,
      projects: personData.projects?.length || 0,
      skills: personData.professionalInfo?.skills?.length || 0,
      platforms: personData.socialPresence?.platforms?.length || 0
    });

    return personData;
  } catch (error) {
    console.error('Error fetching GitHub profile:', error);
    throw error;
  }
}

// Example of how to use multiple adapters for the same person
export async function aggregatePersonData(identifiers: {
  github?: string;
  linkedin?: string;
  scholar?: string;
  geeksforgeeks?: string;
}) {
  const results: any[] = [];

  // GitHub
  if (identifiers.github) {
    const adapter = PlatformAdapterFactory.getAdapter('github');
    if (adapter) {
      try {
        const data = await adapter.fetchPersonData(`https://github.com/${identifiers.github}`);
        results.push({ platform: 'github', data });
      } catch (error) {
        console.error('GitHub fetch failed:', error);
      }
    }
  }

  // LinkedIn
  if (identifiers.linkedin) {
    const adapter = PlatformAdapterFactory.getAdapter('linkedin');
    if (adapter) {
      try {
        const data = await adapter.fetchPersonData(`https://www.linkedin.com/in/${identifiers.linkedin}`);
        results.push({ platform: 'linkedin', data });
      } catch (error) {
        console.error('LinkedIn fetch failed:', error);
      }
    }
  }

  // Google Scholar
  if (identifiers.scholar) {
    const adapter = PlatformAdapterFactory.getAdapter('google-scholar');
    if (adapter) {
      try {
        const data = await adapter.fetchPersonData(`https://scholar.google.com/citations?user=${identifiers.scholar}`);
        results.push({ platform: 'google-scholar', data });
      } catch (error) {
        console.error('Google Scholar fetch failed:', error);
      }
    }
  }

  // GeeksforGeeks
  if (identifiers.geeksforgeeks) {
    const adapter = PlatformAdapterFactory.getAdapter('geeksforgeeks');
    if (adapter) {
      try {
        const data = await adapter.fetchPersonData(`https://auth.geeksforgeeks.org/user/${identifiers.geeksforgeeks}`);
        results.push({ platform: 'geeksforgeeks', data });
      } catch (error) {
        console.error('GeeksforGeeks fetch failed:', error);
      }
    }
  }

  return results;
}