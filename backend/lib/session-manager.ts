/**
 * Session Management System
 * 
 * Handles session-based state management for search disambiguation,
 * progress tracking, and temporary data storage.
 */

import { randomUUID } from 'crypto';
import { CacheManager } from './cache-manager';
import { CacheNamespace, CacheTTL } from './cache-keys';
import type { PersonSearchResult, AggregatedPersonData } from './person-search-types';

export interface SearchSession {
  sessionId: string;
  query: string;
  disambiguationResults?: PersonSearchResult[];
  selectedPersonId?: string;
  selectedPerson?: PersonSearchResult;
  searchTimestamp: number;
  lastActivity: number;
  expiresAt: number;
  status: SessionStatus;
  metadata?: Record<string, any>;
}

export interface DataFetchSession {
  sessionId: string;
  personId: string;
  personName: string;
  sources: string[];
  progress: FetchProgress;
  results: Partial<AggregatedPersonData>;
  startedAt: number;
  lastUpdate: number;
  expiresAt: number;
  status: FetchStatus;
  errors: FetchError[];
}

export interface FetchProgress {
  totalSources: number;
  completedSources: number;
  currentSource?: string;
  percentage: number;
  estimatedTimeRemaining?: number;
}

export interface FetchError {
  source: string;
  error: string;
  timestamp: number;
  retryable: boolean;
}

export enum SessionStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export enum FetchStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export interface SessionManagerConfig {
  defaultSessionTTL?: number;
  defaultFetchTTL?: number;
  cleanupInterval?: number;
  maxSessions?: number;
}

export class SessionManager {
  private cacheManager: CacheManager;
  private config: Required<SessionManagerConfig>;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(cacheManager: CacheManager, config: SessionManagerConfig = {}) {
    this.cacheManager = cacheManager;
    this.config = {
      defaultSessionTTL: config.defaultSessionTTL ?? CacheTTL.SESSION_DATA,
      defaultFetchTTL: config.defaultFetchTTL ?? CacheTTL.SESSION_DATA * 2, // 4 hours for fetch sessions
      cleanupInterval: config.cleanupInterval ?? 600000, // 10 minutes
      maxSessions: config.maxSessions ?? 100
    };

    this.startCleanupTimer();
  }

  // Search Session Management
  async createSearchSession(query: string, metadata?: Record<string, any>): Promise<SearchSession> {
    const sessionId = randomUUID();
    const now = Date.now();

    const session: SearchSession = {
      sessionId,
      query: query.trim().toLowerCase(),
      searchTimestamp: now,
      lastActivity: now,
      expiresAt: now + this.config.defaultSessionTTL,
      status: SessionStatus.ACTIVE,
      metadata
    };

    await this.cacheManager.set(
      CacheNamespace.SESSION_DATA,
      `search:${sessionId}`,
      session,
      this.config.defaultSessionTTL
    );

    return session;
  }

  async getSearchSession(sessionId: string): Promise<SearchSession | null> {
    const session = await this.cacheManager.get<SearchSession>(
      CacheNamespace.SESSION_DATA,
      `search:${sessionId}`
    );

    if (session && this.isSessionExpired(session)) {
      await this.expireSearchSession(sessionId);
      return null;
    }

    return session;
  }

  async updateSearchSession(sessionId: string, updates: Partial<SearchSession>): Promise<SearchSession | null> {
    const session = await this.getSearchSession(sessionId);
    if (!session) return null;

    const updatedSession: SearchSession = {
      ...session,
      ...updates,
      lastActivity: Date.now()
    };

    await this.cacheManager.set(
      CacheNamespace.SESSION_DATA,
      `search:${sessionId}`,
      updatedSession,
      this.config.defaultSessionTTL
    );

    return updatedSession;
  }

  async setDisambiguationResults(sessionId: string, results: PersonSearchResult[]): Promise<boolean> {
    const session = await this.getSearchSession(sessionId);
    if (!session) return false;

    return (await this.updateSearchSession(sessionId, {
      disambiguationResults: results,
      status: SessionStatus.ACTIVE
    })) !== null;
  }

  async selectPerson(sessionId: string, personId: string): Promise<boolean> {
    const session = await this.getSearchSession(sessionId);
    if (!session || !session.disambiguationResults) return false;

    const selectedPerson = session.disambiguationResults.find(p => p.id === personId);
    if (!selectedPerson) return false;

    return (await this.updateSearchSession(sessionId, {
      selectedPersonId: personId,
      selectedPerson,
      status: SessionStatus.COMPLETED
    })) !== null;
  }

  async expireSearchSession(sessionId: string): Promise<boolean> {
    const session = await this.getSearchSession(sessionId);
    if (!session) return false;

    await this.updateSearchSession(sessionId, { status: SessionStatus.EXPIRED });
    return true;
  }

