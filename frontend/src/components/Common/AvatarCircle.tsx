import React from 'react';

interface AvatarCircleProps {
  avatar?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const AvatarCircle: React.FC<AvatarCircleProps> = ({
  avatar,
  name,
  size = 'md',
  className = ''
}) => {
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-20 h-20 text-2xl',
  };

  const bgColor = 'bg-[#2d5016]';

  // Get the avatar URL with proper prefix for server-hosted images
  const getAvatarUrl = () => {
    if (!avatar) return null;
    if (avatar.startsWith('http')) {
      return avatar; // External URL
    }
    return `http://localhost:5000${avatar.startsWith('/') ? avatar : '/' + avatar}`;
  };

  const avatarUrl = getAvatarUrl();

  return (
    <div
      className={`${sizeClasses[size]} rounded-full ${bgColor} text-white flex items-center justify-center font-bold overflow-hidden border border-gray-200 ${className}`}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
      ) : (
        <span>{name.charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
};

export default AvatarCircle;
