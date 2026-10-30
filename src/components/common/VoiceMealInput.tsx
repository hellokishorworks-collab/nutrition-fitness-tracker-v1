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
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        const res = await fetch('/api/transcribe-voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audio: base64Audio,
            mimeType: mimeType || 'audio/webm',
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Voice transcription failed.');
        }

        const data = await res.json();
        if (data.text) {
          setTranscript((prev) => {
            const clean = prev.trim();
            const addition = data.text.trim();
            return clean ? `${clean} and ${addition}` : addition;
          });
        }
        setIsTranscribingServer(false);
      };

      reader.onerror = () => {
        setError('Failed to process audio recording.');
        setIsTranscribingServer(false);
      };

      reader.readAsDataURL(audioBlob);
    } catch (err: any) {
      console.error('Audio transcription error:', err);
      setError(err.message || 'Could not transcribe speech.');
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
    <div className="w-full bg-white rounded-2xl border border-[#EAEAE7] p-4 sm:p-5 shadow-xs">
      {/* Top Header: Voice Engine & Language */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 pb-3 border-b border-[#EAEAE7]">
        <div className="flex items-center gap-2">
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              isRecordingActive
                ? 'bg-red-500 animate-ping'
                : 'bg-[#0B8062]'
            }`}
          />
          <span className="text-xs font-semibold text-[#171717]">
            {isRecordingActive
              ? `Recording (${formatTime(duration)})`
              : isTranscribingServer
              ? 'Transcribing audio with Gemini...'
              : 'Voice Food Entry'}
          </span>
        </div>

        {/* Engine and Language Controls */}
        <div className="flex items-center gap-1.5">
          {/* Engine Selector */}
          <div className="flex items-center bg-[#F5F5F3] p-0.5 rounded-lg border border-[#EAEAE7] text-[11px]">
            <button
              type="button"
              onClick={() => {
                setVoiceEngine('speech_api');
                setError(null);
              }}
              className={`px-2 py-0.5 rounded font-medium transition cursor-pointer ${
                voiceEngine === 'speech_api'
                  ? 'bg-white text-[#171717] shadow-2xs font-semibold'
                  : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
              title="Browser Live Speech"
            >
              Live
            </button>
            <button
              type="button"
              onClick={() => {
                setVoiceEngine('gemini_audio');
                setError(null);
              }}
              className={`px-2 py-0.5 rounded font-medium transition cursor-pointer ${
                voiceEngine === 'gemini_audio'
                  ? 'bg-white text-[#171717] shadow-2xs font-semibold'
                  : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
              title="Gemini AI Audio Transcription"
            >
              Gemini AI
            </button>
          </div>

          {/* Language selector */}
          <div className="flex items-center bg-[#F5F5F3] p-0.5 rounded-lg border border-[#EAEAE7] text-[11px]">
            <button
              type="button"
              onClick={() => setLanguage('en-US')}
              className={`px-1.5 py-0.5 rounded font-medium transition cursor-pointer ${
                language === 'en-US'
                  ? 'bg-white text-[#171717] shadow-2xs font-semibold'
                  : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('ne-NP')}
              className={`px-1.5 py-0.5 rounded font-medium transition cursor-pointer ${
                language === 'ne-NP'
                  ? 'bg-white text-[#171717] shadow-2xs font-semibold'
                  : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              नेपाली
            </button>
          </div>
        </div>
      </div>

      {/* Main Mic Recording Area */}
      <div className="flex flex-col items-center justify-center py-4 px-2 bg-[#F5F5F3]/70 rounded-xl mb-4 text-center">
        {/* Pulsing Mic Button */}
        <div className="relative mb-3">
          {isRecordingActive && (
            <div className="absolute inset-0 -m-3 rounded-full bg-[#0B8062]/20 animate-ping pointer-events-none" />
          )}
          <button
            type="button"
            onClick={handleToggleListening}
            className={`relative z-10 w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer shadow-md ${
              isRecordingActive
                ? 'bg-red-500 hover:bg-red-600 text-white scale-105 ring-4 ring-red-200'
                : 'bg-[#0B8062] hover:bg-[#096e54] text-white active:scale-95 ring-4 ring-[#0B8062]/15'
            }`}
            aria-label={isRecordingActive ? 'Stop speaking' : 'Start speaking'}
          >
            {isRecordingActive ? (
              <MicOff className="w-7 h-7" />
            ) : (
              <Mic className="w-7 h-7" />
            )}
          </button>
        </div>

        {/* Audio Wave Visualizer */}
        {isRecordingActive ? (
          <div className="flex items-center gap-1 h-6 my-1">
            <span className="w-1 bg-[#0B8062] rounded-full animate-bounce [animation-delay:0.1s] h-3" />
            <span className="w-1 bg-[#0B8062] rounded-full animate-bounce [animation-delay:0.3s] h-5" />
            <span className="w-1 bg-[#0B8062] rounded-full animate-bounce [animation-delay:0.2s] h-6" />
            <span className="w-1 bg-[#0B8062] rounded-full animate-bounce [animation-delay:0.4s] h-4" />
            <span className="w-1 bg-[#0B8062] rounded-full animate-bounce [animation-delay:0.15s] h-5" />
            <span className="w-1 bg-[#0B8062] rounded-full animate-bounce [animation-delay:0.35s] h-3" />
          </div>
        ) : (
          <p className="text-xs font-semibold text-[#171717] mb-0.5">
            {voiceEngine === 'gemini_audio' ? 'Tap to record voice clip with Gemini AI' : 'Tap microphone to speak your meal'}
          </p>
        )}

        <p className="text-[11px] text-[#6B6B6B] max-w-xs">
          {isRecordingActive
            ? 'Speaking... Mention foods & portions (e.g. "2 rotis and 1 bowl dal"). Tap mic again when finished.'
            : isTranscribingServer
            ? 'Gemini is processing your spoken audio...'
            : 'Speak naturally in English or Nepali. The AI will convert speech to text.'}
        </p>

        {/* Alternative Voice Memo Upload button for preview iframe restrictions */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#EAEAE7] hover:border-[#0B8062] text-[11px] font-semibold text-[#171717] transition cursor-pointer shadow-2xs"
          >
            <Upload className="w-3.5 h-3.5 text-[#0B8062]" />
            <span>Upload or Record Audio Memo</span>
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
      </div>

      {/* Permission / Iframe Helper Banner */}
      {permissionBlocked && (
        <div className="mb-3.5 p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs text-amber-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-semibold">Microphone Permission Restricted in Preview Frame</strong>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Browsers restrict live microphone access inside embedded iframes. You can easily:
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1 pl-6">
            <a
              href={window.location.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B8062] text-white font-semibold text-xs transition cursor-pointer hover:bg-[#096e54]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in Full Tab (Allows Mic)</span>
            </a>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold text-xs cursor-pointer hover:bg-amber-100/50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Use Audio Memo Upload</span>
            </button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && !permissionBlocked && (
        <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700 font-semibold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Transcribed Text Field */}
      <div className="space-y-1.5 mb-3.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="voice-transcript" className="font-semibold text-[#171717] flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[#0B8062]" />
            <span>Spoken Meal Transcript (Editable)</span>
          </label>
          {transcript && (
            <button
              type="button"
              onClick={handleClear}
              className="text-[11px] text-[#6B6B6B] hover:text-[#171717] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="relative">
          <textarea
            id="voice-transcript"
            ref={textareaRef}
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full px-3.5 py-2.5 bg-white border border-[#EAEAE7] focus:border-[#0B8062] focus:ring-2 focus:ring-[#0B8062]/15 rounded-xl text-sm text-[#171717] placeholder:text-[#6B6B6B]/60 outline-hidden transition resize-none leading-relaxed"
          />

          {interimText && (
            <div className="mt-1 px-2.5 py-1 bg-[#E4F6EF] rounded-lg text-[11px] text-[#0B8062] flex items-center gap-1.5 animate-pulse">
              <Radio className="w-3 h-3 text-[#0B8062] shrink-0" />
              <span className="font-medium italic">Hearing: "{interimText}"</span>
            </div>
          )}
        </div>
      </div>

      {/* PRIMARY ACTION BUTTON: "PRESS ENTRY" */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={handlePressEntry}
          disabled={isConverting || (!transcript.trim() && !interimText.trim())}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0B8062] hover:bg-[#096e54] disabled:bg-[#0B8062]/40 text-white font-semibold text-sm transition-all duration-200 cursor-pointer shadow-xs active:scale-[0.99] min-h-[46px]"
          aria-label="Press Entry and calculate meal nutrition"
        >
          {isConverting ? (
            <>
              <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              <span>Calculating Meal Nutrition...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-emerald-200" />
              <span className="tracking-wide">Press Entry &amp; Convert</span>
              <ArrowRight className="w-4 h-4 ml-0.5" />
            </>
          )}
        </button>

        <p className="text-[10px] text-center text-[#6B6B6B]">
          Press Enter or tap above to calculate calories, macronutrients &amp; portions.
        </p>
      </div>

      {/* Quick Meal Starters */}
      {!compact && (
        <div className="mt-4 pt-3.5 border-t border-[#EAEAE7]">
          <span className="text-[11px] font-semibold text-[#6B6B6B] block mb-2">
            Try saying or tap to prefill:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {sampleVoicePrompts.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setTranscript(prompt);
                  if (textareaRef.current) textareaRef.current.focus();
                }}
                className="text-left text-[11px] px-2.5 py-1 rounded-lg bg-[#F5F5F3] hover:bg-[#EAEAE7] text-[#171717] border border-[#EAEAE7] transition cursor-pointer active:scale-98 line-clamp-1 max-w-full"
              >
                "{prompt}"
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
