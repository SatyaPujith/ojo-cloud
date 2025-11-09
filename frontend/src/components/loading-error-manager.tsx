import React from 'react';
import { 
  AlertCircle, 
  RefreshCw, 
  Wifi, 
  WifiOff, 
  Server, 
  Clock,
  Shield,
  Database
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';

interface LoadingErrorManagerProps {
  isLoading: boolean;
  error?: string | null;
  errorType?: 'network' | 'server' | 'timeout' | 'auth' | 'rate_limit' | 'unknown';
  onRetry?: () => void;
  retryCount?: number;
  maxRetries?: number;
  children: React.ReactNode;
  loadingComponent?: React.ReactNode;
  className?: string;
}

const LoadingErrorManager: React.FC<LoadingErrorManagerProps> = ({
  isLoading,
  error,
  errorType = 'unknown',
  onRetry,
  retryCount = 0,
  maxRetries = 3,
  children,
  loadingComponent,
  className = ''
}) => {
  const getErrorIcon = (type: string) => {
    switch (type) {
      case 'network':
        return <WifiOff className="w-6 h-6 text-red-400" />;
      case 'server':
        return <Server className="w-6 h-6 text-red-400" />;
      case 'timeout':
        return <Clock className="w-6 h-6 text-yellow-400" />;
      case 'auth':
        return <Shield className="w-6 h-6 text-red-400" />;
      case 'rate_limit':
        return <Database className="w-6 h-6 text-yellow-400" />;
      default:
        return <AlertCircle className="w-6 h-6 text-red-400" />;
    }
  };

  const getErrorTitle = (type: string) => {
    switch (type) {
      case 'network':
        return 'Network Connection Error';
      case 'server':
        return 'Server Error';
      case 'timeout':
        return 'Request Timeout';
      case 'auth':
        return 'Authentication Error';
      case 'rate_limit':
        return 'Rate Limit Exceeded';
      default:
        return 'An Error Occurred';
    }
  };

  const getErrorDescription = (type: string) => {
    switch (type) {
      case 'network':
        return 'Unable to connect to the server. Please check your internet connection and try again.';
      case 'server':
        return 'The server encountered an error while processing your request. Please try again later.';
      case 'timeout':
        return 'The request took too long to complete. This might be due to high server load.';
      case 'auth':
        return 'Authentication failed. Please check your credentials and try again.';
      case 'rate_limit':
        return 'Too many requests have been made. Please wait a moment before trying again.';
      default:
        return 'An unexpected error occurred. Please try again or contact support if the problem persists.';
    }
  };

  const getRetryDelay = (type: string) => {
    switch (type) {
      case 'rate_limit':
        return 60; // 1 minute
      case 'timeout':
        return 30; // 30 seconds
      case 'server':
        return 15; // 15 seconds
      default:
        return 5; // 5 seconds
    }
  };

  const canRetry = () => {
    return onRetry && retryCount < maxRetries && errorType !== 'auth';
  };

  const renderError = () => {
    if (!error) return null;

    return (
      <Card className="cyber-border border-red-400/50 bg-red-400/10">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-3">
            {getErrorIcon(errorType)}
            <span className="text-red-400">{getErrorTitle(errorType)}</span>
          </CardTitle>
        </CardHeader>
        
        <CardContent className="space-y-4">
          <div className="text-sm text-muted-foreground">
            {getErrorDescription(errorType)}
          </div>
          
          {error && (
            <div className="p-3 bg-red-400/20 rounded-md border border-red-400/30">
              <div className="text-xs font-mono text-red-300">
                Error Details: {error}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {retryCount > 0 && (
                <Badge variant="outline" className="text-xs">
                  Attempt {retryCount + 1} of {maxRetries + 1}
                </Badge>
              )}
              
              {errorType === 'rate_limit' && (
                <Badge variant="secondary" className="text-xs">
                  Retry in {getRetryDelay(errorType)}s
                </Badge>
              )}
            </div>

            {canRetry() && (
              <button
                onClick={onRetry}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm bg-red-400/20 text-red-400 rounded-md hover:bg-red-400/30 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
            )}
          </div>

          {!canRetry() && retryCount >= maxRetries && (
            <div className="p-3 bg-yellow-400/20 rounded-md border border-yellow-400/30">
              <div className="flex items-center gap-2 text-yellow-400">
                <AlertCircle className="w-4 h-4" />
                <span className="text-sm">
                  Maximum retry attempts reached. Please try again later or contact support.
                </span>
              </div>
            </div>
          )}

          {errorType === 'network' && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Wifi className="w-3 h-3" />
              <span>Check your internet connection</span>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const renderLoading = () => {
    if (!isLoading) return null;

    if (loadingComponent) {
      return loadingComponent;
    }

    return (
      <Card className="cyber-border">
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <div className="text-sm text-muted-foreground">
              Loading data...
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderContent = () => {
    if (error) {
      return renderError();
    }

    if (isLoading) {
      return renderLoading();
    }

    return children;
  };

  return (
    <div className={className}>
      {renderContent()}
    </div>
  );
};

export default LoadingErrorManager;