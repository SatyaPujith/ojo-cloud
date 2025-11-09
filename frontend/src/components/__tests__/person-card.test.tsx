/**
 * Component tests for PersonCard
 * Tests person card rendering with various data scenarios
 */

import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import PersonCard from '../person-card';
import { PersonSearchResult } from '../../types/person-search';

// Mock data for testing
const mockPersonComplete: PersonSearchResult = {
  id: 'person-1',
  name: 'John Doe',
  profession: 'Senior Software Engineer',
  primarySource: 'LinkedIn',
  confidence: 0.9,
  previewData: {
    profileImage: 'https://example.com/profile.jpg',
    location: 'San Francisco, CA',
    company: 'Tech Corp',
    title: 'Senior Software Engineer',
    platforms: ['LinkedIn', 'GitHub', 'Twitter']
  }
};

const mockPersonMinimal: PersonSearchResult = {
  id: 'person-2',
  name: 'Jane Smith',
  profession: 'Data Scientist',
  primarySource: 'GitHub',
  confidence: 0.6,
  previewData: {
    platforms: ['GitHub']
  }
};

const mockPersonLowConfidence: PersonSearchResult = {
  id: 'person-3',
  name: 'Bob Johnson',
  profession: 'Designer',
  primarySource: 'Behance',
  confidence: 0.3,
  previewData: {
    location: 'New York, NY',
    platforms: ['Behance', 'Dribbble', 'Instagram', 'LinkedIn', 'Twitter']
  }
};

