import React from 'react';
import { useFriends } from '../../contexts/FriendsContext';

interface SidebarIndicatorProps {
  children: React.ReactNode;
}

export default function SidebarIndicator({ children }: SidebarIndicatorProps) {
  const { incomingRequests } = useFriends();
  const hasRequests = incomingRequests.length > 0;

  return (
    <div className="relative">
      {children}
      {hasRequests && (
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-gradient-to-r from-purple-400 to-cyan-400 rounded-full animate-pulse" />
      )}
    </div>
  );
}