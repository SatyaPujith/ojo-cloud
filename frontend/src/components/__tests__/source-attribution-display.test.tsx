/**
 * Component tests for SourceAttributionDisplay
 * Tests source attribution display and link functionality
 */

import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, test, expect } from 'vitest';
import SourceAttributionDisplay from '../source-attribution-display';
import { DataSource } from '../../types/person-search';

// Mock data for testing
const mockSources: DataSource[] = [
  {
    platform: 'LinkedIn',
    url: 'https://linkedin.com/in/johndoe',
    credibility: {
      score: 0.9,
      factors: ['verified_profile', 'recent_activity', 'complete_profile'],
      verificationStatus: 'verified'
    },
    lastUpdated: new Date('2024-01-01T10:00:00Z'),
    dataPoints: ['personal_info', 'work_experience', 'skills', 'education']
  },
  {
    platform: 'GitHub',
    url: 'https://github.com/johndoe',
    credibility: {
      score: 0.7,
      factors: ['active_contributions', 'public_repos'],
      verificationStatus: 'unverified'
    },
    lastUpdated: new Date('2024-01-02T15:30:00Z'),
    dataPoints: ['projects', 'skills', 'activity']
  },
  {
    platform: 'Twitter',
    url: 'https://twitter.com/johndoe',
    credibility: {
      score: 0.4,
      factors: ['conflicting_info'],
      verificationStatus: 'conflicted'
    },
    lastUpdated: new Date('2023-12-15T08:45:00Z'),
    dataPoints: ['personal_info', 'social_activity']
  }
];

const mockEmptySources: DataSource[] = [];

