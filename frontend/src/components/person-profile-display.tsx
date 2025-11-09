import React, { useState } from 'react';
import { 
  User, 
  MapPin, 
  Building, 
  Calendar, 
  GraduationCap, 
  Briefcase, 
  Award, 
  BookOpen, 
  Code, 
  Globe, 
  ChevronDown, 
  ChevronUp,
  Shield,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Languages,
  Users,
  Database
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { 
  AggregatedPersonData, 
  DataSource, 
  CredibilityScore,
  Education,
  WorkExperience,
  Achievement,
  Publication,
  Project,
  PlatformProfile,
  TimelineEvent
} from '../types/person-search';

interface PersonProfileDisplayProps {
  data: AggregatedPersonData;
  className?: string;
}

const PersonProfileDisplay: React.FC<PersonProfileDisplayProps> = ({ 
  data, 
  className = '' 
}) => {
  // Component initialization
  React.useEffect(() => {
    if (data.timeline?.length) {
      console.log(`PersonProfileDisplay loaded with ${data.timeline.length} timeline events`);
    }
  }, [data]);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    personal: true,
    professional: true,
    timeline: true,
    sources: true,
    social: false,
    achievements: false,
    publications: false,
    projects: false
  });

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const getCredibilityIcon = (credibility: CredibilityScore) => {
    if (credibility.verificationStatus === 'verified') {
      return <ShieldCheck className="w-4 h-4 text-green-400" />;
    } else if (credibility.verificationStatus === 'conflicted') {
      return <AlertTriangle className="w-4 h-4 text-yellow-400" />;
    }
    return <Shield className="w-4 h-4 text-gray-400" />;
  };

  const getCredibilityColor = (score: number) => {
    if (score >= 0.8) return 'text-green-400';
    if (score >= 0.6) return 'text-yellow-400';
    return 'text-red-400';
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Present';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short'
      });
    } catch {
      return dateString;
    }
  };

  const renderPersonalInfo = () => {
    if (!data.personalInfo) return null;

    const { personalInfo } = data;
    const hasContent = personalInfo.dateOfBirth || personalInfo.location || 
                      personalInfo.education?.length || personalInfo.languages?.length;

    if (!hasContent) return null;

    return (
      <Card className="cyber-border">
        <Collapsible 
          open={expandedSections.personal} 
          onOpenChange={() => toggleSection('personal')}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:text-primary transition-colors">
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="w-5 h-5 text-primary" />
                Personal Information
              </CardTitle>
              {expandedSections.personal ? 
                <ChevronUp className="w-4 h-4" /> : 
                <ChevronDown className="w-4 h-4" />
              }
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-4">
              {personalInfo.dateOfBirth && (
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-primary/60" />
                  <span className="text-sm">Born: {formatDate(personalInfo.dateOfBirth)}</span>
                </div>
              )}
              
              {personalInfo.location && (
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-primary/60" />
                  <span className="text-sm">{personalInfo.location}</span>
                </div>
              )}

              {personalInfo.languages && personalInfo.languages.length > 0 && (
                <div className="flex items-start gap-3">
                  <Languages className="w-4 h-4 text-primary/60 mt-0.5" />
                  <div className="flex flex-wrap gap-1">
                    {personalInfo.languages.map((language, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {language}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {personalInfo.education && personalInfo.education.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-primary/60" />
                    <span className="text-sm font-medium">Education</span>
                  </div>
                  <div className="ml-7 space-y-2">
                    {personalInfo.education.map((edu: Education, index) => (
                      <div key={index} className="cyber-border rounded-md p-3 bg-primary/5">
                        <div className="font-medium text-sm">{edu.institution}</div>
                        {edu.degree && (
                          <div className="text-xs text-muted-foreground">
                            {edu.degree} {edu.field && `in ${edu.field}`}
                          </div>
                        )}
                        {(edu.startYear || edu.endYear) && (
                          <div className="text-xs text-primary/60">
                            {edu.startYear} - {edu.endYear || 'Present'}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  const renderProfessionalInfo = () => {
    if (!data.professionalInfo) return null;

    const { professionalInfo } = data;
    const hasContent = professionalInfo.currentRole || professionalInfo.company || 
                      professionalInfo.industry || professionalInfo.experience?.length || 
                      professionalInfo.skills?.length;

    if (!hasContent) return null;

    return (
      <Card className="cyber-border">
        <Collapsible 
          open={expandedSections.professional} 
          onOpenChange={() => toggleSection('professional')}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:text-primary transition-colors">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Briefcase className="w-5 h-5 text-primary" />
                Professional Information
              </CardTitle>
              {expandedSections.professional ? 
                <ChevronUp className="w-4 h-4" /> : 
                <ChevronDown className="w-4 h-4" />
              }
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-4">
              {(professionalInfo.currentRole || professionalInfo.company) && (
                <div className="cyber-border rounded-md p-3 bg-primary/5">
                  {professionalInfo.currentRole && (
                    <div className="font-medium text-sm">{professionalInfo.currentRole}</div>
                  )}
                  {professionalInfo.company && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Building className="w-3 h-3" />
                      {professionalInfo.company}
                    </div>
                  )}
                  {professionalInfo.industry && (
                    <div className="text-xs text-primary/60 mt-1">
                      Industry: {professionalInfo.industry}
                    </div>
                  )}
                </div>
              )}

              {professionalInfo.skills && professionalInfo.skills.length > 0 && (
                <div className="space-y-2">
                  <div className="text-sm font-medium">Skills</div>
                  <div className="flex flex-wrap gap-1">
                    {professionalInfo.skills.map((skill, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {professionalInfo.experience && professionalInfo.experience.length > 0 && (
                <div className="space-y-3">
                  <div className="text-sm font-medium">Work Experience</div>
                  <div className="space-y-3">
                    {professionalInfo.experience.map((exp: WorkExperience, index) => (
                      <div key={index} className="cyber-border rounded-md p-3 bg-primary/5">
                        <div className="font-medium text-sm">{exp.title}</div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Building className="w-3 h-3" />
                          {exp.company}
                        </div>
                        <div className="text-xs text-primary/60">
                          {formatDate(exp.startDate)} - {formatDate(exp.endDate)}
                        </div>
                        {exp.location && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                            <MapPin className="w-3 h-3" />
                            {exp.location}
                          </div>
                        )}
                        {exp.description && (
                          <div className="text-xs text-muted-foreground mt-2">
                            {exp.description}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  const renderSocialPresence = () => {
    if (!data.socialPresence || !data.socialPresence.platforms.length) return null;

    return (
      <Card className="cyber-border">
        <Collapsible 
          open={expandedSections.social} 
          onOpenChange={() => toggleSection('social')}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:text-primary transition-colors">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Globe className="w-5 h-5 text-primary" />
                Social Presence
              </CardTitle>
              {expandedSections.social ? 
                <ChevronUp className="w-4 h-4" /> : 
                <ChevronDown className="w-4 h-4" />
              }
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-3">
              {data.socialPresence.platforms.map((platform: PlatformProfile, index) => (
                <div key={index} className="cyber-border rounded-md p-3 bg-primary/5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="font-medium text-sm">{platform.platform}</div>
                      {platform.verified && (
                        <ShieldCheck className="w-3 h-3 text-green-400" />
                      )}
                    </div>
                    <a 
                      href={platform.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {platform.username && (
                    <div className="text-xs text-muted-foreground">@{platform.username}</div>
                  )}
                  {platform.followerCount && (
                    <div className="flex items-center gap-1 text-xs text-primary/60 mt-1">
                      <Users className="w-3 h-3" />
                      {platform.followerCount.toLocaleString()} followers
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  const renderAchievements = () => {
    if (!data.achievements || !data.achievements.length) return null;

    return (
      <Card className="cyber-border">
        <Collapsible 
          open={expandedSections.achievements} 
          onOpenChange={() => toggleSection('achievements')}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:text-primary transition-colors">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Award className="w-5 h-5 text-primary" />
                Achievements ({data.achievements.length})
              </CardTitle>
              {expandedSections.achievements ? 
                <ChevronUp className="w-4 h-4" /> : 
                <ChevronDown className="w-4 h-4" />
              }
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-3">
              {data.achievements.map((achievement: Achievement, index) => (
                <div key={index} className="cyber-border rounded-md p-3 bg-primary/5">
                  <div className="font-medium text-sm">{achievement.title}</div>
                  {achievement.description && (
                    <div className="text-xs text-muted-foreground mt-1">
                      {achievement.description}
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-2">
                    {achievement.date && (
                      <div className="text-xs text-primary/60">
                        {formatDate(achievement.date)}
                      </div>
                    )}
                    {achievement.category && (
                      <Badge variant="outline" className="text-xs">
                        {achievement.category}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  const renderPublications = () => {
    if (!data.publications || !data.publications.length) return null;

    return (
      <Card className="cyber-border">
        <Collapsible 
          open={expandedSections.publications} 
          onOpenChange={() => toggleSection('publications')}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:text-primary transition-colors">
              <CardTitle className="flex items-center gap-2 text-lg">
                <BookOpen className="w-5 h-5 text-primary" />
                Publications ({data.publications.length})
              </CardTitle>
              {expandedSections.publications ? 
                <ChevronUp className="w-4 h-4" /> : 
                <ChevronDown className="w-4 h-4" />
              }
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-3">
              {data.publications.map((publication: Publication, index) => (
                <div key={index} className="cyber-border rounded-md p-3 bg-primary/5">
                  <div className="font-medium text-sm">{publication.title}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Authors: {publication.authors.join(', ')}
                  </div>
                  {publication.journal && (
                    <div className="text-xs text-primary/60">
                      {publication.journal} {publication.year && `(${publication.year})`}
                    </div>
                  )}
                  {publication.url && (
                    <a 
                      href={publication.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors mt-2"
                    >
                      View Publication <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  const renderDataSources = () => {
    if (!data.sources || !data.sources.length) return null;

    return (
      <Card className="cyber-border">
        <Collapsible 
          open={expandedSections.sources} 
          onOpenChange={() => toggleSection('sources')}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:bg-primary/5 rounded p-2 -m-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-primary/60" />
                <CardTitle className="text-lg">Data Sources</CardTitle>
                <Badge variant="outline" className="text-xs">
                  {data.sources.length}
                </Badge>
              </div>
              {expandedSections.sources ? 
                <ChevronUp className="w-4 h-4" /> : 
                <ChevronDown className="w-4 h-4" />
              }
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-3">
              {data.sources.map((source: any, index: number) => (
                <div key={index} className="cyber-border rounded-md p-3 bg-primary/5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm">{source.icon}</span>
                        <a 
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-sm hover:text-primary hover:underline"
                        >
                          {source.name}
                        </a>
                        {source.verified && (
                          <Badge variant="outline" className="text-xs bg-green-50 border-green-200">
                            Verified
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {source.dataPoints} data points • Last updated: {new Date(source.lastUpdated).toLocaleDateString()}
                      </div>
                    </div>
                    <Badge 
                      variant="outline" 
                      className={`text-xs ${
                        source.reliability === 'high' ? 'bg-green-50 border-green-200' :
                        source.reliability === 'medium' ? 'bg-yellow-50 border-yellow-200' :
                        'bg-red-50 border-red-200'
                      }`}
                    >
                      {source.reliability} reliability
                    </Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  const renderTimeline = () => {
    console.log('PersonProfileDisplay renderTimeline - data.timeline:', data.timeline);
    console.log('Timeline length:', data.timeline?.length || 0);
    console.log('Timeline data structure:', data.timeline?.[0]);
    
    // Always show timeline section, even if empty
    const timelineEvents = data.timeline || [];

    const getCategoryColor = (category: TimelineEvent['category']) => {
      switch (category) {
        case 'birth': return 'text-blue-400 border-blue-400';
        case 'education': return 'text-green-400 border-green-400';
        case 'career': return 'text-purple-400 border-purple-400';
        case 'achievement': return 'text-yellow-400 border-yellow-400';
        case 'personal': return 'text-pink-400 border-pink-400';
        case 'milestone': return 'text-orange-400 border-orange-400';
        default: return 'text-gray-400 border-gray-400';
      }
    };

    const getCategoryIcon = (category: TimelineEvent['category']) => {
      switch (category) {
        case 'birth': return '🎂';
        case 'education': return '🎓';
        case 'career': return '💼';
        case 'achievement': return '🏆';
        case 'personal': return '👤';
        case 'milestone': return '🎯';
        default: return '📅';
      }
    };

    const formatTimelineDate = (dateString?: string) => {
      if (!dateString) return 'Unknown';
      try {
        // Handle different date formats
        if (dateString.match(/^\d{4}$/)) {
          return dateString; // Just year
        }
        if (dateString.match(/^\d{4}-\d{2}$/)) {
          const [year, month] = dateString.split('-');
          return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short'
          });
        }
        return new Date(dateString).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      } catch {
        return dateString;
      }
    };

    return (
      <Card className="cyber-border">
        <Collapsible 
          open={expandedSections.timeline} 
          onOpenChange={() => toggleSection('timeline')}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:text-primary transition-colors">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="w-5 h-5 text-primary" />
                Life Timeline ({data.timeline.length} events)
              </CardTitle>
              {expandedSections.timeline ? 
                <ChevronUp className="w-4 h-4" /> : 
                <ChevronDown className="w-4 h-4" />
              }
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-4">
              <div className="relative">
                {/* Timeline line */}
                <div className="absolute left-6 top-0 bottom-0 w-px bg-gradient-to-b from-primary/50 via-primary/30 to-primary/10"></div>
                
                {/* Timeline events */}
                <div className="space-y-6">
                  {timelineEvents.length > 0 ? timelineEvents.map((event, index) => (
                    <div key={index} className="relative flex items-start gap-4">
                      {/* Timeline node */}
                      <div className="relative z-10 flex-shrink-0">
                        <div className={`w-3 h-3 rounded-full border-2 bg-background ${getCategoryColor(event.category)}`}></div>
                      </div>
                      
                      {/* Event content */}
                      <div className="flex-1 min-w-0 pb-4">
                        <div className="cyber-border rounded-md p-4 bg-primary/5">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{getCategoryIcon(event.category)}</span>
                              <div className="font-medium text-sm">{event.title}</div>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Calendar className="w-3 h-3" />
                              {formatTimelineDate(event.date)}
                            </div>
                          </div>
                          
                          {event.description && (
                            <div className="text-sm text-muted-foreground mb-2">
                              {event.description}
                            </div>
                          )}
                          
                          {event.detailedDescription && event.detailedDescription !== event.description && (
                            <div className="text-xs text-muted-foreground/80 mb-2">
                              {event.detailedDescription}
                            </div>
                          )}
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {event.category}
                              </Badge>
                              {event.source && (
                                <Badge variant="secondary" className="text-xs">
                                  <a 
                                    href={event.sourceUrl || '#'} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="hover:underline"
                                    onClick={(e) => {
                                      if (!event.sourceUrl || event.sourceUrl === '#') {
                                        e.preventDefault();
                                      }
                                    }}
                                  >
                                    {event.source}
                                  </a>
                                </Badge>
                              )}
                            </div>
                            
                            {event.confidence && (
                              <div className={`text-xs ${getCredibilityColor(event.confidence)}`}>
                                {Math.round(event.confidence * 100)}% confidence
                              </div>
                            )}
                          </div>
                          
                          {event.relatedCompanies && event.relatedCompanies.length > 0 && (
                            <div className="mt-2 text-xs text-muted-foreground">
                              <span className="font-medium">Related:</span> {event.relatedCompanies.join(', ')}
                            </div>
                          )}
                          
                          {event.impact && (
                            <div className="mt-2 text-xs text-primary/60">
                              <span className="font-medium">Impact:</span> {event.impact}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>Timeline data is being processed...</p>
                      <p className="text-sm mt-2">Please check the browser console for debug information.</p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  const renderProjects = () => {
    if (!data.projects || !data.projects.length) return null;

    return (
      <Card className="cyber-border">
        <Collapsible 
          open={expandedSections.projects} 
          onOpenChange={() => toggleSection('projects')}
        >
          <CardHeader className="pb-3">
            <CollapsibleTrigger className="flex items-center justify-between w-full hover:text-primary transition-colors">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Code className="w-5 h-5 text-primary" />
                Projects ({data.projects.length})
              </CardTitle>
              {expandedSections.projects ? 
                <ChevronUp className="w-4 h-4" /> : 
                <ChevronDown className="w-4 h-4" />
              }
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent>
            <CardContent className="space-y-3">
              {data.projects.map((project: Project, index) => (
                <div key={index} className="cyber-border rounded-md p-3 bg-primary/5">
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-sm">{project.name}</div>
                    {project.url && (
                      <a 
                        href={project.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-primary hover:text-primary/80 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {project.description && (
                    <div className="text-xs text-muted-foreground mt-1">
                      {project.description}
                    </div>
                  )}
                  {project.technologies && project.technologies.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {project.technologies.map((tech, techIndex) => (
                        <Badge key={techIndex} variant="outline" className="text-xs">
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {(project.startDate || project.endDate) && (
                    <div className="text-xs text-primary/60 mt-2">
                      {formatDate(project.startDate)} - {formatDate(project.endDate)}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    );
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {renderPersonalInfo()}
      {renderProfessionalInfo()}
      {renderTimeline()}
      {renderDataSources()}
      {renderSocialPresence()}
      {renderAchievements()}
      {renderPublications()}
      {renderProjects()}
    </div>
  );
};

export default PersonProfileDisplay;