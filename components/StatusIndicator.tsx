
import React from 'react';
import type { ConnectionStatus } from '../types';

interface StatusIndicatorProps {
  status: ConnectionStatus;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
  const statusConfig = {
    disconnected: { text: 'Disconnected', color: 'bg-gray-500' },
    connecting: { text: 'Connecting...', color: 'bg-yellow-500 animate-pulse' },
    connected: { text: 'Connected', color: 'bg-green-500' },
    error: { text: 'Error', color: 'bg-red-500' },
  };

  const { text, color } = statusConfig[status];

  return (
    <div className="flex items-center space-x-2">
      <span className={`w-3 h-3 rounded-full ${color}`}></span>
      <span className="text-sm font-medium text-gray-300">{text}</span>
    </div>
  );
};