  // Data Fetch Session Management
  async createDataFetchSession(
    personId: string,
    personName: string,
    sources: string[]
  ): Promise<DataFetchSession> {
    const sessionId = randomUUID();
    const now = Date.now();

    const session: DataFetchSession = {
      sessionId,
      personId,
      personName,
      sources,
      progress: {
        totalSources: sources.length,
        completedSources: 0,
        percentage: 0
      },
      results: {},
      startedAt: now,
      lastUpdate: now,
      expiresAt: now + this.config.defaultFetchTTL,
      status: FetchStatus.PENDING,
      errors: []
    };

    await this.cacheManager.set(
      CacheNamespace.SESSION_DATA,
      `fetch:${sessionId}`,
      session,
      this.config.defaultFetchTTL
    );

    return session;
  }

  async getDataFetchSession(sessionId: string): Promise<DataFetchSession | null> {
    const session = await this.cacheManager.get<DataFetchSession>(
      CacheNamespace.SESSION_DATA,
      `fetch:${sessionId}`
    );

    if (session && this.isFetchSessionExpired(session)) {
      await this.expireDataFetchSession(sessionId);
      return null;
    }

    return session;
  }

  async updateDataFetchSession(sessionId: string, updates: Partial<DataFetchSession>): Promise<DataFetchSession | null> {
    const session = await this.getDataFetchSession(sessionId);
    if (!session) return null;

    const updatedSession: DataFetchSession = {
      ...session,
      ...updates,
      lastUpdate: Date.now()
    };

    // Update progress percentage
    if (updates.progress) {
      updatedSession.progress.percentage = Math.round(
        (updatedSession.progress.completedSources / updatedSession.progress.totalSources) * 100
      );
    }

    await this.cacheManager.set(
      CacheNamespace.SESSION_DATA,
      `fetch:${sessionId}`,
      updatedSession,
      this.config.defaultFetchTTL
    );

    return updatedSession;
  }

  async updateFetchProgress(
    sessionId: string,
    completedSources: number,
    currentSource?: string,
    estimatedTimeRemaining?: number
  ): Promise<boolean> {
    const session = await this.getDataFetchSession(sessionId);
    if (!session) return false;

    const progress: FetchProgress = {
      ...session.progress,
      completedSources,
      currentSource,
      estimatedTimeRemaining,
      percentage: Math.round((completedSources / session.progress.totalSources) * 100)
    };

    return (await this.updateDataFetchSession(sessionId, {
      progress,
      status: completedSources >= session.progress.totalSources ? FetchStatus.COMPLETED : FetchStatus.IN_PROGRESS
    })) !== null;
  }

  async addFetchError(sessionId: string, error: FetchError): Promise<boolean> {
    const session = await this.getDataFetchSession(sessionId);
    if (!session) return false;

    const errors = [...session.errors, error];
    return (await this.updateDataFetchSession(sessionId, { errors })) !== null;
  }

  async updateFetchResults(sessionId: string, sourceData: Partial<AggregatedPersonData>): Promise<boolean> {
    const session = await this.getDataFetchSession(sessionId);
    if (!session) return false;

    const results = this.mergePersonData(session.results, sourceData);
    return (await this.updateDataFetchSession(sessionId, { results })) !== null;
  }

  async completeFetchSession(sessionId: string, finalResults: AggregatedPersonData): Promise<boolean> {
    return (await this.updateDataFetchSession(sessionId, {
      results: finalResults,
      status: FetchStatus.COMPLETED,
      progress: {
        ...((await this.getDataFetchSession(sessionId))?.progress || {} as FetchProgress),
        percentage: 100,
        currentSource: undefined
      }
    })) !== null;
  }

  async cancelFetchSession(sessionId: string): Promise<boolean> {
    return (await this.updateDataFetchSession(sessionId, {
      status: FetchStatus.CANCELLED
    })) !== null;
  }

  async expireDataFetchSession(sessionId: string): Promise<boolean> {
    const session = await this.getDataFetchSession(sessionId);
    if (!session) return false;

    await this.cacheManager.delete(CacheNamespace.SESSION_DATA, `fetch:${sessionId}`);
    return true;
  }

  // Session Cleanup and Maintenance
  async cleanupExpiredSessions(): Promise<{ searchSessions: number; fetchSessions: number }> {
    const allKeys = await this.cacheManager.getKeysByNamespace(CacheNamespace.SESSION_DATA);
    let searchSessions = 0;
    let fetchSessions = 0;

    for (const key of allKeys) {
      if (key.includes('search:')) {
        const sessionId = key.split(':').pop();
        if (sessionId) {
          const session = await this.getSearchSession(sessionId);
          if (!session || this.isSessionExpired(session)) {
            await this.cacheManager.delete(CacheNamespace.SESSION_DATA, `search:${sessionId}`);
            searchSessions++;
          }
        }
      } else if (key.includes('fetch:')) {
        const sessionId = key.split(':').pop();
        if (sessionId) {
          const session = await this.getDataFetchSession(sessionId);
          if (!session || this.isFetchSessionExpired(session)) {
            await this.cacheManager.delete(CacheNamespace.SESSION_DATA, `fetch:${sessionId}`);
            fetchSessions++;
          }
        }
      }
    }

    return { searchSessions, fetchSessions };
  }

