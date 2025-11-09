import React, { useState } from 'react';
import { 
  ExternalLink, 
  Shield, 
  ShieldCheck, 
  AlertTriangle, 
  Clock, 
  Database, 
  ChevronDown, 
  ChevronUp,
  Info,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { DataSource, CredibilityScore } from '../types/person-search';

interface SourceAttributionDisplayProps {
  sources: DataSource[];
  className?: string;
  showConflicts?: boolean;
}

interface GroupedSources {
  [platform: string]: DataSource[];
}

const SourceAttributionDisplay: React.FC<SourceAttributionDisplayProps> = ({ 
  sources, 
  className = '',
  showConflicts = true
}) => {
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [sortBy, setSortBy] = useState<'credibility' | 'platform' | 'updated'>('credibility');

  const toggleSource = (sourceId: string) => {
    setExpandedSources(prev => ({
      ...prev,
      [sourceId]: !prev[sourceId]
    }));
  };

  const getCredibilityIcon = (credibility: CredibilityScore) => {
    switch (credibility.verificationStatus) {
      case 'verified':
        return <ShieldCheck className="w-4 h-4 text-green-400" />;
      case 'conflicted':
        return <AlertTriangle className="w-4 h-4 text-yellow-400" />;
      default:
        return <Shield className="w-4 h-4 text-gray-400" />;
    }
  };

  const getCredibilityColor = (score: number) => {
    if (score >= 0.8) return 'text-green-400';
    if (score >= 0.6) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getCredibilityBadgeVariant = (score: number) => {
    if (score >= 0.8) return 'default';
    if (score >= 0.6) return 'secondary';
    return 'destructive';
  };

  const getCredibilityText = (score: number) => {
    if (score >= 0.8) return 'High';
    if (score >= 0.6) return 'Medium';
    return 'Low';
  };

  const formatLastUpdated = (date: Date) => {
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 30) return `${diffInDays}d ago`;
    
    const diffInMonths = Math.floor(diffInDays / 30);
    if (diffInMonths < 12) return `${diffInMonths}mo ago`;
    
    return date.toLocaleDateString();
  };

  const getPlatformIcon = (platform: string) => {
    // You can extend this with specific platform icons
    return <Database className="w-4 h-4" />;
  };

  const sortSources = (sources: DataSource[]) => {
    return [...sources].sort((a, b) => {
      switch (sortBy) {
        case 'credibility':
          return b.credibility.score - a.credibility.score;
        case 'platform':
          return a.platform.localeCompare(b.platform);
        case 'updated':
          return b.lastUpdated.getTime() - a.lastUpdated.getTime();
        default:
          return 0;
      }
    });
  };

  const groupSourcesByPlatform = (sources: DataSource[]): GroupedSources => {
    return sources.reduce((acc, source) => {
      if (!acc[source.platform]) {
        acc[source.platform] = [];
      }
      acc[source.platform].push(source);
      return acc;
    }, {} as GroupedSources);
  };

  const detectConflicts = (sources: DataSource[]) => {
    const conflictingSources = sources.filter(
      source => source.credibility.verificationStatus === 'conflicted'
    );
    return conflictingSources;
  };

  const renderSourceCard = (source: DataSource, index: number) => {
    const sourceId = `${source.platform}-${index}`;
    const isExpanded = expandedSources[sourceId];

    return (
      <Card key={sourceId} className="cyber-border bg-primary/5">
        <Collapsible 
          open={isExpanded} 
          onOpenChange={() => toggleSource(sourceId)}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:text-primary transition-colors">
              <div className="flex items-center gap-3">
                {getPlatformIcon(source.platform)}
                <div className="text-left">
                  <div className="font-medium text-sm">{source.platform}</div>
                  <div className="text-xs text-muted-foreground">
                    {source.dataPoints.length} data points
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                {getCredibilityIcon(source.credibility)}
                <Badge 
                  variant={getCredibilityBadgeVariant(source.credibility.score)}
                  className="text-xs"
                >
                  {getCredibilityText(source.credibility.score)}
                </Badge>
                {isExpanded ? 
                  <ChevronUp className="w-4 h-4" /> : 
                  <ChevronDown className="w-4 h-4" />
                }
              </div>
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-4">
              {/* Credibility Details */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Credibility Score</span>
                  <span className={`text-xs font-mono ${getCredibilityColor(source.credibility.score)}`}>
                    {Math.round(source.credibility.score * 100)}%
                  </span>
                </div>
                
                {source.credibility.factors.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">Factors:</span>
                    <div className="flex flex-wrap gap-1">
                      {source.credibility.factors.map((factor, factorIndex) => (
                        <Badge key={factorIndex} variant="outline" className="text-xs">
                          {factor}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Verification Status */}
              <div className="flex items-center gap-2">
                {source.credibility.verificationStatus === 'verified' && (
                  <>
                    <CheckCircle className="w-3 h-3 text-green-400" />
                    <span className="text-xs text-green-400">Verified Source</span>
                  </>
                )}
                {source.credibility.verificationStatus === 'conflicted' && (
                  <>
                    <AlertCircle className="w-3 h-3 text-yellow-400" />
                    <span className="text-xs text-yellow-400">Conflicting Information</span>
                  </>
                )}
                {source.credibility.verificationStatus === 'unverified' && (
                  <>
                    <XCircle className="w-3 h-3 text-gray-400" />
                    <span className="text-xs text-gray-400">Unverified</span>
                  </>
                )}
              </div>

              {/* Data Points */}
              <div className="space-y-2">
                <span className="text-xs font-medium">Data Points Extracted:</span>
                <div className="flex flex-wrap gap-1">
                  {source.dataPoints.map((dataPoint, dpIndex) => (
                    <Badge key={dpIndex} variant="secondary" className="text-xs">
                      {dataPoint}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Last Updated */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="w-3 h-3" />
                <span>Updated {formatLastUpdated(source.lastUpdated)}</span>
              </div>

              {/* Source Link */}
              <div className="pt-2 border-t border-border/50">
                <a 
                  href={source.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs text-primary hover:text-primary/80 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  View Original Source
                </a>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  const renderConflictIndicator = () => {
    const conflicts = detectConflicts(sources);
    if (!showConflicts || conflicts.length === 0) return null;

    return (
      <Card className="cyber-border border-yellow-400/50 bg-yellow-400/10">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm text-yellow-400">
            <AlertTriangle className="w-4 h-4" />
            Data Conflicts Detected ({conflicts.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground mb-3">
            Some sources provide conflicting information. Review individual sources for details.
          </div>
          <div className="space-y-2">
            {conflicts.map((source, index) => (
              <div key={index} className="flex items-center justify-between text-xs">
                <span>{source.platform}</span>
                <Badge variant="outline" className="text-yellow-400 border-yellow-400/50">
                  Conflicted
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderSortControls = () => {
    return (
      <div className="flex items-center gap-2 mb-4">
        <span className="text-xs text-muted-foreground">Sort by:</span>
        <div className="flex gap-1">
          {[
            { key: 'credibility', label: 'Credibility' },
            { key: 'platform', label: 'Platform' },
            { key: 'updated', label: 'Updated' }
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setSortBy(key as typeof sortBy)}
              className={`px-2 py-1 text-xs rounded-md transition-colors ${
                sortBy === key 
                  ? 'bg-primary text-primary-foreground' 
                  : 'bg-primary/10 text-muted-foreground hover:bg-primary/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderSourceSummary = () => {
    const totalSources = sources.length;
    const verifiedSources = sources.filter(s => s.credibility.verificationStatus === 'verified').length;
    const highCredibility = sources.filter(s => s.credibility.score >= 0.8).length;
    const platforms = new Set(sources.map(s => s.platform)).size;

    return (
      <Card className="cyber-border mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Database className="w-5 h-5 text-primary" />
            Source Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">{totalSources}</div>
              <div className="text-xs text-muted-foreground">Total Sources</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-400">{verifiedSources}</div>
              <div className="text-xs text-muted-foreground">Verified</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-400">{highCredibility}</div>
              <div className="text-xs text-muted-foreground">High Credibility</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-400">{platforms}</div>
              <div className="text-xs text-muted-foreground">Platforms</div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  if (!sources || sources.length === 0) {
    return (
      <Card className="cyber-border">
        <CardContent className="text-center py-8">
          <Database className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <div className="text-sm text-muted-foreground">No sources available</div>
        </CardContent>
      </Card>
    );
  }

  const sortedSources = sortSources(sources);

  return (
    <div className={`space-y-6 ${className}`}>
      {renderSourceSummary()}
      {renderConflictIndicator()}
      
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Data Sources ({sources.length})</h3>
        </div>
        
        {renderSortControls()}
        
        <div className="space-y-3">
          {sortedSources.map((source, index) => renderSourceCard(source, index))}
        </div>
      </div>
    </div>
  );
};

export default SourceAttributionDisplay;