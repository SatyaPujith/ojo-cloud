import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';

interface ProfileImageProps {
    personName: string;
    existingImage?: string;
    additionalInfo?: {
        profession?: string;
        location?: string;
    };
    size?: 'sm' | 'md' | 'lg' | 'xl';
    showSource?: boolean;
    enableFetch?: boolean;
    className?: string;
}

const ProfileImage: React.FC<ProfileImageProps> = ({
    personName,
    existingImage,
    additionalInfo,
    size = 'md',
    showSource = false,
    enableFetch = false,
    className = ''
}) => {
    const [imageUrl, setImageUrl] = useState<string | null>(existingImage || null);
    const [imageError, setImageError] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [imageSource, setImageSource] = useState<string>('');

    const sizeClasses = {
        sm: 'w-12 h-12',
        md: 'w-16 h-16',
        lg: 'w-24 h-24',
        xl: 'w-32 h-32'
    };

    const iconSizes = {
        sm: 'w-6 h-6',
        md: 'w-8 h-8',
        lg: 'w-12 h-12',
        xl: 'w-16 h-16'
    };

    useEffect(() => {
        if (enableFetch && !existingImage && personName) {
            fetchPersonImage();
        }
    }, [personName, existingImage, enableFetch]);

    const fetchPersonImage = async () => {
        if (!personName) return;

        setIsLoading(true);
        try {
            // Try to fetch from your backend API
            const response = await fetch(`/api/person-image?name=${encodeURIComponent(personName)}`);
            if (response.ok) {
                const data = await response.json();
                if (data.imageUrl) {
                    setImageUrl(data.imageUrl);
                    setImageSource(data.source || 'API');
                }
            }
        } catch (error) {
            console.log('Could not fetch person image:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleImageError = () => {
        setImageError(true);
        setImageUrl(null);
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map(word => word.charAt(0))
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    const renderFallback = () => (
        <div className={`${sizeClasses[size]} rounded-full cyber-border bg-primary/10 flex items-center justify-center ${className}`}>
            {personName ? (
                <span className="text-primary font-bold terminal-font text-sm">
                    {getInitials(personName)}
                </span>
            ) : (
                <User className={`${iconSizes[size]} text-primary`} />
            )}
        </div>
    );

    if (isLoading) {
        return (
            <div className={`${sizeClasses[size]} rounded-full cyber-border bg-primary/5 flex items-center justify-center animate-pulse ${className}`}>
                <User className={`${iconSizes[size]} text-primary/50`} />
            </div>
        );
    }

    if (!imageUrl || imageError) {
        return (
            <div className="flex flex-col items-center gap-2">
                {renderFallback()}
                {showSource && imageSource && (
                    <span className="text-xs text-muted-foreground terminal-font">
                        {imageSource}
                    </span>
                )}
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center gap-2">
            <img
                src={imageUrl}
                alt={`${personName} profile`}
                className={`${sizeClasses[size]} rounded-full object-cover cyber-border neon-glow-subtle ${className}`}
                onError={handleImageError}
                loading="lazy"
            />
            {showSource && imageSource && (
                <span className="text-xs text-muted-foreground terminal-font">
                    {imageSource}
                </span>
            )}
        </div>
    );
};

export default ProfileImage;