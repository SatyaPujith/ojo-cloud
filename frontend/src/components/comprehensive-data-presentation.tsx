import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { 
  User, 
  Database, 
  Activity, 
  ArrowLeft,
  Download,
  Share2,
  Bookmark
} from 'lucide-react';
import PersonProfileDisplay from './person-profile-display';
import SourceAttributionDisplay from './source-attribution-display';
import DataFetchProgress from './data-fetch-progress';
import LoadingErrorManager from './loading-error-manager';
import { 
  PersonProfileSkeleton, 
  SourceAttributionSkeleton, 
  DataFetchProgressSkeleton 
} from './skeleton-loading-states';
import { 
  AggregatedPersonData, 
  PersonDataFetchProgress,
  PersonSearchResult 
} from '../types/person-search';

interface ComprehensiveDataPresentationProps {
  selectedPerson: PersonSearchResult;
  aggregatedData?: AggregatedPersonData;
  fetchProgress: PersonDataFetchProgress;
  isLoading: boolean;
  error?: string | null;
  onBack: () => void;
  onRetry?: () => void;
  className?: string;
}

const ComprehensiveDataPresentation: React.FC<ComprehensiveDataPresentationProps> = ({
  selectedPerson,
  aggregatedData,
  fetchProgress,
  isLoading,
  error,
  onBack,
  onRetry,
  className = ''
}) => {
  const [activeTab, setActiveTab] = useState('profile');
  const [retryCount, setRetryCount] = useState(0);

  // Auto-switch to profile tab when data is loaded
  useEffect(() => {
    if (aggregatedData && !isLoading && !error) {
      setActiveTab('profile');
    }
  }, [aggregatedData, isLoading, error]);

  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
    onRetry?.();
  };

  const getDataSummary = () => {
    if (!aggregatedData) return null;

    const sections = [
      { key: 'personal', label: 'Personal', hasData: !!aggregatedData.personalInfo },
      { key: 'professional', label: 'Professional', hasData: !!aggregatedData.professionalInfo },
      { key: 'social', label: 'Social', hasData: !!aggregatedData.socialPresence?.platforms.length },
      { key: 'achievements', label: 'Achievements', hasData: !!aggregatedData.achievements?.length },
      { key: 'publications', label: 'Publications', hasData: !!aggregatedData.publications?.length },
      { key: 'projects', label: 'Projects', hasData: !!aggregatedData.projects?.length }
    ];

    const availableSections = sections.filter(s => s.hasData).length;
    const totalSources = aggregatedData.sources.length;

    return { availableSections, totalSources, sections };
  };

  const renderHeader = () => {
    const summary = getDataSummary();

    return (
      <Card className="cyber-border mb-6">
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              {/* Profile Image */}
              <div className="w-16 h-16 cyber-border rounded-lg overflow-hidden bg-primary/10 flex items-center justify-center flex-shrink-0">
                {selectedPerson.previewData.profileImage ? (
                  <img
                    src={selectedPerson.previewData.profileImage}
                    alt={`${selectedPerson.name} profile`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-8 h-8 text-primary/60" />
                )}
              </div>

              {/* Person Info */}
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="text-2xl font-bold text-foreground terminal-font">
                    {selectedPerson.name}
                  </h1>
                  <Badge variant="secondary" className="text-xs">
                    {selectedPerson.profession}
                  </Badge>
                </div>

                <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                  {selectedPerson.previewData.company && (
                    <span>{selectedPerson.previewData.company}</span>
                  )}
                  {selectedPerson.previewData.location && (
                    <span>{selectedPerson.previewData.location}</span>
                  )}
                </div>

                {summary && (
                  <div className="flex items-center gap-4 text-xs">
                    <div className="flex items-center gap-1">
                      <Database className="w-3 h-3 text-primary" />
                      <span>{summary.availableSections} data sections</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Activity className="w-3 h-3 text-primary" />
                      <span>{summary.totalSources} sources</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={onBack}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm cyber-border rounded-md hover:bg-primary/10 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              
              {aggregatedData && (
                <>
                  <button className="inline-flex items-center gap-2 px-3 py-2 text-sm cyber-border rounded-md hover:bg-primary/10 transition-colors">
                    <Download className="w-4 h-4" />
                    Export
                  </button>
                  <button className="inline-flex items-center gap-2 px-3 py-2 text-sm cyber-border rounded-md hover:bg-primary/10 transition-colors">
                    <Share2 className="w-4 h-4" />
                    Share
                  </button>
                  <button className="inline-flex items-center gap-2 px-3 py-2 text-sm cyber-border rounded-md hover:bg-primary/10 transition-colors">
                    <Bookmark className="w-4 h-4" />
                    Save
                  </button>
                </>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>
    );
  };

  const renderTabs = () => {
    const isDataAvailable = aggregatedData && !isLoading && !error;
    const isProgressVisible = isLoading || (fetchProgress.total > 0 && fetchProgress.completed < fetchProgress.total);

    return (
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-6">
          <TabsTrigger 
            value="progress" 
            disabled={!isProgressVisible && isDataAvailable}
            className="flex items-center gap-2"
          >
            <Activity className="w-4 h-4" />
            Progress
          </TabsTrigger>
          <TabsTrigger 
            value="profile" 
            disabled={!isDataAvailable}
            className="flex items-center gap-2"
          >
            <User className="w-4 h-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger 
            value="sources" 
            disabled={!isDataAvailable}
            className="flex items-center gap-2"
          >
            <Database className="w-4 h-4" />
            Sources
          </TabsTrigger>
        </TabsList>

        <TabsContent value="progress" className="mt-0">
          <LoadingErrorManager
            isLoading={false} // We handle loading state in DataFetchProgress
            error={error}
            errorType={error?.includes('network') ? 'network' : 
                     error?.includes('timeout') ? 'timeout' :
                     error?.includes('rate') ? 'rate_limit' : 'unknown'}
            onRetry={handleRetry}
            retryCount={retryCount}
            loadingComponent={<DataFetchProgressSkeleton />}
          >
            <DataFetchProgress
              progress={fetchProgress}
              isLoading={isLoading}
              error={error}
              onRetry={handleRetry}
            />
          </LoadingErrorManager>
        </TabsContent>

        <TabsContent value="profile" className="mt-0">
          <LoadingErrorManager
            isLoading={isLoading && !aggregatedData}
            error={!isLoading ? error : null}
            onRetry={handleRetry}
            retryCount={retryCount}
            loadingComponent={<PersonProfileSkeleton />}
          >
            {aggregatedData && (
              <PersonProfileDisplay data={aggregatedData} />
            )}
          </LoadingErrorManager>
        </TabsContent>

        <TabsContent value="sources" className="mt-0">
          <LoadingErrorManager
            isLoading={isLoading && !aggregatedData}
            error={!isLoading ? error : null}
            onRetry={handleRetry}
            retryCount={retryCount}
            loadingComponent={<SourceAttributionSkeleton />}
          >
            {aggregatedData && (
              <SourceAttributionDisplay 
                sources={aggregatedData.sources}
                showConflicts={true}
              />
            )}
          </LoadingErrorManager>
        </TabsContent>
      </Tabs>
    );
  };

  return (
    <div className={`min-h-screen bg-background text-foreground ${className}`}>
      {/* Terminal Header */}
      <div className="fixed top-0 left-0 right-0 h-8 bg-black/80 border-b border-primary/30 flex items-center px-4 z-50">
        <div className="flex gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500/60"></div>
          <div className="w-3 h-3 rounded-full bg-yellow-500/60"></div>
          <div className="w-3 h-3 rounded-full bg-green-500/60"></div>
        </div>
        <div className="flex-1 text-center">
          <span className="text-xs text-primary/70 terminal-font">
            ojo://neural-scan/{selectedPerson.name.toLowerCase().replace(/\s+/g, '-')}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div className="pt-8 px-6 pb-12">
        <div className="max-w-6xl mx-auto">
          {renderHeader()}
          {renderTabs()}
        </div>
      </div>
    </div>
  );
};

export default ComprehensiveDataPresentation;