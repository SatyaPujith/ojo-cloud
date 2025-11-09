import React from 'react';
import { 
  Loader2, 
  CheckCircle, 
  XCircle, 
  AlertCircle, 
  RefreshCw,
  Database,
  Globe,
  Search,
  Download
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Progress } from './ui/progress';
import { Badge } from './ui/badge';
import { PersonDataFetchProgress } from '../types/person-search';

interface DataFetchProgressProps {
  progress: PersonDataFetchProgress;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
}

interface SourceStatus {
  name: string;
  status: 'pending' | 'loading' | 'completed' | 'error';
  icon: React.ReactNode;
  description: string;
}

const DataFetchProgress: React.FC<DataFetchProgressProps> = ({
  progress,
  isLoading,
  error,
  onRetry,
  className = ''
}) => {
  const progressPercentage = progress.total > 0 ? (progress.completed / progress.total) * 100 : 0;

  // Define the typical sources and their status
  const getSourceStatuses = (): SourceStatus[] => {
    const sources: SourceStatus[] = [
      {
        name: 'Google Search',
        status: 'pending',
        icon: <Search className="w-4 h-4" />,
        description: 'Searching for web mentions'
      },
      {
        name: 'LinkedIn',
        status: 'pending',
        icon: <Database className="w-4 h-4" />,
        description: 'Professional profile data'
      },
      {
        name: 'GitHub',
        status: 'pending',
        icon: <Database className="w-4 h-4" />,
        description: 'Code repositories and activity'
      },
      {
        name: 'Google Scholar',
        status: 'pending',
        icon: <Database className="w-4 h-4" />,
        description: 'Academic publications'
      },
      {
        name: 'Social Media',
        status: 'pending',
        icon: <Globe className="w-4 h-4" />,
        description: 'Social platform profiles'
      },
      {
        name: 'Web Scraping',
        status: 'pending',
        icon: <Download className="w-4 h-4" />,
        description: 'Additional web sources'
      }
    ];

    // Update status based on current progress
    sources.forEach((source, index) => {
      if (error) {
        if (index < progress.completed) {
          source.status = 'completed';
        } else if (index === progress.completed) {
          source.status = 'error';
        }
      } else if (index < progress.completed) {
        source.status = 'completed';
      } else if (index === progress.completed && isLoading) {
        source.status = 'loading';
      }

      // Highlight current source
      if (progress.currentSource && source.name.toLowerCase().includes(progress.currentSource.toLowerCase())) {
        source.status = isLoading ? 'loading' : source.status;
      }
    });

    return sources;
  };

  const getStatusIcon = (status: SourceStatus['status']) => {
    switch (status) {
      case 'loading':
        return <Loader2 className="w-4 h-4 animate-spin text-primary" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-400" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-400" />;
      default:
        return <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30" />;
    }
  };

  const getStatusColor = (status: SourceStatus['status']) => {
    switch (status) {
      case 'loading':
        return 'text-primary';
      case 'completed':
        return 'text-green-400';
      case 'error':
        return 'text-red-400';
      default:
        return 'text-muted-foreground';
    }
  };

  const renderProgressHeader = () => {
    if (error) {
      return (
        <div className="flex items-center gap-2 text-red-400">
          <AlertCircle className="w-5 h-5" />
          <span>Data Fetch Failed</span>
        </div>
      );
    }

    if (!isLoading && progress.completed === progress.total) {
      return (
        <div className="flex items-center gap-2 text-green-400">
          <CheckCircle className="w-5 h-5" />
          <span>Data Fetch Complete</span>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 text-primary">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>Fetching Person Data</span>
      </div>
    );
  };

  const renderProgressBar = () => {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {progress.completed} of {progress.total} sources processed
          </span>
          <span className="font-mono text-primary">
            {Math.round(progressPercentage)}%
          </span>
        </div>
        <Progress 
          value={progressPercentage} 
          className="h-2"
        />
        {progress.currentSource && isLoading && (
          <div className="text-xs text-muted-foreground">
            Currently processing: {progress.currentSource}
          </div>
        )}
      </div>
    );
  };

  const renderSourceList = () => {
    const sourceStatuses = getSourceStatuses();

    return (
      <div className="space-y-3">
        <div className="text-sm font-medium">Data Sources</div>
        <div className="space-y-2">
          {sourceStatuses.map((source, index) => (
            <div 
              key={index}
              className={`flex items-center gap-3 p-3 rounded-md border transition-colors ${
                source.status === 'loading' 
                  ? 'border-primary/50 bg-primary/10' 
                  : 'border-border/50 bg-background/50'
              }`}
            >
              <div className="flex-shrink-0">
                {getStatusIcon(source.status)}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className={`text-sm font-medium ${getStatusColor(source.status)}`}>
                  {source.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {source.description}
                </div>
              </div>

              <div className="flex-shrink-0">
                <Badge 
                  variant={
                    source.status === 'completed' ? 'default' :
                    source.status === 'loading' ? 'secondary' :
                    source.status === 'error' ? 'destructive' : 'outline'
                  }
                  className="text-xs"
                >
                  {source.status === 'pending' ? 'Pending' :
                   source.status === 'loading' ? 'Loading' :
                   source.status === 'completed' ? 'Done' : 'Error'}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderErrorState = () => {
    if (!error) return null;

    return (
      <Card className="cyber-border border-red-400/50 bg-red-400/10">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-sm font-medium text-red-400 mb-1">
                Error fetching data
              </div>
              <div className="text-xs text-muted-foreground mb-3">
                {error}
              </div>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 px-3 py-1 text-xs bg-red-400/20 text-red-400 rounded-md hover:bg-red-400/30 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderCompletionSummary = () => {
    if (isLoading || error || progress.completed !== progress.total) return null;

    const sourceStatuses = getSourceStatuses();
    const completedSources = sourceStatuses.filter(s => s.status === 'completed').length;
    const errorSources = sourceStatuses.filter(s => s.status === 'error').length;

    return (
      <Card className="cyber-border border-green-400/50 bg-green-400/10">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-sm font-medium text-green-400 mb-1">
                Data fetch completed successfully
              </div>
              <div className="text-xs text-muted-foreground">
                Successfully processed {completedSources} sources
                {errorSources > 0 && ` (${errorSources} sources had errors)`}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className={`space-y-6 ${className}`}>
      <Card className="cyber-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">
            {renderProgressHeader()}
          </CardTitle>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {renderProgressBar()}
          {renderSourceList()}
        </CardContent>
      </Card>

      {renderErrorState()}
      {renderCompletionSummary()}
    </div>
  );
};

export default DataFetchProgress;