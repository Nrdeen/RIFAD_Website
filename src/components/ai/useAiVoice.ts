import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';

export type AiVoiceLangSetting = 'auto' | 'ar-SA' | 'en-US';

export function formatDurationMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface UseAiVoiceOptions {
  isEn: boolean;
  voiceLang: AiVoiceLangSetting;
  serverSttEnabled: boolean;
  serverTtsEnabled: boolean;
  onTranscript: (transcript: string) => void;
}

export function useAiVoice({
  isEn,
  voiceLang,
  serverSttEnabled,
  serverTtsEnabled,
  onTranscript,
}: UseAiVoiceOptions) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const cancelledRef = useRef(false);
  const finalTranscriptRef = useRef('');

  const resolvedLocale =
    voiceLang === 'en-US'
      ? 'en'
      : voiceLang === 'ar-SA'
      ? 'ar'
      : isEn
      ? 'en'
      : 'ar';

  const resolvedSpeechLang =
    voiceLang === 'auto' ? (isEn ? 'en-US' : 'ar-SA') : voiceLang;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseMediaResources = useCallback(() => {
    stopTimer();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    recognitionRef.current = null;
  }, [stopTimer]);

  const stopSpeaking = useCallback(() => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore synthesis cancel failures
      }
    }
    setTtsLoadingId(null);
    setPlayingMessageId(null);
  }, []);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    releaseMediaResources();
    setRecording(false);
    setTranscribing(false);
    setDurationSeconds(0);
    setInterimText('');
  }, [releaseMediaResources]);

  const stopRecording = useCallback(() => {
    cancelledRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    if (!mediaRecorderRef.current) {
      const text = finalTranscriptRef.current.trim();
      releaseMediaResources();
      setRecording(false);
      setDurationSeconds(0);
      setInterimText('');
      if (text) onTranscript(text);
    }
  }, [onTranscript, releaseMediaResources]);

  const startRecording = useCallback(async () => {
    if (recording || transcribing) return;
    setVoiceError(null);
    cancelledRef.current = false;
    finalTranscriptRef.current = '';
    setInterimText('');
    setDurationSeconds(0);

    const SpeechRecCtor =
      typeof window !== 'undefined'
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
        : null;

    // Prefer MediaRecorder + server STT when server STT is enabled and MediaRecorder is supported
    if (
      serverSttEnabled &&
      typeof MediaRecorder !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        chunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          const blobs = [...chunksRef.current];
          const mimeType = recorder.mimeType || 'audio/webm';
          releaseMediaResources();
          setRecording(false);
          setDurationSeconds(0);

          if (cancelledRef.current || blobs.length === 0) {
            return;
          }

          setTranscribing(true);
          try {
            const audioBlob = new Blob(blobs, { type: mimeType });
            const res = await api.transcribeAiAudio(audioBlob, resolvedLocale);
            if (res.text?.trim()) {
              onTranscript(res.text.trim());
            } else {
              setVoiceError(
                isEn
                  ? 'No clear speech detected. Please try again.'
                  : 'لم يتم التقاط كلام واضح، حاول مرة أخرى.'
              );
            }
          } catch (err: unknown) {
            setVoiceError(
              err instanceof Error && err.message
                ? err.message
                : isEn
                ? 'Could not transcribe audio.'
                : 'تعذر تحويل الصوت إلى نص.'
            );
          } finally {
            setTranscribing(false);
          }
        };

        recorder.start(250);
        setRecording(true);
        timerRef.current = window.setInterval(() => {
          setDurationSeconds((s) => s + 1);
        }, 1000);
        return;
      } catch {
        releaseMediaResources();
        // Fall through to Web Speech API if microphone or MediaRecorder failed
      }
    }

    if (typeof SpeechRecCtor === 'function') {
      try {
        const rec = new (SpeechRecCtor as new () => SpeechRecognitionInstanceLike)();
        rec.lang = resolvedSpeechLang;
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = (event) => {
          let interim = '';
          for (let idx = event.resultIndex; idx < event.results.length; idx += 1) {
            const result = event.results[idx];
            const transcript = result[0]?.transcript || '';
            if (result.isFinal) {
              finalTranscriptRef.current = `${finalTranscriptRef.current} ${transcript}`.trim();
            } else {
              interim = `${interim} ${transcript}`.trim();
            }
          }
          setInterimText([finalTranscriptRef.current, interim].filter(Boolean).join(' '));
        };

        rec.onerror = (ev) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setVoiceError(
              isEn
                ? 'Microphone permission is blocked in your browser.'
                : 'تم رفض إذن الميكروفون في المتصفح.'
            );
          } else if (ev.error !== 'aborted') {
            setVoiceError(
              isEn
                ? 'Voice recognition failed. Please try typing.'
                : 'تعذر التعرف على الصوت، يمكنك الكتابة مباشرة.'
            );
          }
          releaseMediaResources();
          setRecording(false);
        };

        rec.onend = () => {
          const finalText = finalTranscriptRef.current.trim();
          const wasCancelled = cancelledRef.current;
          releaseMediaResources();
          setRecording(false);
          setDurationSeconds(0);
          setInterimText('');
          if (!wasCancelled && finalText) {
            onTranscript(finalText);
          }
        };

        recognitionRef.current = rec;
        rec.start();
        setRecording(true);
        timerRef.current = window.setInterval(() => {
          setDurationSeconds((s) => s + 1);
        }, 1000);
        return;
      } catch {
        releaseMediaResources();
      }
    }

    setVoiceError(
      isEn
        ? 'Voice input is not supported in this browser.'
        : 'الإدخال الصوتي غير مدعوم في هذا المتصفح حالياً.'
    );
  }, [
    isEn,
    onTranscript,
    recording,
    releaseMediaResources,
    resolvedLocale,
    resolvedSpeechLang,
    serverSttEnabled,
    transcribing,
  ]);

  const toggleSpeak = useCallback(
    async (messageId: string, rawText: string) => {
      if (playingMessageId === messageId || ttsLoadingId === messageId) {
        stopSpeaking();
        return;
      }

      stopSpeaking();
      const plainText = rawText
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[*_`>#~[\]()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1150);

      if (!plainText) return;

      if (serverTtsEnabled) {
        const controller = new AbortController();
        ttsAbortRef.current = controller;
        setTtsLoadingId(messageId);
        try {
          const res = await api.synthesizeAiSpeech(plainText, resolvedLocale, controller.signal);
          if (controller.signal.aborted) return;
          const bytes = Uint8Array.from(atob(res.audioBase64), (c) => c.charCodeAt(0));
          const blob = new Blob([bytes], { type: res.mimeType || 'audio/mp3' });
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onended = () => stopSpeaking();
          audio.onerror = () => stopSpeaking();
          setTtsLoadingId(null);
          setPlayingMessageId(messageId);
          await audio.play();
          return;
        } catch {
          setTtsLoadingId(null);
          if (controller.signal.aborted) return;
        }
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          const utterance = new SpeechSynthesisUtterance(plainText);
          utterance.lang = resolvedSpeechLang;
          utterance.onend = () => setPlayingMessageId(null);
          utterance.onerror = () => setPlayingMessageId(null);
          setPlayingMessageId(messageId);
          window.speechSynthesis.speak(utterance);
        } catch {
          setPlayingMessageId(null);
        }
      }
    },
    [
      playingMessageId,
      resolvedLocale,
      resolvedSpeechLang,
      serverTtsEnabled,
      stopSpeaking,
      ttsLoadingId,
    ]
  );

  const clearVoiceError = useCallback(() => {
    setVoiceError(null);
  }, []);

  useEffect(() => {
    return () => {
      cancelRecording();
      stopSpeaking();
    };
  }, [cancelRecording, stopSpeaking]);

  return {
    recording,
    transcribing,
    durationSeconds,
    interimText,
    voiceError,
    playingMessageId,
    ttsLoadingId,
    startRecording,
    stopRecording,
    cancelRecording,
    toggleSpeak,
    stopSpeaking,
    clearVoiceError,
  };
}
