
import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { LiveSession, LiveServerMessage } from '@google/genai';
import { connectToLiveSession } from './services/geminiService';
import type { ConnectionStatus, ChatMessage } from './types';
import { ChatBubble } from './components/ChatBubble';
import { StatusIndicator } from './components/StatusIndicator';
import { BotIcon, UserIcon, MicIcon, MicOffIcon, GithubIcon } from './components/Icons';

const CHAT_HISTORY_KEY = 'ai-support-bot-history';

const App: React.FC = () => {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [transcript, setTranscript] = useState<ChatMessage[]>(() => {
    try {
      const savedHistory = localStorage.getItem(CHAT_HISTORY_KEY);
      return savedHistory ? JSON.parse(savedHistory) : [];
    } catch (error) {
      console.error('Failed to load chat history from localStorage.', error);
      return [];
    }
  });
  const [currentTurn, setCurrentTurn] = useState<{ userInput: string; botOutput: string }>({ userInput: '', botOutput: '' });
  const [isListening, setIsListening] = useState(false);

  const sessionRef = useRef<LiveSession | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const transcriptRef = useRef(transcript);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const handleMessage = useCallback((message: LiveServerMessage) => {
    if (message.serverContent?.inputTranscription) {
      setCurrentTurn(prev => ({ ...prev, userInput: prev.userInput + message.serverContent.inputTranscription.text }));
    }
    if (message.serverContent?.outputTranscription) {
      setCurrentTurn(prev => ({ ...prev, botOutput: prev.botOutput + message.serverContent.outputTranscription.text }));
    }
    if (message.serverContent?.turnComplete) {
      const fullUserInput = currentTurn.userInput + (message.serverContent.inputTranscription?.text || '');
      const fullBotOutput = currentTurn.botOutput + (message.serverContent.outputTranscription?.text || '');
      
      setTranscript(prev => [
        ...prev,
        { speaker: 'user', text: fullUserInput },
        { speaker: 'bot', text: fullBotOutput }
      ]);
      setCurrentTurn({ userInput: '', botOutput: '' });
    }
  }, [currentTurn.userInput, currentTurn.botOutput]);

  const disconnect = useCallback(() => {
    if (transcriptRef.current.length > 0) {
      try {
        localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(transcriptRef.current));
      } catch (error) {
        console.error('Failed to save chat history to localStorage.', error);
      }
    }

    sessionRef.current?.close();
    sessionRef.current = null;
    
    mediaStreamRef.current?.getTracks().forEach(track => track.stop());
    mediaStreamRef.current = null;

    if (scriptProcessorRef.current && audioContextRef.current) {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current = null;
    }
    
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close();
    }
    audioContextRef.current = null;

    setStatus('disconnected');
    setIsListening(false);
  }, []);

  const handleConnect = useCallback(async () => {
    if (sessionRef.current) return;

    setStatus('connecting');
    setCurrentTurn({ userInput: '', botOutput: ''});
    setTranscript([]);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const { session, audioContext, scriptProcessor } = await connectToLiveSession({
        stream,
        onMessage: handleMessage,
        onError: (e) => {
          console.error('Session error:', e);
          setStatus('error');
          disconnect();
        },
        onClose: () => {
          console.log('Session closed');
          disconnect();
        },
      });

      sessionRef.current = session;
      audioContextRef.current = audioContext;
      scriptProcessorRef.current = scriptProcessor;
      setStatus('connected');
      setIsListening(true);
    } catch (error) {
      console.error('Failed to connect:', error);
      setStatus('error');
      disconnect();
    }
  }, [handleMessage, disconnect]);
  
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-4xl h-[90vh] flex flex-col bg-gray-800 shadow-2xl rounded-2xl border border-gray-700">
        <header className="flex items-center justify-between p-4 border-b border-gray-700">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gradient-to-tr from-blue-500 to-purple-600 rounded-full">
               <BotIcon className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold text-white">AI Customer Support</h1>
          </div>
          <div className="flex items-center space-x-4">
            <StatusIndicator status={status} />
            <a href="https://github.com/google/generative-ai-docs/tree/main/site/en/gemini-api/docs/ai-customer-support-bot" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors">
              <GithubIcon className="w-6 h-6" />
            </a>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto space-y-6">
          {transcript.length === 0 && status !== 'connected' && (
            <div className="flex flex-col items-center justify-center h-full text-center text-gray-500">
              <BotIcon className="w-16 h-16 mb-4"/>
              <p className="text-lg">Press the microphone button to start your conversation.</p>
              <p className="text-sm">I can help with account issues, billing questions, and technical support.</p>
            </div>
          )}
          {transcript.map((msg, index) => (
            <ChatBubble key={index} message={msg.text} speaker={msg.speaker} />
          ))}
          {currentTurn.userInput && <ChatBubble message={currentTurn.userInput} speaker="user" isPartial />}
          {currentTurn.botOutput && <ChatBubble message={currentTurn.botOutput} speaker="bot" isPartial />}
        </main>
        
        <footer className="p-4 border-t border-gray-700 flex items-center justify-center">
            {status !== 'connected' ? (
                <button
                    onClick={handleConnect}
                    disabled={status === 'connecting'}
                    className="p-4 bg-blue-600 rounded-full text-white hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-500/50 transition-all duration-300 ease-in-out disabled:bg-gray-600 disabled:cursor-not-allowed transform hover:scale-110"
                    aria-label="Start conversation"
                >
                    <MicIcon className="w-8 h-8"/>
                </button>
            ) : (
                <button
                    onClick={disconnect}
                    className="p-4 bg-red-600 rounded-full text-white hover:bg-red-700 focus:outline-none focus:ring-4 focus:ring-red-500/50 transition-all duration-300 ease-in-out transform hover:scale-110"
                    aria-label="Stop conversation"
                >
                    <MicOffIcon className="w-8 h-8"/>
                </button>
            )}
        </footer>
      </div>
    </div>
  );
};

export default App;