  async getActiveSessions(): Promise<{ searchSessions: SearchSession[]; fetchSessions: DataFetchSession[] }> {
    const allKeys = await this.cacheManager.getKeysByNamespace(CacheNamespace.SESSION_DATA);
    const searchSessions: SearchSession[] = [];
    const fetchSessions: DataFetchSession[] = [];

    for (const key of allKeys) {
      if (key.includes('search:')) {
        const sessionId = key.split(':').pop();
        if (sessionId) {
          const session = await this.getSearchSession(sessionId);
          if (session && !this.isSessionExpired(session)) {
            searchSessions.push(session);
          }
        }
      } else if (key.includes('fetch:')) {
        const sessionId = key.split(':').pop();
        if (sessionId) {
          const session = await this.getDataFetchSession(sessionId);
          if (session && !this.isFetchSessionExpired(session)) {
            fetchSessions.push(session);
          }
        }
      }
    }

    return { searchSessions, fetchSessions };
  }

  // Session Validation
  private isSessionExpired(session: SearchSession): boolean {
    return Date.now() > session.expiresAt || session.status === SessionStatus.EXPIRED;
  }

  private isFetchSessionExpired(session: DataFetchSession): boolean {
    return Date.now() > session.expiresAt;
  }

  // Data Merging Utilities
  private mergePersonData(existing: Partial<AggregatedPersonData>, newData: Partial<AggregatedPersonData>): Partial<AggregatedPersonData> {
    // Deduplicate platforms by URL
    const existingPlatforms = existing.socialPresence?.platforms || [];
    const newPlatforms = newData.socialPresence?.platforms || [];
    const allPlatforms = [...existingPlatforms, ...newPlatforms];
    const uniquePlatforms = allPlatforms.filter((platform, index, array) => 
      array.findIndex(p => p.url === platform.url) === index
    );

    // Merge socialPresence with deduplicated platforms
    const mergedSocialPresence = {
      ...existing.socialPresence,
      ...newData.socialPresence,
      platforms: uniquePlatforms
    };

    // Deduplicate achievements by title and date
    const existingAchievements = existing.achievements || [];
    const newAchievements = newData.achievements || [];
    const allAchievements = [...existingAchievements, ...newAchievements];
    const uniqueAchievements = allAchievements.filter((achievement, index, array) => 
      array.findIndex(a => a.title === achievement.title && a.date === achievement.date) === index
    );

    // Deduplicate sources by platform and URL
    const existingSources = existing.sources || [];
    const newSources = newData.sources || [];
    const allSources = [...existingSources, ...newSources];
    const uniqueSources = allSources.filter((source, index, array) => 
      array.findIndex(s => s.platform === source.platform && s.url === source.url) === index
    );

    return {
      ...existing,
      ...newData,
      personalInfo: { ...existing.personalInfo, ...newData.personalInfo },
      professionalInfo: { ...existing.professionalInfo, ...newData.professionalInfo },
      socialPresence: mergedSocialPresence,
      achievements: uniqueAchievements,
      sources: uniqueSources
    };
  }

  // Cleanup Timer Management
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(async () => {
      await this.cleanupExpiredSessions();
    }, this.config.cleanupInterval);
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  // Statistics
  async getSessionStats(): Promise<{
    totalSessions: number;
    activeSessions: number;
    expiredSessions: number;
    searchSessions: number;
    fetchSessions: number;
  }> {
    const { searchSessions, fetchSessions } = await this.getActiveSessions();
    const allKeys = await this.cacheManager.getKeysByNamespace(CacheNamespace.SESSION_DATA);

    return {
      totalSessions: allKeys.length,
      activeSessions: searchSessions.length + fetchSessions.length,
      expiredSessions: allKeys.length - (searchSessions.length + fetchSessions.length),
      searchSessions: searchSessions.length,
      fetchSessions: fetchSessions.length
    };
  }
}

// Global session manager instance
export const sessionManager = new SessionManager(
  new CacheManager({
    maxSize: 500,
    enableStats: true
  }),
  {
    defaultSessionTTL: CacheTTL.SESSION_DATA,
    defaultFetchTTL: CacheTTL.SESSION_DATA * 2,
    cleanupInterval: 600000, // 10 minutes
    maxSessions: 100
  }
);