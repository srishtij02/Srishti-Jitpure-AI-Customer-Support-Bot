
import React from 'react';
import type { Speaker } from '../types';
import { UserIcon, BotIcon } from './Icons';

interface ChatBubbleProps {
  speaker: Speaker;
  message: string;
  isPartial?: boolean;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({ speaker, message, isPartial = false }) => {
  const isUser = speaker === 'user';

  const bubbleClasses = isUser
    ? 'bg-blue-600 rounded-br-none'
    : 'bg-gray-700 rounded-bl-none';
  
  const layoutClasses = isUser
    ? 'justify-end'
    : 'justify-start';

  const textColor = isPartial ? 'text-gray-400' : 'text-white';

  return (
    <div className={`flex items-start gap-3 ${layoutClasses}`}>
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-600 flex items-center justify-center">
          <BotIcon className="w-5 h-5 text-white" />
        </div>
      )}
      <div className={`max-w-xl p-4 rounded-2xl ${bubbleClasses} ${textColor} transition-colors duration-300`}>
        <p className="whitespace-pre-wrap">{message}</p>
      </div>
       {isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center">
          <UserIcon className="w-5 h-5 text-white" />
        </div>
      )}
    </div>
  );
};