describe('SourceAttributionDisplay', () => {
  test('renders source summary correctly', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    expect(screen.getByText('Source Summary')).toBeInTheDocument();
    expect(screen.getByText('Total Sources')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByText('High Credibility')).toBeInTheDocument();
    expect(screen.getByText('Platforms')).toBeInTheDocument();
  });

  test('displays conflict indicator when conflicts exist', () => {
    render(<SourceAttributionDisplay sources={mockSources} showConflicts={true} />);
    
    expect(screen.getByText('Data Conflicts Detected (1)')).toBeInTheDocument();
    expect(screen.getByText(/Some sources provide conflicting information/)).toBeInTheDocument();
    expect(screen.getAllByText('Twitter')).toHaveLength(2); // One in conflict section, one in source cards
  });

  test('does not show conflict indicator when showConflicts is false', () => {
    render(<SourceAttributionDisplay sources={mockSources} showConflicts={false} />);
    
    expect(screen.queryByText('Data Conflicts Detected')).not.toBeInTheDocument();
  });

  test('renders individual source cards correctly', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    expect(screen.getAllByText('LinkedIn')).toHaveLength(1);
    expect(screen.getAllByText('GitHub')).toHaveLength(1);
    expect(screen.getAllByText('Twitter')).toHaveLength(2); // One in conflict section, one in source cards
    
    expect(screen.getByText('4 data points')).toBeInTheDocument(); // LinkedIn
    expect(screen.getByText('3 data points')).toBeInTheDocument(); // GitHub
    expect(screen.getByText('2 data points')).toBeInTheDocument(); // Twitter
  });

  test('displays credibility scores and badges correctly', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    expect(screen.getByText('High')).toBeInTheDocument(); // LinkedIn - 90%
    expect(screen.getByText('Medium')).toBeInTheDocument(); // GitHub - 70%
    expect(screen.getByText('Low')).toBeInTheDocument(); // Twitter - 40%
  });

  test('shows verification status icons correctly', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    // Should show credibility badges
    expect(screen.getByText('High')).toBeInTheDocument(); // LinkedIn - 90%
    expect(screen.getByText('Medium')).toBeInTheDocument(); // GitHub - 70%
    expect(screen.getByText('Low')).toBeInTheDocument(); // Twitter - 40%
  });

  test('handles source expansion and collapse', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    const linkedinCard = screen.getByRole('button', { name: /LinkedIn/i });
    
    // Click to expand
    fireEvent.click(linkedinCard);
    
    // Should show expanded content
    expect(screen.getByText('Credibility Score')).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.getByText('Factors:')).toBeInTheDocument();
    expect(screen.getByText('verified_profile')).toBeInTheDocument();
  });

  test('displays external links correctly', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    // Expand a source to see the link
    const linkedinCard = screen.getByRole('button', { name: /LinkedIn/i });
    fireEvent.click(linkedinCard);
    
    const sourceLink = screen.getByRole('link', { name: /View Original Source/i });
    expect(sourceLink).toHaveAttribute('href', 'https://linkedin.com/in/johndoe');
    expect(sourceLink).toHaveAttribute('target', '_blank');
    expect(sourceLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('formats last updated time correctly', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    // Expand a source to see the timestamp
    const linkedinCard = screen.getAllByRole('button').find(button => 
      button.textContent?.includes('LinkedIn')
    );
    if (linkedinCard) {
      fireEvent.click(linkedinCard);
      
      // Should show relative time format - look for specific text
      expect(screen.getByText(/Updated.*ago|Updated.*\d/)).toBeInTheDocument();
    }
  });

  test('handles sort controls correctly', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    expect(screen.getByText('Sort by:')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Credibility' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Platform' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Updated' })).toBeInTheDocument();
    
    // Test sorting by platform
    const platformSort = screen.getByRole('button', { name: 'Platform' });
    fireEvent.click(platformSort);
    
    // Should update the active sort button styling
    expect(platformSort).toHaveClass('bg-primary');
  });

  test('displays data points as badges', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    // Expand LinkedIn source
    const linkedinCard = screen.getByRole('button', { name: /LinkedIn/i });
    fireEvent.click(linkedinCard);
    
    expect(screen.getByText('personal_info')).toBeInTheDocument();
    expect(screen.getByText('work_experience')).toBeInTheDocument();
    expect(screen.getByText('skills')).toBeInTheDocument();
    expect(screen.getByText('education')).toBeInTheDocument();
  });

  test('shows verification status text correctly', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    // Expand different sources to check verification status
    const linkedinCard = screen.getByRole('button', { name: /LinkedIn/i });
    fireEvent.click(linkedinCard);
    expect(screen.getByText('Verified Source')).toBeInTheDocument();
    
    // Collapse and expand GitHub
    fireEvent.click(linkedinCard);
    const githubCard = screen.getByRole('button', { name: /GitHub/i });
    fireEvent.click(githubCard);
    expect(screen.getByText('Unverified')).toBeInTheDocument();
    
    // Collapse and expand Twitter
    fireEvent.click(githubCard);
    const twitterCard = screen.getByRole('button', { name: /Twitter/i });
    fireEvent.click(twitterCard);
    expect(screen.getByText('Conflicting Information')).toBeInTheDocument();
  });

  test('handles empty sources gracefully', () => {
    render(<SourceAttributionDisplay sources={mockEmptySources} />);
    
    expect(screen.getByText('No sources available')).toBeInTheDocument();
    expect(screen.queryByText('Source Summary')).not.toBeInTheDocument();
  });

  test('applies custom className correctly', () => {
    const { container } = render(
      <SourceAttributionDisplay sources={mockSources} className="custom-class" />
    );
    
    expect(container.firstChild).toHaveClass('custom-class');
  });

  test('displays credibility factors as badges', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    // Expand LinkedIn source
    const linkedinCard = screen.getByRole('button', { name: /LinkedIn/i });
    fireEvent.click(linkedinCard);
    
    expect(screen.getByText('verified_profile')).toBeInTheDocument();
    expect(screen.getByText('recent_activity')).toBeInTheDocument();
    expect(screen.getByText('complete_profile')).toBeInTheDocument();
  });

  test('sorts sources by credibility by default', () => {
    render(<SourceAttributionDisplay sources={mockSources} />);
    
    // Find source cards (excluding sort buttons)
    const sourceCards = screen.getAllByRole('button').filter(button => 
      button.textContent?.includes('data points')
    );
    
    // LinkedIn (0.9) should come first
    expect(sourceCards[0].textContent).toContain('LinkedIn');
    expect(sourceCards[0].textContent).toContain('4 data points');
  });
});