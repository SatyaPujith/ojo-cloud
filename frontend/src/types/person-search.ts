// Types for person search and disambiguation
export interface PersonSearchResult {
  id: string;
  name: string;
  profession: string;
  primarySource: string;
  confidence: number;
  previewData: PersonPreview;
}

export interface PersonPreview {
  profileImage?: string;
  location?: string;
  company?: string;
  title?: string;
  platforms: string[];
  sourceUrl?: string;
  snippet?: string;
  allSourceUrls?: Array<{
    platform: string;
    url: string;
  }>;
  comprehensiveTimeline?: Array<{
    date: string;
    title: string;
    description: string;
    detailedDescription: string;
    category: 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone';
    source: string;
    confidence: number;
    relatedInfo?: string[];
  }>;
}

export interface DisambiguationState {
  query: string;
  results: PersonSearchResult[];
  selectedPersonId?: string;
  isLoading: boolean;
}

// Extended types for comprehensive person data display
export interface CredibilityScore {
  score: number;
  factors: string[];
  verificationStatus: 'verified' | 'unverified' | 'conflicted';
}

export interface DataSource {
  platform: string;
  url: string;
  credibility: CredibilityScore;
  lastUpdated: Date;
  dataPoints: string[];
}

export interface Education {
  institution: string;
  degree?: string;
  field?: string;
  startYear?: number;
  endYear?: number;
}

export interface WorkExperience {
  company: string;
  title: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  location?: string;
}

export interface PlatformProfile {
  platform: string;
  username?: string;
  url: string;
  followerCount?: number;
  verified?: boolean;
  profileData?: Record<string, any>;
}

export interface Achievement {
  title: string;
  description?: string;
  date?: string;
  source?: string;
  category?: string;
}

export interface Publication {
  title: string;
  authors: string[];
  journal?: string;
  year?: number;
  doi?: string;
  url?: string;
}

export interface Project {
  name: string;
  description?: string;
  url?: string;
  technologies?: string[];
  startDate?: string;
  endDate?: string;
}

export interface PersonalInfo {
  dateOfBirth?: string;
  location?: string;
  education?: Education[];
  languages?: string[];
}

export interface ProfessionalInfo {
  currentRole?: string;
  company?: string;
  industry?: string;
  experience?: WorkExperience[];
  skills?: string[];
}

export interface SocialPresence {
  platforms: PlatformProfile[];
  followerCounts?: Record<string, number>;
  engagementMetrics?: Record<string, number>;
}

export interface TimelineEvent {
  date?: string;
  title: string;
  description: string;
  detailedDescription?: string;
  category: 'birth' | 'education' | 'career' | 'achievement' | 'personal' | 'milestone';
  source?: string;
  confidence?: number;
  relatedCompanies?: string[];
  relatedPeople?: string[];
  impact?: string;
}

export interface AggregatedPersonData {
  personalInfo?: PersonalInfo;
  professionalInfo?: ProfessionalInfo;
  socialPresence?: SocialPresence;
  achievements?: Achievement[];
  publications?: Publication[];
  projects?: Project[];
  timeline?: TimelineEvent[];
  sources: DataSource[];
}

export interface PersonDataFetchProgress {
  completed: number;
  total: number;
  currentSource?: string;
}