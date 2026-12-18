import React, { useEffect, useState } from 'react';

interface UserAvatarProps {
  name?: string;
  avatarUrl?: string;
  className?: string;
  textClassName?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatarUrl,
  className = 'w-9 h-9 rounded-full',
  textClassName = 'text-sm'
}) => {
  const [showFallback, setShowFallback] = useState(false);

  useEffect(() => {
    setShowFallback(false);
  }, [avatarUrl]);

  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-800 text-white font-black flex items-center justify-center shrink-0 ${className}`}
    >
      {avatarUrl && !showFallback ? (
        <img
          src={avatarUrl}
          alt={name ? `Photo de profil de ${name}` : 'Photo de profil'}
          className="w-full h-full object-cover"
          loading="lazy"
          onError={() => setShowFallback(true)}
        />
      ) : (
        <span className={textClassName}>{initial}</span>
      )}
    </div>
  );
};
