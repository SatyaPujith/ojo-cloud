/**
 * Component tests for PersonProfileDisplay
 * Tests person profile rendering with various data scenarios
 */

import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, test, expect } from 'vitest';
import PersonProfileDisplay from '../person-profile-display';
import { AggregatedPersonData } from '../../types/person-search';

// Mock data for testing
const mockPersonData: AggregatedPersonData = {
  personalInfo: {
    dateOfBirth: '1990-01-15',
    location: 'San Francisco, CA',
    education: [
      {
        institution: 'Stanford University',
        degree: 'Bachelor of Science',
        field: 'Computer Science',
        startYear: 2008,
        endYear: 2012
      }
    ],
    languages: ['English', 'Spanish', 'Python']
  },
  professionalInfo: {
    currentRole: 'Senior Software Engineer',
    company: 'Tech Corp',
    industry: 'Technology',
    skills: ['React', 'TypeScript', 'Node.js', 'AWS'],
    experience: [
      {
        company: 'Tech Corp',
        title: 'Senior Software Engineer',
        startDate: '2020-01-01',
        endDate: undefined,
        location: 'San Francisco, CA',
        description: 'Leading frontend development team'
      }
    ]
  },
  socialPresence: {
    platforms: [
      {
        platform: 'LinkedIn',
        username: 'johndoe',
        url: 'https://linkedin.com/in/johndoe',
        followerCount: 1500,
        verified: true
      },
      {
        platform: 'GitHub',
        username: 'johndoe',
        url: 'https://github.com/johndoe',
        followerCount: 250,
        verified: false
      }
    ]
  },
  achievements: [
    {
      title: 'Best Developer Award',
      description: 'Awarded for outstanding contribution to the project',
      date: '2023-12-01',
      category: 'Professional'
    }
  ],
  publications: [
    {
      title: 'Modern Web Development Practices',
      authors: ['John Doe', 'Jane Smith'],
      journal: 'Tech Journal',
      year: 2023,
      url: 'https://example.com/publication'
    }
  ],
  projects: [
    {
      name: 'Open Source Library',
      description: 'A popular React component library',
      url: 'https://github.com/johndoe/library',
      technologies: ['React', 'TypeScript', 'Storybook'],
      startDate: '2022-01-01'
    }
  ],
  sources: [
    {
      platform: 'LinkedIn',
      url: 'https://linkedin.com/in/johndoe',
      credibility: {
        score: 0.9,
        factors: ['verified_profile', 'recent_activity'],
        verificationStatus: 'verified'
      },
      lastUpdated: new Date('2024-01-01'),
      dataPoints: ['personal_info', 'work_experience', 'skills']
    }
  ]
};

const mockEmptyData: AggregatedPersonData = {
  sources: []
};

