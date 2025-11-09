import React from 'react';
import { Card, CardContent, CardHeader } from './ui/card';

interface SkeletonProps {
  className?: string;
}

const Skeleton: React.FC<SkeletonProps> = ({ className = '' }) => (
  <div className={`animate-pulse bg-primary/20 rounded-md ${className}`} />
);

interface PersonProfileSkeletonProps {
  className?: string;
}

export const PersonProfileSkeleton: React.FC<PersonProfileSkeletonProps> = ({ 
  className = '' 
}) => {
  return (
    <div className={`space-y-6 ${className}`}>
      {/* Personal Information Skeleton */}
      <Card className="cyber-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="w-5 h-5" />
              <Skeleton className="w-32 h-5" />
            </div>
            <Skeleton className="w-4 h-4" />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="w-4 h-4" />
            <Skeleton className="w-24 h-4" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="w-4 h-4" />
            <Skeleton className="w-32 h-4" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="w-4 h-4" />
              <Skeleton className="w-16 h-4" />
            </div>
            <div className="ml-7">
              <Skeleton className="w-full h-16 rounded-md" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Professional Information Skeleton */}
      <Card className="cyber-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="w-5 h-5" />
              <Skeleton className="w-40 h-5" />
            </div>
            <Skeleton className="w-4 h-4" />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="w-full h-20 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="w-12 h-4" />
            <div className="flex flex-wrap gap-1">
              <Skeleton className="w-16 h-6 rounded-full" />
              <Skeleton className="w-20 h-6 rounded-full" />
              <Skeleton className="w-14 h-6 rounded-full" />
              <Skeleton className="w-18 h-6 rounded-full" />
            </div>
          </div>
          <div className="space-y-3">
            <Skeleton className="w-24 h-4" />
            <Skeleton className="w-full h-24 rounded-md" />
            <Skeleton className="w-full h-24 rounded-md" />
          </div>
        </CardContent>
      </Card>

      {/* Social Presence Skeleton */}
      <Card className="cyber-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="w-5 h-5" />
              <Skeleton className="w-28 h-5" />
            </div>
            <Skeleton className="w-4 h-4" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="cyber-border rounded-md p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="w-4 h-4" />
                  <Skeleton className="w-20 h-4" />
                </div>
                <Skeleton className="w-3 h-3" />
              </div>
              <Skeleton className="w-16 h-3" />
              <Skeleton className="w-24 h-3 mt-1" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

interface SourceAttributionSkeletonProps {
  className?: string;
}

export const SourceAttributionSkeleton: React.FC<SourceAttributionSkeletonProps> = ({ 
  className = '' 
}) => {
  return (
    <div className={`space-y-6 ${className}`}>
      {/* Source Summary Skeleton */}
      <Card className="cyber-border">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Skeleton className="w-5 h-5" />
            <Skeleton className="w-32 h-5" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="text-center">
                <Skeleton className="w-8 h-8 mx-auto mb-2" />
                <Skeleton className="w-16 h-3 mx-auto" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sort Controls Skeleton */}
      <div className="flex items-center gap-2">
        <Skeleton className="w-12 h-4" />
        <div className="flex gap-1">
          <Skeleton className="w-16 h-6 rounded-md" />
          <Skeleton className="w-16 h-6 rounded-md" />
          <Skeleton className="w-16 h-6 rounded-md" />
        </div>
      </div>

      {/* Source Cards Skeleton */}
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <Card key={i} className="cyber-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-4 h-4" />
                  <div>
                    <Skeleton className="w-20 h-4 mb-1" />
                    <Skeleton className="w-16 h-3" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="w-4 h-4" />
                  <Skeleton className="w-12 h-5 rounded-full" />
                  <Skeleton className="w-4 h-4" />
                </div>
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
};

interface DataFetchProgressSkeletonProps {
  className?: string;
}

export const DataFetchProgressSkeleton: React.FC<DataFetchProgressSkeletonProps> = ({ 
  className = '' 
}) => {
  return (
    <div className={`space-y-6 ${className}`}>
      <Card className="cyber-border">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Skeleton className="w-5 h-5" />
            <Skeleton className="w-32 h-5" />
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Progress Bar Skeleton */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Skeleton className="w-32 h-4" />
              <Skeleton className="w-8 h-4" />
            </div>
            <Skeleton className="w-full h-2 rounded-full" />
            <Skeleton className="w-40 h-3" />
          </div>

          {/* Source List Skeleton */}
          <div className="space-y-3">
            <Skeleton className="w-24 h-4" />
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-md border border-border/50">
                  <Skeleton className="w-4 h-4" />
                  <div className="flex-1">
                    <Skeleton className="w-20 h-4 mb-1" />
                    <Skeleton className="w-32 h-3" />
                  </div>
                  <Skeleton className="w-12 h-5 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

interface SearchResultsSkeletonProps {
  count?: number;
  className?: string;
}

export const SearchResultsSkeleton: React.FC<SearchResultsSkeletonProps> = ({ 
  count = 3,
  className = '' 
}) => {
  return (
    <div className={`space-y-4 ${className}`}>
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index} className="cyber-border">
          <CardContent className="p-4">
            <div className="flex items-start gap-4">
              {/* Profile image skeleton */}
              <Skeleton className="w-16 h-16 rounded-lg" />
              
              {/* Content skeleton */}
              <div className="flex-1 space-y-2">
                <div className="flex items-start justify-between">
                  <Skeleton className="w-32 h-5" />
                  <Skeleton className="w-12 h-4" />
                </div>
                
                <Skeleton className="w-24 h-4" />
                
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Skeleton className="w-3 h-3" />
                    <Skeleton className="w-28 h-3" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Skeleton className="w-3 h-3" />
                    <Skeleton className="w-20 h-3" />
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-1 mt-3">
                  <Skeleton className="w-16 h-6 rounded-md" />
                  <Skeleton className="w-20 h-6 rounded-md" />
                  <Skeleton className="w-14 h-6 rounded-md" />
                </div>
                
                <div className="flex items-center gap-2 mt-3">
                  <Skeleton className="w-3 h-3" />
                  <Skeleton className="w-24 h-3" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default {
  PersonProfileSkeleton,
  SourceAttributionSkeleton,
  DataFetchProgressSkeleton,
  SearchResultsSkeleton
};