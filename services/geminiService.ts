
import { GoogleGenAI, Modality, LiveServerMessage, Blob, LiveSession } from '@google/genai';
import { decode, decodeAudioData, encode } from '../utils/audio';

const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';

interface ConnectParams {
  stream: MediaStream;
  onMessage: (message: LiveServerMessage) => void;
  onError: (error: ErrorEvent) => void;
  onClose: (event: CloseEvent) => void;
}

let nextStartTime = 0;
const sources = new Set<AudioBufferSourceNode>();

export const connectToLiveSession = async ({
  stream,
  onMessage,
  onError,
  onClose,
}: ConnectParams): Promise<{ 
    session: LiveSession, 
    audioContext: AudioContext, 
    scriptProcessor: ScriptProcessorNode 
}> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

  const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
  const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  
  const outputNode = outputAudioContext.createGain();
  outputNode.connect(outputAudioContext.destination);

  const sessionPromise = ai.live.connect({
    model: MODEL_NAME,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
      },
      systemInstruction: 'You are a friendly and helpful customer support agent for a fictional tech company called \'Innovate Inc.\'. Keep your responses concise and professional.',
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    },
    callbacks: {
      onopen: () => {
        const source = inputAudioContext.createMediaStreamSource(stream);
        const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
        
        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
          const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
          const pcmBlob = createBlob(inputData);
          sessionPromise.then((session) => {
            session.sendRealtimeInput({ media: pcmBlob });
          });
        };
        
        source.connect(scriptProcessor);
        scriptProcessor.connect(inputAudioContext.destination);
      },
      onmessage: async (message: LiveServerMessage) => {
        onMessage(message);

        const base64EncodedAudioString = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
        if (base64EncodedAudioString) {
          nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
          const audioBuffer = await decodeAudioData(
            decode(base64EncodedAudioString),
            outputAudioContext,
            24000,
            1,
          );
          const source = outputAudioContext.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(outputNode);
          source.addEventListener('ended', () => {
            sources.delete(source);
          });

          source.start(nextStartTime);
          nextStartTime = nextStartTime + audioBuffer.duration;
          sources.add(source);
        }

        const interrupted = message.serverContent?.interrupted;
        if (interrupted) {
          for (const source of sources.values()) {
            source.stop();
            sources.delete(source);
          }
          nextStartTime = 0;
        }
      },
      onerror: onError,
      onclose: onClose,
    },
  });

  const session = await sessionPromise;
  const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
  return { session, audioContext: inputAudioContext, scriptProcessor };
};

function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    return {
      data: encode(new Uint8Array(int16.buffer)),
      mimeType: 'audio/pcm;rate=16000',
    };
}