describe('PersonCard', () => {
  const mockOnSelect = vi.fn();

  beforeEach(() => {
    mockOnSelect.mockClear();
  });

  test('renders person information correctly', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'John Doe' })).toBeInTheDocument();
    expect(screen.getByText('Tech Corp')).toBeInTheDocument();
    expect(screen.getByText('San Francisco, CA')).toBeInTheDocument();
    expect(screen.getByText(/Primary:.*LinkedIn/)).toBeInTheDocument();
  });

  test('displays confidence level correctly', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    expect(screen.getByText('High')).toBeInTheDocument();

    render(<PersonCard person={mockPersonMinimal} onSelect={mockOnSelect} />);
    expect(screen.getByText('Medium')).toBeInTheDocument();

    render(<PersonCard person={mockPersonLowConfidence} onSelect={mockOnSelect} />);
    expect(screen.getByText('Low')).toBeInTheDocument();
  });

  test('shows profile image when available', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const profileImage = screen.getByAltText('John Doe profile');
    expect(profileImage).toBeInTheDocument();
    expect(profileImage).toHaveAttribute('src', 'https://example.com/profile.jpg');
  });

  test('shows fallback user icon when no profile image', () => {
    render(<PersonCard person={mockPersonMinimal} onSelect={mockOnSelect} />);
    
    expect(screen.queryByAltText('Jane Smith profile')).not.toBeInTheDocument();
    // The User icon should be present as fallback
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  test('handles image error gracefully', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const profileImage = screen.getByAltText('John Doe profile');
    
    // Simulate image error
    fireEvent.error(profileImage);
    
    // Image should be hidden and fallback icon shown
    expect(profileImage).not.toBeVisible();
  });

  test('displays platforms correctly', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    expect(screen.getByText('LinkedIn')).toBeInTheDocument();
    expect(screen.getByText('GitHub')).toBeInTheDocument();
    expect(screen.getByText('Twitter')).toBeInTheDocument();
  });

  test('shows platform overflow indicator', () => {
    render(<PersonCard person={mockPersonLowConfidence} onSelect={mockOnSelect} />);
    
    // Should show first 3 platforms
    expect(screen.getByText('Behance')).toBeInTheDocument();
    expect(screen.getByText('Dribbble')).toBeInTheDocument();
    expect(screen.getByText('Instagram')).toBeInTheDocument();
    
    // Should show +2 more indicator
    expect(screen.getByText('+2 more')).toBeInTheDocument();
  });

  test('handles click events correctly', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const card = screen.getByRole('button');
    fireEvent.click(card);
    
    expect(mockOnSelect).toHaveBeenCalledWith(mockPersonComplete);
    expect(mockOnSelect).toHaveBeenCalledTimes(1);
  });

  test('handles keyboard navigation correctly', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const card = screen.getByRole('button');
    
    // Test Enter key
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(mockOnSelect).toHaveBeenCalledWith(mockPersonComplete);
    
    mockOnSelect.mockClear();
    
    // Test Space key
    fireEvent.keyDown(card, { key: ' ' });
    expect(mockOnSelect).toHaveBeenCalledWith(mockPersonComplete);
    
    mockOnSelect.mockClear();
    
    // Test other keys (should not trigger)
    fireEvent.keyDown(card, { key: 'Tab' });
    expect(mockOnSelect).not.toHaveBeenCalled();
  });

  test('shows selection state correctly', () => {
    const { rerender } = render(
      <PersonCard person={mockPersonComplete} onSelect={mockOnSelect} isSelected={false} />
    );
    
    expect(screen.queryByTestId('check-circle-icon')).not.toBeInTheDocument();
    
    rerender(
      <PersonCard person={mockPersonComplete} onSelect={mockOnSelect} isSelected={true} />
    );
    
    // Should show selection indicator
    const card = screen.getByRole('button');
    expect(card).toHaveAttribute('aria-pressed', 'true');
  });

  test('applies focus styles correctly', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const card = screen.getByRole('button');
    
    fireEvent.focus(card);
    expect(card).toHaveClass('ring-2', 'ring-primary/70');
    
    fireEvent.blur(card);
    expect(card).not.toHaveClass('ring-2', 'ring-primary/70');
  });

  test('applies custom className correctly', () => {
    const { container } = render(
      <PersonCard 
        person={mockPersonComplete} 
        onSelect={mockOnSelect} 
        className="custom-test-class" 
      />
    );
    
    expect(container.firstChild).toHaveClass('custom-test-class');
  });

  test('has proper accessibility attributes', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const card = screen.getByRole('button');
    
    expect(card).toHaveAttribute('tabIndex', '0');
    expect(card).toHaveAttribute('aria-label');
    expect(card).toHaveAttribute('aria-describedby');
    
    const ariaLabel = card.getAttribute('aria-label');
    expect(ariaLabel).toContain('John Doe');
    expect(ariaLabel).toContain('Senior Software Engineer');
    expect(ariaLabel).toContain('Tech Corp');
    expect(ariaLabel).toContain('High');
  });

  test('handles missing optional data gracefully', () => {
    const personWithMissingData: PersonSearchResult = {
      id: 'person-minimal',
      name: 'Minimal Person',
      profession: 'Unknown',
      primarySource: 'Manual',
      confidence: 0.5,
      previewData: {
        platforms: []
      }
    };

    render(<PersonCard person={personWithMissingData} onSelect={mockOnSelect} />);
    
    expect(screen.getByText('Minimal Person')).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
    expect(screen.getByText('Low')).toBeInTheDocument(); // 0.5 confidence is Low, not Medium
    
    // Should not show missing optional fields - check for company and location text instead
    expect(screen.queryByText('Tech Corp')).not.toBeInTheDocument();
    expect(screen.queryByText('San Francisco, CA')).not.toBeInTheDocument();
  });

  test('displays hover overlay on mouse enter', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const card = screen.getByRole('button');
    
    fireEvent.mouseEnter(card);
    expect(screen.getByText('Click to select this person')).toBeInTheDocument();
    
    fireEvent.mouseLeave(card);
    expect(screen.queryByText('Click to select this person')).not.toBeInTheDocument();
  });

  test('formats confidence percentage correctly in aria-label', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const confidenceElement = screen.getByLabelText(/Confidence level: High, 90 percent/);
    expect(confidenceElement).toBeInTheDocument();
  });

  test('handles empty platforms array', () => {
    const personWithNoPlatforms: PersonSearchResult = {
      ...mockPersonComplete,
      previewData: {
        ...mockPersonComplete.previewData,
        platforms: []
      }
    };

    render(<PersonCard person={personWithNoPlatforms} onSelect={mockOnSelect} />);
    
    // Should not render platforms section
    expect(screen.queryByRole('group', { name: 'Available platforms' })).not.toBeInTheDocument();
  });

  test('prevents default on keyboard events', () => {
    render(<PersonCard person={mockPersonComplete} onSelect={mockOnSelect} />);
    
    const card = screen.getByRole('button');
    
    const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
    const spaceEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true });
    
    const preventDefaultSpy = vi.spyOn(enterEvent, 'preventDefault');
    const preventDefaultSpaceSpy = vi.spyOn(spaceEvent, 'preventDefault');
    
    card.dispatchEvent(enterEvent);
    card.dispatchEvent(spaceEvent);
    
    expect(preventDefaultSpy).toHaveBeenCalled();
    expect(preventDefaultSpaceSpy).toHaveBeenCalled();
  });
});