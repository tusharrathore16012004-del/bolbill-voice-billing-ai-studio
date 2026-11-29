import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechLanguage } from "../types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function normalizeToken(word: string): string {
  return word.toLowerCase().replace(/[.,!?;:"'()।]+/g, "");
}

/**
 * Merges two speech segments while stripping overlapping boundary words
 * or duplicate cumulative segments emitted by browser SpeechRecognition engines.
 */
function mergeSpeechSegments(base: string, addition: string): string {
  const cleanBase = base.trim();
  const cleanAdd = addition.trim();
  if (!cleanBase) return cleanAdd;
  if (!cleanAdd) return cleanBase;

  const baseLower = cleanBase.toLowerCase();
  const addLower = cleanAdd.toLowerCase();

  if (baseLower === addLower || baseLower.endsWith(addLower)) {
    return cleanBase;
  }
  if (addLower.startsWith(baseLower)) {
    return cleanAdd;
  }

  const baseWords = cleanBase.split(/\s+/);
  const addWords = cleanAdd.split(/\s+/);
  const maxOverlap = Math.min(baseWords.length, addWords.length);

  for (let overlap = maxOverlap; overlap >= 1; overlap--) {
    let matches = true;
    for (let i = 0; i < overlap; i++) {
      if (
        normalizeToken(baseWords[baseWords.length - overlap + i]) !==
        normalizeToken(addWords[i])
      ) {
        matches = false;
        break;
      }
    }
    if (matches) {
      const remaining = addWords.slice(overlap).join(" ");
      return remaining ? `${cleanBase} ${remaining}` : cleanBase;
    }
  }

  return `${cleanBase} ${cleanAdd}`;
}

/**
 * Removes adjacent repeated phrase blocks (e.g. "2 kilo chini 2 kilo chini")
 * that mobile/Android Web Speech APIs frequently duplicate on stop.
 */
function collapseRepeatedBlocks(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return text.trim();

  let current = words;
  let changed = true;

  while (changed) {
    changed = false;
    const maxBlock = Math.floor(current.length / 2);
    for (let size = maxBlock; size >= 2; size--) {
      for (let start = 0; start <= current.length - size * 2; start++) {
        let same = true;
        for (let k = 0; k < size; k++) {
          if (normalizeToken(current[start + k]) !== normalizeToken(current[start + size + k])) {
            same = false;
            break;
          }
        }
        if (same) {
          current = [...current.slice(0, start + size), ...current.slice(start + size * 2)];
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }

  // Also collapse immediate single-word stuttering from speech engines (e.g. "sugar sugar")
  const dedupedWords: string[] = [];
  for (const w of current) {
    const prev = dedupedWords[dedupedWords.length - 1];
    if (prev && normalizeToken(prev) === normalizeToken(w) && normalizeToken(w).length > 0) {
      continue;
    }
    dedupedWords.push(w);
  }

  return dedupedWords.join(" ").trim();
}

export interface UseSpeechOrderOptions {
  language: SpeechLanguage;
  onFinalTranscript: (transcript: string) => void;
}

export function useSpeechOrder({ language, onFinalTranscript }: UseSpeechOrderOptions) {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isListening, setIsListening] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [micError, setMicError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const finalBufferRef = useRef<string>("");
  const interimBufferRef = useRef<string>("");
  const sessionFinalizedRef = useRef<boolean>(false);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors when already stopped
      }
    }
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setIsBlocked(true);
      setMicError(
        "Voice recognition is not supported in this browser. Type your order in the box below."
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }

    setMicError(null);
    setInterimText("");
    finalBufferRef.current = "";
    interimBufferRef.current = "";
    sessionFinalizedRef.current = false;

    try {
      const recognition = new Ctor();
      recognition.lang = language;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setIsBlocked(false);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalTranscript = "";
        let interimTranscript = "";

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = (result[0]?.transcript ?? "").trim();
          if (!text) continue;

          if (result.isFinal) {
            finalTranscript = mergeSpeechSegments(finalTranscript, text);
          } else {
            interimTranscript = mergeSpeechSegments(interimTranscript, text);
          }
        }

        finalBufferRef.current = collapseRepeatedBlocks(finalTranscript);
        interimBufferRef.current = collapseRepeatedBlocks(interimTranscript);

        const livePreview = mergeSpeechSegments(
          finalBufferRef.current,
          interimBufferRef.current
        );
        setInterimText(collapseRepeatedBlocks(livePreview));
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const code = event.error;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setIsBlocked(true);
          setMicError(
            "Microphone access is blocked or denied. Allow mic permission in your browser, or type the order in the text box below."
          );
        } else if (code === "audio-capture") {
          setIsBlocked(true);
          setMicError("No microphone was found on this device. Please type your order below.");
        } else if (code === "no-speech") {
          setMicError("No speech was detected. Tap the mic and speak clearly, or type below.");
        } else if (code === "network") {
          setMicError(
            "Browser speech service hit a network error. Please type your order in the text box below."
          );
        } else if (code !== "aborted") {
          setMicError(`Voice capture error (${code}). You can type your order below.`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        if (sessionFinalizedRef.current) return;
        sessionFinalizedRef.current = true;

        const cleanFinal = finalBufferRef.current.trim();
        const cleanInterim = interimBufferRef.current.trim();
        const merged = cleanFinal
          ? mergeSpeechSegments(cleanFinal, cleanInterim)
          : cleanInterim;
        const output = collapseRepeatedBlocks(merged);

        finalBufferRef.current = "";
        interimBufferRef.current = "";
        setInterimText("");

        if (output) {
          onFinalRef.current(output);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setIsBlocked(true);
      setMicError(
        "Unable to start microphone capture in this environment. Type your order below instead."
      );
    }
  }, [language]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return {
    isSupported,
    isListening,
    isBlocked,
    interimText,
    micError,
    setMicError,
    startListening,
    stopListening,
    toggleListening,
  };
}