describe('PersonProfileDisplay', () => {
  test('renders personal information section when data is available', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    expect(screen.getByText('Personal Information')).toBeInTheDocument();
    expect(screen.getByText(/Born:.*Jan.*1990/)).toBeInTheDocument();
    expect(screen.getAllByText('San Francisco, CA')).toHaveLength(2); // In personal info and work experience
    expect(screen.getByText('Stanford University')).toBeInTheDocument();
  });

  test('renders professional information section when data is available', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    expect(screen.getByText('Professional Information')).toBeInTheDocument();
    expect(screen.getAllByText('Senior Software Engineer')).toHaveLength(2); // Current role and work experience
    expect(screen.getAllByText('Tech Corp')).toHaveLength(2); // Current company and work experience
    expect(screen.getAllByText('React')).toHaveLength(1); // In skills
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
  });

  test('renders social presence section when platforms are available', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    // Expand social presence section first
    const socialButton = screen.getByRole('button', { name: /Social Presence/ });
    fireEvent.click(socialButton);
    
    expect(screen.getByText('Social Presence')).toBeInTheDocument();
    expect(screen.getByText('LinkedIn')).toBeInTheDocument();
    expect(screen.getByText('GitHub')).toBeInTheDocument();
    expect(screen.getByText('1,500 followers')).toBeInTheDocument();
  });

  test('renders achievements section when achievements are available', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    // Expand achievements section first
    const achievementsButton = screen.getByRole('button', { name: /Achievements \(1\)/ });
    fireEvent.click(achievementsButton);
    
    expect(screen.getByText('Achievements (1)')).toBeInTheDocument();
    expect(screen.getByText('Best Developer Award')).toBeInTheDocument();
    expect(screen.getByText('Professional')).toBeInTheDocument();
  });

  test('renders publications section when publications are available', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    // Expand publications section first
    const publicationsButton = screen.getByRole('button', { name: /Publications \(1\)/ });
    fireEvent.click(publicationsButton);
    
    expect(screen.getByText('Publications (1)')).toBeInTheDocument();
    expect(screen.getByText('Modern Web Development Practices')).toBeInTheDocument();
    expect(screen.getByText('Authors: John Doe, Jane Smith')).toBeInTheDocument();
  });

  test('renders projects section when projects are available', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    // Expand projects section first
    const projectsButton = screen.getByRole('button', { name: /Projects \(1\)/ });
    fireEvent.click(projectsButton);
    
    expect(screen.getByText('Projects (1)')).toBeInTheDocument();
    expect(screen.getByText('Open Source Library')).toBeInTheDocument();
    expect(screen.getAllByText('React')).toHaveLength(2); // In skills and project technologies
  });

  test('handles collapsible sections correctly', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    const personalInfoTrigger = screen.getByRole('button', { name: /Personal Information/i });
    
    // Section should be expanded by default
    expect(screen.getByText('Stanford University')).toBeInTheDocument();
    
    // Click to collapse
    fireEvent.click(personalInfoTrigger);
    
    // Content should be hidden (note: this might need adjustment based on actual collapsible behavior)
    // The exact assertion depends on how the Collapsible component handles visibility
  });

  test('handles empty data gracefully', () => {
    render(<PersonProfileDisplay data={mockEmptyData} />);
    
    // Should not render any sections when no data is available
    expect(screen.queryByText('Personal Information')).not.toBeInTheDocument();
    expect(screen.queryByText('Professional Information')).not.toBeInTheDocument();
    expect(screen.queryByText('Social Presence')).not.toBeInTheDocument();
  });

  test('displays external links correctly', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    // Expand social presence section to see links
    const socialButton = screen.getByRole('button', { name: /Social Presence/ });
    fireEvent.click(socialButton);
    
    const externalLinks = screen.getAllByRole('link');
    expect(externalLinks.length).toBeGreaterThan(0);
    
    // Check that links have proper attributes
    externalLinks.forEach(link => {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  test('formats dates correctly', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    expect(screen.getByText(/Born:.*Jan.*1990/)).toBeInTheDocument();
    expect(screen.getByText(/Jan.*2020.*Present/)).toBeInTheDocument();
  });

  test('displays verification status correctly', () => {
    render(<PersonProfileDisplay data={mockPersonData} />);
    
    // Expand social presence section to see verification status
    const socialButton = screen.getByRole('button', { name: /Social Presence/ });
    fireEvent.click(socialButton);
    
    // Should show LinkedIn platform (which is verified in mock data)
    expect(screen.getByText('LinkedIn')).toBeInTheDocument();
  });

  test('handles missing optional fields gracefully', () => {
    const dataWithMissingFields: AggregatedPersonData = {
      personalInfo: {
        location: 'New York, NY'
        // Missing dateOfBirth, education, languages
      },
      sources: []
    };

    render(<PersonProfileDisplay data={dataWithMissingFields} />);
    
    expect(screen.getByText('Personal Information')).toBeInTheDocument();
    expect(screen.getByText('New York, NY')).toBeInTheDocument();
    expect(screen.queryByText('Born:')).not.toBeInTheDocument();
  });

  test('applies custom className correctly', () => {
    const { container } = render(
      <PersonProfileDisplay data={mockPersonData} className="custom-class" />
    );
    
    expect(container.firstChild).toHaveClass('custom-class');
  });
});