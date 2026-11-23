import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Sparkles,
  ArrowRight,
  RotateCcw,
  Volume2,
  AlertCircle,
  Check,
  Globe,
  Radio,
  FileText,
  Upload,
  ExternalLink,
  HelpCircle,
} from 'lucide-react';

interface VoiceMealInputProps {
  onConvert: (transcript: string) => void;
  isConverting?: boolean;
  initialText?: string;
  placeholder?: string;
  compact?: boolean;
}

export const VoiceMealInput: React.FC<VoiceMealInputProps> = ({
  onConvert,
  isConverting = false,
  initialText = '',
  placeholder = 'Speak what you ate (e.g. "Two rotis with a bowl of dal and aloo tarkari")...',
  compact = false,
}) => {
  const [transcript, setTranscript] = useState(initialText);
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isMediaRecording, setIsMediaRecording] = useState(false);
  const [isTranscribingServer, setIsTranscribingServer] = useState(false);
  const [voiceEngine, setVoiceEngine] = useState<'speech_api' | 'gemini_audio'>('speech_api');
  const [language, setLanguage] = useState<'en-US' | 'ne-NP' | 'en-IN'>('en-US');
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [hasWebSpeech, setHasWebSpeech] = useState(true);

  // References
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shouldKeepListeningRef = useRef(false);

  // Check Web Speech API availability
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setHasWebSpeech(false);
      setVoiceEngine('gemini_audio');
    }
  }, []);

  // Sync initialText if provided
  useEffect(() => {
    if (initialText && !transcript) {
      setTranscript(initialText);
    }
  }, [initialText]);

  // Duration timer when recording
  useEffect(() => {
    if (isListening || isMediaRecording) {
      setDuration(0);
      timerRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isListening, isMediaRecording]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // 1. Web Speech API (Client-side live speech recognition)
  const startWebSpeech = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      startMediaRecordingFallback();
      return;
    }

    try {
      shouldKeepListeningRef.current = true;
      const recognition = new SpeechRecognition();
      recognition.continuous = false; // more reliable across mobile browsers and iframes than continuous:true
      recognition.interimResults = true;
      recognition.lang = language;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
        setPermissionBlocked(false);
        setInterimText('');
      };

      recognition.onresult = (event: any) => {
        let interim = '';
        let finalized = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            finalized += item[0].transcript;
          } else {
            interim += item[0].transcript;
          }
        }

        if (finalized) {
          setTranscript((prev) => {
            const clean = prev.trim();
            const addition = finalized.trim();
            return clean ? `${clean} and ${addition}` : addition;
          });
        }
        setInterimText(interim);
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition status:', event.error);
        if (event.error === 'not-allowed' || event.error === 'permission-denied') {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          setPermissionBlocked(true);
          setError('Microphone access was blocked or not allowed in this window.');
          return;
        }

        if (event.error === 'network') {
          // Automatic seamless switch to Gemini Audio Recording fallback
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          setVoiceEngine('gemini_audio');
          startMediaRecordingFallback();
          return;
        }

        if (event.error !== 'no-speech') {
          setError(`Speech notice: ${event.error}. You can also record a voice memo below.`);
        }
      };

      recognition.onend = () => {
        setInterimText('');
        // If user hasn't explicitly stopped, restart to continue listening
        if (shouldKeepListeningRef.current) {
          try {
            recognition.start();
          } catch {
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognition.start();
    } catch (err: any) {
      console.warn('SpeechRecognition failed to start, falling back to Gemini audio recorder:', err);
      startMediaRecordingFallback();
    }
  };

  const stopWebSpeech = () => {
    shouldKeepListeningRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  };

  // 2. MediaRecorder & Gemini Multimodal Audio Fallback
  const startMediaRecordingFallback = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setPermissionBlocked(true);
        setError('Browser does not support direct audio capture. Please use Audio File Upload or open in a new tab.');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      // Determine best supported MIME type (Safari supports mp4/aac, Chrome/Firefox support webm/ogg)
      let options: MediaRecorderOptions = {};
      if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          options = { mimeType: 'audio/webm;codecs=opus' };
        } else if (MediaRecorder.isTypeSupported('audio/webm')) {
          options = { mimeType: 'audio/webm' };
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          options = { mimeType: 'audio/mp4' };
        } else if (MediaRecorder.isTypeSupported('audio/aac')) {
          options = { mimeType: 'audio/aac' };
        } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
          options = { mimeType: 'audio/ogg' };
        }
      }

      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        setIsMediaRecording(false);
        stream.getTracks().forEach((track) => track.stop());

        const finalMime = mediaRecorder.mimeType || options.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: finalMime });
        if (audioBlob.size < 300) return;

        await sendAudioBlobForTranscription(audioBlob, finalMime);
      };

      mediaRecorder.start(250);
      setIsMediaRecording(true);
      setError(null);
      setPermissionBlocked(false);
    } catch (err: any) {
      console.warn('Microphone stream error:', err);
      setIsMediaRecording(false);
      setPermissionBlocked(true);
      setError('Microphone access was blocked. You can upload a recorded voice memo or open the app in a new tab.');
    }
  };

  const stopMediaRecordingFallback = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  // Helper: Send Audio Blob to Gemini Transcription Endpoint
  const sendAudioBlobForTranscription = async (audioBlob: Blob, mimeType: string) => {
    setIsTranscribingServer(true);
    setError(null);

    try {
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read audio recording.'));
        reader.readAsDataURL(audioBlob);
      });

      const res = await fetch('/api/transcribe-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audio: base64Audio,
          mimeType: mimeType || 'audio/webm',
          language,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Voice transcription is unavailable right now. You can type your meal below.');
      }

      const data = await res.json();
      if (data.text) {
        setTranscript((prev) => {
          const clean = prev.trim();
          const addition = data.text.trim();
          return clean ? `${clean} and ${addition}` : addition;
        });
      }
    } catch (err: unknown) {
      console.error('Audio transcription error:', err);
      const msg = err instanceof Error ? err.message : 'Could not transcribe speech.';
      setError(msg);
    } finally {
      setIsTranscribingServer(false);
    }
  };

  // 3. Audio File / Voice Memo Upload Handler (100% iframe immune)
  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const mime = file.type || 'audio/webm';
    sendAudioBlobForTranscription(file, mime);
    e.target.value = '';
  };

  // Toggle Recording
  const handleToggleListening = () => {
    setError(null);

    if (isListening) {
      stopWebSpeech();
    } else if (isMediaRecording) {
      stopMediaRecordingFallback();
    } else {
      if (voiceEngine === 'speech_api' && hasWebSpeech) {
        startWebSpeech();
      } else {
        startMediaRecordingFallback();
      }
    }
  };

  const handleClear = () => {
    setTranscript('');
    setInterimText('');
    setError(null);
    if (textareaRef.current) textareaRef.current.focus();
  };

  // "Press Entry & Convert" Action
  const handlePressEntry = () => {
    const textToSubmit = (transcript + (interimText ? ` ${interimText}` : '')).trim();
    if (!textToSubmit) {
      setError('Please speak, record, or select a sample meal first.');
      return;
    }
    if (isListening) stopWebSpeech();
    if (isMediaRecording) stopMediaRecordingFallback();

    onConvert(textToSubmit);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handlePressEntry();
    }
  };

  const sampleVoicePrompts = [
    'Two rotis with a bowl of yellow dal and aloo tarkari',
    'Standard Dal Bhat Tarkari with seasonal saag',
    'One plate steamed chicken momo with tomato achar',
    'One cup chiya with 2 digestive biscuits',
    'Two boiled eggs with two slices of whole wheat bread',
    'Chiura with roasted bhatmas and chana tarkari',
  ];

  const isRecordingActive = isListening || isMediaRecording;

  return (
    <div className="w-full bg-card rounded-2xl border border-line p-4 sm:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      {/* Top Header: Status & Language */}
      <div className="flex items-center justify-between gap-2 mb-3.5 pb-3 border-b border-line">
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              isRecordingActive ? 'bg-red-500 animate-ping' : 'bg-accent'
            }`}
          />
          <span className="text-xs font-semibold text-ink">
            {isRecordingActive
              ? `Listening (${formatTime(duration)})`
              : isTranscribingServer
              ? 'Transcribing audio...'
              : 'Describe or Speak Your Meal'}
          </span>
        </div>

        {/* Language selector (no internal engine jargon) */}
        <div className="flex items-center bg-subtle p-0.5 rounded-lg border border-line text-[11px]">
          <button
            type="button"
            onClick={() => setLanguage('en-US')}
            aria-pressed={language === 'en-US'}
            className={`px-2 py-0.5 rounded font-medium transition cursor-pointer ${
              language === 'en-US'
                ? 'bg-card text-ink shadow-2xs font-semibold'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLanguage('ne-NP')}
            aria-pressed={language === 'ne-NP'}
            className={`px-2 py-0.5 rounded font-medium transition cursor-pointer ${
              language === 'ne-NP'
                ? 'bg-card text-ink shadow-2xs font-semibold'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            नेपाली
          </button>
        </div>
      </div>

      {/* Streamlined Input + Inline Mic Action */}
      <div className="space-y-3 mb-4">
        <div className="relative">
          <textarea
            id="voice-transcript"
            ref={textareaRef}
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label="Describe what you ate"
            className="w-full px-3.5 py-3 pr-14 bg-subtle border border-line focus:border-accent focus:bg-card rounded-xl text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none transition resize-none leading-relaxed"
          />

          {/* Compact Integrated Microphone Button */}
          <button
            type="button"
            onClick={handleToggleListening}
            className={`absolute right-2.5 bottom-2.5 w-10 h-10 rounded-xl flex items-center justify-center transition cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isRecordingActive
                ? 'bg-red-500 hover:bg-red-600 text-white'
                : 'bg-accent hover:bg-accent-hover text-white'
            }`}
            aria-label={isRecordingActive ? 'Stop voice recording' : 'Start speaking meal'}
            title={isRecordingActive ? 'Stop recording' : 'Speak your meal'}
          >
            {isRecordingActive ? (
              <MicOff className="w-4 h-4 stroke-[2]" />
            ) : (
              <Mic className="w-4 h-4 stroke-[2]" />
            )}
          </button>
        </div>

        {/* Utility Row: Audio Memo Upload & Clear */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-ink-muted hover:text-ink transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-accent-text stroke-[1.75]" />
              <span>Upload voice memo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleAudioFileUpload}
              className="hidden"
              aria-label="Upload audio file"
            />
          </div>

          {transcript && (
            <button
              type="button"
              onClick={handleClear}
              className="text-ink-muted hover:text-ink flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {interimText && (
          <div className="px-2.5 py-1.5 bg-accent-soft rounded-lg text-[11px] text-accent-text flex items-center gap-1.5">
            <Radio className="w-3 h-3 shrink-0" />
            <span className="font-medium italic">Hearing: "{interimText}"</span>
          </div>
        )}
      </div>

      {/* Permission Helper Banner */}
      {permissionBlocked && (
        <div className="mb-3.5 p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs text-amber-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-semibold">Microphone access unavailable</strong>
              <p className="text-[11px] mt-0.5">
                You can type your meal directly above, upload a voice memo, or open in a full browser tab.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && !permissionBlocked && (
        <div className="mb-3 p-3 bg-danger-soft border border-line rounded-xl flex items-start gap-2.5 text-xs text-danger-text">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="font-semibold cursor-pointer px-1"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {/* Primary Analyze Action */}
      <button
        type="button"
        onClick={handlePressEntry}
        disabled={isConverting || isTranscribingServer || (!transcript.trim() && !interimText.trim())}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-45 text-white font-semibold text-xs sm:text-sm transition cursor-pointer shadow-xs active:scale-[0.99] min-h-[46px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        aria-label="Analyze meal nutrition"
      >
        {isConverting ? (
          <>
            <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            <span>Analyzing Meal...</span>
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4 stroke-[2]" />
            <span>Analyze Meal</span>
            <ArrowRight className="w-4 h-4 stroke-[2]" />
          </>
        )}
      </button>

      {/* Quick Meal Starters */}
      {!compact && (
        <div className="mt-4 pt-3.5 border-t border-line">
          <span className="text-[11px] font-medium text-ink-muted block mb-2">
            Quick examples:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {sampleVoicePrompts.slice(0, 4).map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setTranscript(prompt);
                  if (textareaRef.current) textareaRef.current.focus();
                }}
                className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-subtle hover:bg-elevated text-ink border border-line transition cursor-pointer line-clamp-1 max-w-full"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
