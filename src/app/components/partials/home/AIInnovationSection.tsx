'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Mic, Square } from 'lucide-react';

/* Waveform bar heights (%) — animated as a "listening" voice */
const BARS = [30, 55, 80, 45, 95, 60, 35, 75, 50, 85, 40, 65, 28, 70, 48];

type VoiceStatus = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  [index: number]: { transcript: string };
};

type SpeechRecognitionEventLike = Event & {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
};

type SpeechRecognitionErrorEventLike = Event & {
  error: string;
};

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: ((event: Event) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((event: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

type VoiceWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

const STATUS_LABELS: Record<VoiceStatus, string> = {
  idle: 'Ready',
  listening: 'Listening',
  processing: 'Thinking',
  speaking: 'Speaking',
  error: 'Voice unavailable',
};

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone access was denied. Allow it in your browser settings and try again.',
  'service-not-allowed': 'Speech recognition is blocked by your browser settings.',
  'audio-capture': 'No working microphone was found.',
  'no-speech': 'I did not hear anything. Please try again.',
  network: 'Speech recognition could not reach its service. Check your connection and try again.',
};

type AgentTurn = { role: 'user' | 'assistant'; content: string };

const AGENT_FALLBACK =
  "I can't reach the NativeCloud agent right now. Please try again in a moment, or book a free consultation on our website.";
const AGENT_BUSY = "You're asking faster than I can answer. Give me a few seconds and try again.";

/* Sends the spoken request to the NativeCloud Voice agent (/api/voice-agent). */
async function askAgent(message: string, history: AgentTurn[], signal: AbortSignal) {
  const res = await fetch('/api/voice-agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
    signal,
  });
  if (res.status === 429) return AGENT_BUSY;
  if (!res.ok) return AGENT_FALLBACK;
  const data = (await res.json()) as { reply?: string };
  return data.reply || AGENT_FALLBACK;
}

export function VoiceVisual() {
  const reduce = useReducedMotion();
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const historyRef = useRef<AgentTurn[]>([]);
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [transcript, setTranscript] = useState('Try: “How can AI agents help my business?”');
  const [response, setResponse] = useState('Tap the microphone and ask NativeCloud anything about AI.');
  const [errorMessage, setErrorMessage] = useState('');

  const stopVoice = () => {
    requestRef.current?.abort();
    requestRef.current = null;

    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.stop();
      recognitionRef.current = null;
    }

    const utterance = utteranceRef.current;
    if (utterance) {
      utterance.onstart = null;
      utterance.onend = null;
      utterance.onerror = null;
      utteranceRef.current = null;
    }

    window.speechSynthesis?.cancel();
    setStatus('idle');
  };

  const speakResponse = (message: string) => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      setStatus('idle');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = navigator.language || 'en-US';
    utterance.rate = 0.98;
    utterance.pitch = 1;
    utterance.onstart = () => setStatus('speaking');
    utterance.onend = () => {
      utteranceRef.current = null;
      setStatus('idle');
    };
    utterance.onerror = () => {
      utteranceRef.current = null;
      setStatus('idle');
    };
    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const startListening = () => {
    const voiceWindow = window as VoiceWindow;
    const Recognition = voiceWindow.SpeechRecognition ?? voiceWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setErrorMessage('Voice commands are not supported in this browser. Use a browser with speech recognition enabled.');
      setStatus('error');
      return;
    }

    window.speechSynthesis?.cancel();
    setErrorMessage('');
    setResponse('Listening for your command…');

    const recognition = new Recognition();
    let receivedResult = false;
    let recognitionFailed = false;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = navigator.language || 'en-US';
    recognition.onstart = () => setStatus('listening');
    recognition.onresult = (event) => {
      const spokenText = Array.from(
        { length: event.results.length - event.resultIndex },
        (_, index) => event.results[event.resultIndex + index],
      )
        .filter((result) => result.isFinal)
        .map((result) => result[0]?.transcript ?? '')
        .join(' ')
        .trim();

      if (!spokenText) return;

      receivedResult = true;
      setTranscript(spokenText);
      setResponse('Thinking…');
      setStatus('processing');

      const controller = new AbortController();
      requestRef.current = controller;
      askAgent(spokenText, historyRef.current, controller.signal)
        .catch(() => (controller.signal.aborted ? null : AGENT_FALLBACK))
        .then((reply) => {
          if (!reply || controller.signal.aborted) return;
          requestRef.current = null;
          if (reply !== AGENT_FALLBACK && reply !== AGENT_BUSY) {
            historyRef.current = [
              ...historyRef.current,
              { role: 'user' as const, content: spokenText },
              { role: 'assistant' as const, content: reply },
            ].slice(-12);
          }
          setResponse(reply);
          speakResponse(reply);
        });
    };
    recognition.onerror = (event) => {
      recognitionFailed = true;
      recognitionRef.current = null;
      setErrorMessage(ERROR_MESSAGES[event.error] ?? 'The voice command could not be completed. Please try again.');
      setStatus('error');
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      if (!receivedResult && !recognitionFailed) {
        setStatus('idle');
        setResponse('Tap the microphone and try again.');
      }
    };

    recognitionRef.current = recognition;
    setStatus('listening');
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setErrorMessage('The microphone could not be started. Please try again.');
      setStatus('error');
    }
  };

  const handleVoiceButton = () => {
    if (status === 'listening' || status === 'processing' || status === 'speaking') {
      stopVoice();
      return;
    }

    startListening();
  };

  useEffect(() => () => {
    requestRef.current?.abort();
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
    }

    const utterance = utteranceRef.current;
    if (utterance) {
      utterance.onstart = null;
      utterance.onend = null;
      utterance.onerror = null;
    }
    window.speechSynthesis?.cancel();
  }, []);

  const voiceActive = status === 'listening' || status === 'processing' || status === 'speaking';
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col">
          <span className="text-[14px] font-medium text-[#111827]">NativeCloud Voice</span>
          <span role="status" aria-live="polite" className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B7280]">
            {STATUS_LABELS[status]}
          </span>
        </div>
        <span className="rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#1D4ED8]">
          Interactive demo
        </span>
      </div>

      {/* waveform */}
      <div className="mt-5 flex h-16 items-center gap-[5px]" aria-hidden="true">
        {BARS.map((h, i) => (
          <motion.span
            key={i}
            className="w-full rounded-full bg-gradient-to-t from-[#1E4FD6] via-[#3B82F6] to-[#93C5FD]"
            style={{ height: `${h}%` }}
            animate={!reduce && voiceActive ? { scaleY: [1, 0.35, 1] } : { scaleY: 0.35 }}
            transition={{ duration: 1.1 + (i % 4) * 0.18, repeat: voiceActive ? Infinity : 0, ease: 'easeInOut', delay: i * 0.06 }}
          />
        ))}
      </div>

      {/* a spoken request and the agent's action */}
      <div className="mt-6 flex flex-col gap-2.5">
        <p className="m-0 w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-[#F3F4F6] px-4 py-2.5 text-[14px] leading-[1.45] text-[#111827]">
          {transcript}
        </p>
        <p className="m-0 ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-md bg-[#E1F0FF] px-4 py-2.5 text-[14px] leading-[1.45] text-[#0B3B66]">
          {response}
        </p>
      </div>

      {errorMessage && (
        <p className="mt-4 text-[12px] leading-[1.5] text-[#B91C1C]" role="alert">
          {errorMessage}
        </p>
      )}

      <button
        type="button"
        onClick={handleVoiceButton}
        aria-pressed={voiceActive}
        className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#1E4FD6] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#173FAB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 active:bg-[#12358F]"
      >
        {voiceActive ? <Square className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
        {voiceActive ? 'Stop voice' : status === 'error' ? 'Try again' : 'Try voice command'}
      </button>
    </div>
  );
}
