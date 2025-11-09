import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, Info, Eye, EyeOff } from 'lucide-react';

interface DataQualityIndicatorProps {
  duplicatesRemoved?: number;
  dateConflicts?: Array<{
    event: string;
    conflictingDates: number[];
    resolvedDate: number;
    confidence: number;
  }>;
  warnings?: Array<{
    event: string;
    issue: string;
    suggestion?: string;
  }>;
  className?: string;
}

const DataQualityIndicator: React.FC<DataQualityIndicatorProps> = ({
  duplicatesRemoved = 0,
  dateConflicts = [],
  warnings = [],
  className = ''
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const hasIssues = duplicatesRemoved > 0 || dateConflicts.length > 0 || warnings.length > 0;
  
  if (!hasIssues) {
    return (
      <div className={`flex items-center gap-2 text-green-400 text-sm terminal-font ${className}`}>
        <CheckCircle className="w-4 h-4" />
        <span>Data verified - no duplicates or conflicts detected</span>
      </div>
    );
  }
  
  const getQualityScore = () => {
    let score = 100;
    score -= duplicatesRemoved * 5; // -5 points per duplicate
    score -= dateConflicts.length * 10; // -10 points per date conflict
    score -= warnings.length * 3; // -3 points per warning
    return Math.max(0, score);
  };
  
  const qualityScore = getQualityScore();
  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-400';
    if (score >= 70) return 'text-yellow-400';
    return 'text-red-400';
  };
  
  return (
    <div className={`cyber-border rounded-lg p-3 bg-background/50 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            {qualityScore >= 90 ? (
              <CheckCircle className="w-4 h-4 text-green-400" />
            ) : qualityScore >= 70 ? (
              <Info className="w-4 h-4 text-yellow-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-400" />
            )}
            <span className={`text-sm font-semibold terminal-font ${getScoreColor(qualityScore)}`}>
              Data Quality: {qualityScore}%
            </span>
          </div>
          
          <div className="flex items-center gap-3 text-xs text-muted-foreground terminal-font">
            {duplicatesRemoved > 0 && (
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
                {duplicatesRemoved} duplicates removed
              </span>
            )}
            {dateConflicts.length > 0 && (
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-yellow-400 rounded-full"></span>
                {dateConflicts.length} date conflicts
              </span>
            )}
            {warnings.length > 0 && (
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-orange-400 rounded-full"></span>
                {warnings.length} warnings
              </span>
            )}
          </div>
        </div>
        
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors terminal-font"
        >
          {isExpanded ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          {isExpanded ? 'Hide' : 'Details'}
        </button>
      </div>
      
      {isExpanded && (
        <div className="mt-3 space-y-3 border-t border-primary/20 pt-3">
          {duplicatesRemoved > 0 && (
            <div className="space-y-1">
              <h4 className="text-xs font-semibold text-blue-400 terminal-font">
                Duplicates Removed ({duplicatesRemoved})
              </h4>
              <p className="text-xs text-muted-foreground terminal-font">
                Found and merged {duplicatesRemoved} duplicate events from different sources. 
                Common duplicates include: hackathon wins (PULSE YOGA HACK), entrepreneurial features, 
                and competition results appearing across multiple news sites and social platforms.
              </p>
            </div>
          )}
          
          {dateConflicts.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-yellow-400 terminal-font">
                Date Conflicts Resolved ({dateConflicts.length})
              </h4>
              {dateConflicts.map((conflict, index) => (
                <div key={index} className="bg-yellow-400/10 rounded p-2 space-y-1">
                  <p className="text-xs font-medium text-yellow-300 terminal-font">
                    {conflict.event}
                  </p>
                  <p className="text-xs text-muted-foreground terminal-font">
                    Conflicting dates: {conflict.conflictingDates.join(', ')} → 
                    Resolved to: <span className="text-yellow-400">{conflict.resolvedDate}</span>
                    {conflict.confidence < 0.7 && (
                      <span className="text-orange-400"> (Low confidence)</span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
          
          {warnings.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-orange-400 terminal-font">
                Data Warnings ({warnings.length})
              </h4>
              {warnings.map((warning, index) => (
                <div key={index} className="bg-orange-400/10 rounded p-2 space-y-1">
                  <p className="text-xs font-medium text-orange-300 terminal-font">
                    {warning.event}
                  </p>
                  <p className="text-xs text-muted-foreground terminal-font">
                    {warning.issue}
                  </p>
                  {warning.suggestion && (
                    <p className="text-xs text-orange-400 terminal-font">
                      💡 {warning.suggestion}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
          
          <div className="text-xs text-muted-foreground terminal-font pt-2 border-t border-primary/10">
            <p>
              <strong>Auto-correction system:</strong> Fixes obvious date parsing errors (like birth years in the future), 
              extracts correct dates from descriptions, and merges duplicate achievements from multiple sources. 
              All corrections are logged for transparency.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataQualityIndicator;