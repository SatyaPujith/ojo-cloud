import React, { useState } from 'react';

interface PersonConfirmationProps {
  personId: string;
  personName: string;
  onComplete: (data: any) => void;
  onError: (error: string) => void;
}

interface ProgressState {
  isLoading: boolean;
  currentMessage: string;
  completed: number;
  total: number;
}

export const PersonConfirmationWithLoading: React.FC<PersonConfirmationProps> = ({
  personId,
  personName,
  onComplete,
  onError
}) => {
  const [progress, setProgress] = useState<ProgressState>({
    isLoading: false,
    currentMessage: '',
    completed: 0,
    total: 0
  });

  const confirmPerson = async () => {
    try {
      setProgress({
        isLoading: true,
        currentMessage: 'Initializing...',
        completed: 0,
        total: 5
      });

      // Step 1: Start data aggregation
      const startResponse = await fetch('/api/fetch/person-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personId,
          personName,
          sources: []
        })
      });

      if (!startResponse.ok) {
        throw new Error('Failed to start data aggregation');
      }

      const startData = await startResponse.json();
      const sessionId = startResponse.headers.get('X-Session-Id');

      if (!sessionId) {
        throw new Error('No session ID received');
      }

      // Update initial progress
      setProgress(prev => ({
        ...prev,
        currentMessage: startData.progress?.currentSource || 'Starting...',
        completed: startData.progress?.completed || 0,
        total: startData.progress?.total || 5
      }));

      // Step 2: Poll for progress updates
      let completed = false;
      let pollCount = 0;
      const maxPolls = 60; // Maximum 60 polls (1 minute)

      while (!completed && pollCount < maxPolls) {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
        pollCount++;

        const progressResponse = await fetch(`/api/fetch/person-data?sessionId=${sessionId}`);

        if (!progressResponse.ok) {
          throw new Error('Failed to get progress');
        }

        const progressData = await progressResponse.json();

        if (progressData.success) {
          if (progressData.data) {
            // Completed!
            setProgress(prev => ({
              ...prev,
              isLoading: false,
              currentMessage: 'Complete!',
              completed: prev.total
            }));
            
            onComplete(progressData.data);
            completed = true;
          } else if (progressData.progress) {
            // Update progress
            setProgress(prev => ({
              ...prev,
              currentMessage: progressData.progress.currentSource || 'Processing...',
              completed: progressData.progress.completed || prev.completed,
              total: progressData.progress.total || prev.total
            }));
          }
        } else {
          throw new Error(progressData.error?.message || 'Unknown error');
        }
      }

      if (!completed) {
        throw new Error('Request timeout');
      }

    } catch (error) {
      setProgress(prev => ({
        ...prev,
        isLoading: false,
        currentMessage: 'Error occurred'
      }));
      
      onError(error instanceof Error ? error.message : 'Unknown error');
    }
  };

  const getLoadingIcon = (message: string) => {
    if (message.includes('Wikipedia')) return '📚';
    if (message.includes('AI') || message.includes('Analyzing')) return '🤖';
    if (message.includes('timeline') || message.includes('Generating')) return '⚡';
    if (message.includes('Complete')) return '✅';
    return '🔄';
  };

  const getProgressPercentage = () => {
    if (progress.total === 0) return 0;
    return Math.round((progress.completed / progress.total) * 100);
  };

  return (
    <div className="person-confirmation">
      <div className="person-info">
        <h3>{personName}</h3>
        <p>ID: {personId}</p>
      </div>

      {!progress.isLoading ? (
        <button 
          onClick={confirmPerson}
          className="confirm-button"
        >
          Confirm & Get Full Profile
        </button>
      ) : (
        <div className="loading-container">
          <div className="loading-header">
            <div className="loading-spinner"></div>
            <h4>Processing {personName}...</h4>
          </div>
          
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ width: `${getProgressPercentage()}%` }}
            ></div>
          </div>
          
          <div className="progress-info">
            <span className="progress-icon">{getLoadingIcon(progress.currentMessage)}</span>
            <span className="progress-message">{progress.currentMessage}</span>
            <span className="progress-count">
              {progress.completed}/{progress.total}
            </span>
          </div>
          
          <div className="loading-stages">
            <div className={`stage ${progress.currentMessage.includes('Wikipedia') ? 'active' : ''}`}>
              📚 Wikipedia Search
            </div>
            <div className={`stage ${progress.currentMessage.includes('AI') ? 'active' : ''}`}>
              🤖 AI Analysis
            </div>
            <div className={`stage ${progress.currentMessage.includes('timeline') ? 'active' : ''}`}>
              ⚡ Timeline Generation
            </div>
            <div className={`stage ${progress.currentMessage.includes('Complete') ? 'active' : ''}`}>
              ✅ Complete
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .person-confirmation {
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 20px;
          margin: 10px 0;
          background: white;
        }

        .person-info h3 {
          margin: 0 0 5px 0;
          color: #333;
        }

        .person-info p {
          margin: 0;
          color: #666;
          font-size: 0.9em;
        }

        .confirm-button {
          background: #007bff;
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 6px;
          cursor: pointer;
          font-size: 16px;
          margin-top: 15px;
        }

        .confirm-button:hover {
          background: #0056b3;
        }

        .loading-container {
          margin-top: 15px;
        }

        .loading-header {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 15px;
        }

        .loading-spinner {
          width: 20px;
          height: 20px;
          border: 2px solid #f3f3f3;
          border-top: 2px solid #007bff;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .loading-header h4 {
          margin: 0;
          color: #333;
        }

        .progress-bar {
          width: 100%;
          height: 8px;
          background: #f0f0f0;
          border-radius: 4px;
          overflow: hidden;
          margin-bottom: 10px;
        }

        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #007bff, #28a745);
          transition: width 0.3s ease;
        }

        .progress-info {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 15px;
          font-size: 14px;
        }

        .progress-icon {
          font-size: 18px;
        }

        .progress-message {
          flex: 1;
          color: #333;
        }

        .progress-count {
          color: #666;
          font-weight: bold;
        }

        .loading-stages {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .stage {
          padding: 6px 12px;
          border-radius: 20px;
          background: #f8f9fa;
          color: #666;
          font-size: 12px;
          transition: all 0.3s ease;
        }

        .stage.active {
          background: #007bff;
          color: white;
          transform: scale(1.05);
        }
      `}</style>
    </div>
  );
};

export default PersonConfirmationWithLoading;