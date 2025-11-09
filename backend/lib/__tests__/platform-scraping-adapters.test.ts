import { 
  PlatformAdapterFactory,
  LinkedInAdapter,
  GitHubAdapter,
  GoogleScholarAdapter,
  GeeksforGeeksAdapter
} from '../platform-scraping-adapters';

describe('Platform Scraping Adapters', () => {
  describe('PlatformAdapterFactory', () => {
    test('should return correct adapter for each platform', () => {
      const linkedinAdapter = PlatformAdapterFactory.getAdapter('linkedin');
      const githubAdapter = PlatformAdapterFactory.getAdapter('github');
      const scholarAdapter = PlatformAdapterFactory.getAdapter('google-scholar');
      const gfgAdapter = PlatformAdapterFactory.getAdapter('geeksforgeeks');

      expect(linkedinAdapter).toBeInstanceOf(LinkedInAdapter);
      expect(githubAdapter).toBeInstanceOf(GitHubAdapter);
      expect(scholarAdapter).toBeInstanceOf(GoogleScholarAdapter);
      expect(gfgAdapter).toBeInstanceOf(GeeksforGeeksAdapter);
    });

    test('should return null for unsupported platform', () => {
      const adapter = PlatformAdapterFactory.getAdapter('unsupported');
      expect(adapter).toBeNull();
    });

    test('should return all available platforms', () => {
      const platforms = PlatformAdapterFactory.getAvailablePlatforms();
      expect(platforms).toEqual(['linkedin', 'github', 'google-scholar', 'geeksforgeeks']);
    });

    test('should check if platform is supported', () => {
      expect(PlatformAdapterFactory.isSupported('linkedin')).toBe(true);
      expect(PlatformAdapterFactory.isSupported('github')).toBe(true);
      expect(PlatformAdapterFactory.isSupported('unsupported')).toBe(false);
    });

    test('should return all adapters', () => {
      const adapters = PlatformAdapterFactory.getAllAdapters();
      expect(adapters).toHaveLength(4);
      expect(adapters[0]).toBeInstanceOf(LinkedInAdapter);
      expect(adapters[1]).toBeInstanceOf(GitHubAdapter);
      expect(adapters[2]).toBeInstanceOf(GoogleScholarAdapter);
      expect(adapters[3]).toBeInstanceOf(GeeksforGeeksAdapter);
    });
  });

  describe('LinkedInAdapter', () => {
    let adapter: LinkedInAdapter;

    beforeEach(() => {
      adapter = PlatformAdapterFactory.getAdapter('linkedin') as LinkedInAdapter;
    });

    test('should have correct platform name', () => {
      expect(adapter.platform).toBe('linkedin');
    });

    test('should be available', () => {
      expect(adapter.isAvailable()).toBe(true);
    });

    test('should return empty results for search (authentication required)', async () => {
      const results = await adapter.searchPerson('John Doe');
      expect(results).toEqual([]);
    });
  });

  describe('GitHubAdapter', () => {
    let adapter: GitHubAdapter;

    beforeEach(() => {
      adapter = PlatformAdapterFactory.getAdapter('github') as GitHubAdapter;
    });

    test('should have correct platform name', () => {
      expect(adapter.platform).toBe('github');
    });

    test('should be available', () => {
      expect(adapter.isAvailable()).toBe(true);
    });

    test('should handle search errors gracefully', async () => {
      // Mock the scrapeProfile method to throw an error
      jest.spyOn(adapter as any, 'scrapeProfile').mockRejectedValue(new Error('Network error'));
      
      const results = await adapter.searchPerson('testuser');
      expect(results).toEqual([]);
    });
  });

  describe('GoogleScholarAdapter', () => {
    let adapter: GoogleScholarAdapter;

    beforeEach(() => {
      adapter = PlatformAdapterFactory.getAdapter('google-scholar') as GoogleScholarAdapter;
    });

    test('should have correct platform name', () => {
      expect(adapter.platform).toBe('google-scholar');
    });

    test('should be available', () => {
      expect(adapter.isAvailable()).toBe(true);
    });

    test('should handle search errors gracefully', async () => {
      // Mock the scrapeProfile method to throw an error
      jest.spyOn(adapter as any, 'scrapeProfile').mockRejectedValue(new Error('Network error'));
      
      const results = await adapter.searchPerson('John Smith');
      expect(results).toEqual([]);
    });
  });

  describe('GeeksforGeeksAdapter', () => {
    let adapter: GeeksforGeeksAdapter;

    beforeEach(() => {
      adapter = PlatformAdapterFactory.getAdapter('geeksforgeeks') as GeeksforGeeksAdapter;
    });

    test('should have correct platform name', () => {
      expect(adapter.platform).toBe('geeksforgeeks');
    });

    test('should be available', () => {
      expect(adapter.isAvailable()).toBe(true);
    });

    test('should return empty results for search (not implemented)', async () => {
      const results = await adapter.searchPerson('testuser');
      expect(results).toEqual([]);
    });
  });

  describe('Base functionality', () => {
    test('should generate credibility scores correctly', () => {
      const adapter = PlatformAdapterFactory.getAdapter('linkedin') as any;
      
      const verifiedScore = adapter.generateCredibilityScore('linkedin', true);
      expect(verifiedScore.score).toBeGreaterThan(0.9);
      expect(verifiedScore.verificationStatus).toBe('verified');
      
      const unverifiedScore = adapter.generateCredibilityScore('linkedin', false);
      expect(unverifiedScore.score).toBeLessThan(verifiedScore.score);
      expect(unverifiedScore.verificationStatus).toBe('unverified');
    });

    test('should build profile URLs correctly', () => {
      const linkedinAdapter = PlatformAdapterFactory.getAdapter('linkedin') as any;
      const githubAdapter = PlatformAdapterFactory.getAdapter('github') as any;
      
      expect(linkedinAdapter.buildProfileUrl('johndoe')).toBe('https://www.linkedin.com/in/johndoe');
      expect(githubAdapter.buildProfileUrl('johndoe')).toBe('https://github.com/johndoe');
    });
  });
});