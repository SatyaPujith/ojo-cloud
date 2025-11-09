import React, { useEffect, useRef } from 'react';
import { CheckCircle, X, User, ExternalLink } from 'lucide-react';
import { PersonSearchResult } from '../types/person-search';
import { useAccessibility } from '../hooks/useAccessibility';

interface ConfirmationDialogProps {
  person: PersonSearchResult;
  onConfirm: () => void;
  onCancel: () => void;
  isOpen: boolean;
  isLoading?: boolean;
  progressMessage?: string;
}

const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  person,
  onConfirm,
  onCancel,
  isOpen,
  isLoading = false,
  progressMessage = ''
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const { announce, saveFocus, restoreFocus, setupFocusTrap } = useAccessibility({
    announceChanges: true,
    manageFocus: true,
    trapFocus: true
  });

  // Focus management and announcements
  useEffect(() => {
    if (isOpen) {
      saveFocus();
      announce(`Confirmation dialog opened for ${person.name}`, 'assertive');
      
      if (dialogRef.current) {
        const cleanup = setupFocusTrap(dialogRef.current);
        return cleanup;
      }
    } else {
      restoreFocus();
    }
  }, [isOpen, person.name, saveFocus, restoreFocus, setupFocusTrap, announce]);

  // Handle keyboard interactions
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'Escape':
          if (!isLoading) {
            onCancel();
          }
          break;
        case 'Enter':
          if (document.activeElement === confirmButtonRef.current) {
            onConfirm();
          }
          break;
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      // Prevent body scroll
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onCancel, onConfirm, isLoading]);

  // Handle click outside
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onCancel();
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialog-title"
      aria-describedby="dialog-description"
    >
      <div 
        ref={dialogRef}
        className="w-full max-w-md cyber-border rounded-lg bg-background p-6 shadow-2xl animate-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 cyber-border rounded-lg flex items-center justify-center neon-glow">
              <CheckCircle className="w-5 h-5 text-primary neon-text" />
            </div>
            <h2 
              id="dialog-title"
              className="text-lg font-semibold text-primary terminal-font"
            >
              CONFIRM_SELECTION
            </h2>
          </div>
          
          <button
            onClick={onCancel}
            className="p-1 hover:bg-primary/10 rounded-sm transition-colors duration-200"
            aria-label="Close dialog"
            disabled={isLoading}
          >
            <X className="w-5 h-5 text-muted-foreground hover:text-foreground" />
          </button>
        </div>

        {/* Person Summary */}
        <div 
          id="dialog-description"
          className="mb-6"
        >
          <div className="flex items-start gap-4 p-4 cyber-border rounded-lg bg-primary/5">
            {/* Profile Image */}
            <div className="shrink-0">
              <div className="w-12 h-12 cyber-border rounded-lg overflow-hidden bg-primary/10 flex items-center justify-center">
                {person.previewData.profileImage ? (
                  <img
                    src={person.previewData.profileImage}
                    alt={`${person.name} profile`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-6 h-6 text-primary/60" />
                )}
              </div>
            </div>

            {/* Person Details */}
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-semibold text-foreground terminal-font mb-1">
                {person.name}
              </h3>
              <p className="text-sm text-primary terminal-font mb-2">
                {person.profession}
              </p>
              
              {/* Additional Info */}
              <div className="space-y-1">
                {person.previewData.company && (
                  <div className="text-xs text-muted-foreground">
                    Company: {person.previewData.company}
                  </div>
                )}
                {person.previewData.location && (
                  <div className="text-xs text-muted-foreground">
                    Location: {person.previewData.location}
                  </div>
                )}
              </div>

              {/* Platforms */}
              {person.previewData.platforms.length > 0 && (
                <div className="mt-2">
                  <div className="flex flex-wrap gap-1">
                    {person.previewData.platforms.slice(0, 2).map((platform, index) => (
                      <span
                        key={index}
                        className="px-2 py-0.5 text-xs cyber-border rounded-sm text-primary/80 terminal-font"
                      >
                        {platform}
                      </span>
                    ))}
                    {person.previewData.platforms.length > 2 && (
                      <span className="px-2 py-0.5 text-xs text-muted-foreground terminal-font">
                        +{person.previewData.platforms.length - 2}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Confidence and Source */}
          <div className="mt-4 flex items-center justify-between text-xs terminal-font">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Confidence:</span>
              <span className={`
                ${person.confidence >= 0.8 ? 'text-green-400' : 
                  person.confidence >= 0.6 ? 'text-yellow-400' : 'text-red-400'}
              `}>
                {Math.round(person.confidence * 100)}%
              </span>
            </div>
            
            <div className="flex items-center gap-1 text-muted-foreground">
              <ExternalLink className="w-3 h-3" />
              <span>{person.primarySource}</span>
            </div>
          </div>
        </div>

        {/* Warning/Progress Message */}
        <div className="mb-6 p-3 cyber-border rounded-lg bg-yellow-400/10 border-yellow-400/30">
          {isLoading && progressMessage ? (
            <>
              <p className="text-xs text-blue-400 terminal-font">
                🔄 WIKIPEDIA_FIRST_STRATEGY_ACTIVE
              </p>
              <p className="text-xs text-muted-foreground terminal-font mt-1">
                {progressMessage}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs text-yellow-400 terminal-font">
                ⚠ NEURAL_DATA_FETCH_INITIATED
              </p>
              <p className="text-xs text-muted-foreground terminal-font mt-1">
                This will use Wikipedia-first strategy for comprehensive data. Process may take 30-60 seconds.
              </p>
            </>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="flex-1 px-4 py-2 cyber-border rounded-md text-sm terminal-font hover:bg-primary/5 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            CANCEL
          </button>
          
          <button
            ref={confirmButtonRef}
            onClick={onConfirm}
            disabled={isLoading}
            className="flex-1 px-4 py-2 cyber-border rounded-md text-sm terminal-font bg-primary/10 hover:neon-glow transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-primary/20 border-t-primary rounded-sm animate-spin"></div>
                <span>PROCESSING</span>
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                <span>CONFIRM & FETCH</span>
              </>
            )}
          </button>
        </div>

        {/* Keyboard Shortcuts */}
        <div className="mt-4 pt-4 border-t border-primary/20">
          <p className="text-xs text-muted-foreground terminal-font text-center">
            Press Enter to confirm • Escape to cancel
          </p>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationDialog;