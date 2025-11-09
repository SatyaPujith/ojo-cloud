import { useEffect, useRef, useCallback } from 'react';

interface UseAccessibilityOptions {
  announceChanges?: boolean;
  manageFocus?: boolean;
  trapFocus?: boolean;
}

export const useAccessibility = (options: UseAccessibilityOptions = {}) => {
  const {
    announceChanges = true,
    manageFocus = true,
    trapFocus = false
  } = options;

  const announcementRef = useRef<HTMLDivElement | null>(null);

  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Create or get the live region for announcements
  useEffect(() => {
    if (!announceChanges) return;

    let liveRegion = document.getElementById('accessibility-announcements');
    if (!liveRegion) {
      liveRegion = document.createElement('div');
      liveRegion.id = 'accessibility-announcements';
      liveRegion.setAttribute('aria-live', 'polite');
      liveRegion.setAttribute('aria-atomic', 'true');
      liveRegion.className = 'sr-only';
      document.body.appendChild(liveRegion);
    }
    announcementRef.current = liveRegion as HTMLDivElement;

    return () => {
      // Clean up on unmount if we created it
      const element = document.getElementById('accessibility-announcements');
      if (element && element.children.length === 0) {
        element.remove();
      }
    };
  }, [announceChanges]);

  // Announce messages to screen readers
  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    if (!announceChanges || !announcementRef.current) return;

    announcementRef.current.setAttribute('aria-live', priority);
    announcementRef.current.textContent = message;

    // Clear after a delay to allow for re-announcements of the same message
    setTimeout(() => {
      if (announcementRef.current) {
        announcementRef.current.textContent = '';
      }
    }, 1000);
  }, [announceChanges]);

  // Focus management utilities
  const saveFocus = useCallback(() => {
    if (manageFocus) {
      previousFocusRef.current = document.activeElement as HTMLElement;
    }
  }, [manageFocus]);

  const restoreFocus = useCallback(() => {
    if (manageFocus && previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [manageFocus]);

  const focusElement = useCallback((element: HTMLElement | null, options?: FocusOptions) => {
    if (manageFocus && element) {
      element.focus(options);
    }
  }, [manageFocus]);

  // Focus trap for modals and dialogs
  const setupFocusTrap = useCallback((container: HTMLElement) => {
    if (!trapFocus) return () => {};

    const focusableElements = container.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    container.addEventListener('keydown', handleKeyDown);
    firstElement?.focus();

    return () => {
      container.removeEventListener('keydown', handleKeyDown);
    };
  }, [trapFocus]);

  // Keyboard navigation helpers
  const createKeyboardHandler = useCallback((handlers: Record<string, () => void>) => {
    return (e: KeyboardEvent) => {
      const handler = handlers[e.key];
      if (handler) {
        e.preventDefault();
        handler();
      }
    };
  }, []);

  // Grid navigation helper
  const createGridNavigation = useCallback((
    items: any[],
    currentIndex: number,
    setCurrentIndex: (index: number) => void,
    columns: number = 1
  ) => {
    return {
      ArrowUp: () => {
        const newIndex = Math.max(0, currentIndex - columns);
        setCurrentIndex(newIndex);
      },
      ArrowDown: () => {
        const newIndex = Math.min(items.length - 1, currentIndex + columns);
        setCurrentIndex(newIndex);
      },
      ArrowLeft: () => {
        const newIndex = Math.max(0, currentIndex - 1);
        setCurrentIndex(newIndex);
      },
      ArrowRight: () => {
        const newIndex = Math.min(items.length - 1, currentIndex + 1);
        setCurrentIndex(newIndex);
      },
      Home: () => setCurrentIndex(0),
      End: () => setCurrentIndex(items.length - 1)
    };
  }, []);

  return {
    announce,
    saveFocus,
    restoreFocus,
    focusElement,
    setupFocusTrap,
    createKeyboardHandler,
    createGridNavigation
  };
};

// Hook for managing reduced motion preferences
export const useReducedMotion = () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return prefersReducedMotion;
};

// Hook for managing high contrast preferences
export const useHighContrast = () => {
  const prefersHighContrast = window.matchMedia('(prefers-contrast: high)').matches;
  return prefersHighContrast;
};

// Hook for screen reader detection
export const useScreenReader = () => {
  // This is a basic detection - in practice, you might want more sophisticated detection
  const isScreenReader = window.navigator.userAgent.includes('NVDA') || 
                         window.navigator.userAgent.includes('JAWS') ||
                         window.speechSynthesis?.getVoices().length > 0;
  return isScreenReader;
};