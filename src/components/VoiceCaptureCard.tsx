import React, { useEffect, useRef } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Send,
  Square,
  X,
} from "lucide-react";
import type { SpeechLanguage } from "../types";

interface VoiceCaptureCardProps {
  language: SpeechLanguage;
  onLanguageChange: (lang: SpeechLanguage) => void;
  orderText: string;
  onOrderTextChange: (text: string) => void;
  interimText: string;
  isListening: boolean;
  isMicSupported: boolean;
  isMicBlocked: boolean;
  micError: string | null;
  onDismissMicError: () => void;
  apiError: string | null;
  onDismissApiError: () => void;
  isExtracting: boolean;
  autoExtractOnStop: boolean;
  onToggleAutoExtract: (val: boolean) => void;
  appendMode: boolean;
  onToggleAppendMode: (val: boolean) => void;
  onToggleMic: () => void;
  onExtract: (textOverride?: string) => void;
}

const SAMPLE_ORDERS: Array<{ label: string; lang: SpeechLanguage; text: string }> = [
  {
    label: "Hindi Sample",
    lang: "hi-IN",
    text: "दो किलो चीनी 45 रुपये किलो, एक लीटर अमूल दूध 66 रुपये, और तीन पैकेट मैगी 14 वाले",
  },
  {
    label: "Hinglish Sample",
    lang: "hi-IN",
    text: "2 kg aata 90 rupaye, ek packet Parle-G 10 rs, aadha kilo paneer 210",
  },
  {
    label: "English Sample",
    lang: "en-IN",
    text: "3 cold coffees at 120 each, 2 paneer tikka 260 per plate, 1 water bottle 20",
  },
];

export const VoiceCaptureCard: React.FC<VoiceCaptureCardProps> = ({
  language,
  onLanguageChange,
  orderText,
  onOrderTextChange,
  interimText,
  isListening,
  isMicSupported,
  isMicBlocked,
  micError,
  onDismissMicError,
  apiError,
  onDismissApiError,
  isExtracting,
  autoExtractOnStop,
  onToggleAutoExtract,
  appendMode,
  onToggleAppendMode,
  onToggleMic,
  onExtract,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isMicBlocked || !isMicSupported) {
      textareaRef.current?.focus();
    }
  }, [isMicBlocked, isMicSupported]);

  const displayValue = isListening
    ? [orderText, interimText].filter(Boolean).join(" ")
    : orderText;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (orderText.trim() && !isExtracting) {
        onExtract();
      }
    }
  };

  return (
    <section
      aria-label="Voice and text order input"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Voice & Order Entry
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Speak in Hindi, Hinglish, or English — or type items directly below
          </p>
        </div>

        <div
          role="group"
          aria-label="Speech recognition language"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            onClick={() => onLanguageChange("hi-IN")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              language === "hi-IN"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            हिन्दी / Hinglish
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange("en-IN")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              language === "en-IN"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            English (IN)
          </button>
        </div>
      </div>

      {/* Voice Trigger & Live Status */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-3">
        <button
          type="button"
          onClick={onToggleMic}
          disabled={!isMicSupported || isExtracting}
          className={`min-h-[52px] px-5 py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2.5 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
            !isMicSupported
              ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
              : isListening
                ? "bg-rose-600 hover:bg-rose-700 text-white focus-visible:ring-rose-500 active:scale-[0.99]"
                : "bg-emerald-600 hover:bg-emerald-700 text-white focus-visible:ring-emerald-600 active:scale-[0.99]"
          }`}
        >
          {!isMicSupported ? (
            <>
              <MicOff className="w-5 h-5" />
              <span>Mic Unavailable</span>
            </>
          ) : isListening ? (
            <>
              <Square className="w-4 h-4 fill-current" />
              <span>Stop Listening</span>
              <span className="flex items-center gap-0.5 ml-1 h-4" aria-hidden="true">
                <span className="w-0.5 h-3 bg-white/90 rounded-full animate-voice-bar" />
                <span
                  className="w-0.5 h-4 bg-white/90 rounded-full animate-voice-bar"
                  style={{ animationDelay: "150ms" }}
                />
                <span
                  className="w-0.5 h-2.5 bg-white/90 rounded-full animate-voice-bar"
                  style={{ animationDelay: "300ms" }}
                />
              </span>
            </>
          ) : (
            <>
              <Mic className="w-5 h-5" />
              <span>{language === "hi-IN" ? "बोलकर जोड़ें · Speak Order" : "Tap to Speak Order"}</span>
            </>
          )}
        </button>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none min-h-[36px]">
            <input
              type="checkbox"
              checked={autoExtractOnStop}
              onChange={(e) => onToggleAutoExtract(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Auto-extract on stop</span>
          </label>

          <div
            role="group"
            aria-label="Bill update mode"
            className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md"
          >
            <button
              type="button"
              onClick={() => onToggleAppendMode(true)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                appendMode ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Add to Bill
            </button>
            <button
              type="button"
              onClick={() => onToggleAppendMode(false)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                !appendMode ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Replace Bill
            </button>
          </div>
        </div>
      </div>

      {/* Mic Warning / Blocked Notice */}
      {micError && (
        <div
          role="alert"
          className="mb-3 flex items-start justify-between gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{micError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissMicError}
            aria-label="Dismiss microphone notice"
            className="text-amber-700 hover:text-amber-900 p-0.5 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Gemini API Error */}
      {apiError && (
        <div
          role="alert"
          className="mb-3 flex items-start justify-between gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{apiError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissApiError}
            aria-label="Dismiss API error"
            className="text-rose-700 hover:text-rose-900 p-0.5 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Fallback & Live Order Textarea */}
      <div className="relative">
        <label htmlFor="order-transcript-input" className="sr-only">
          Spoken or typed customer order
        </label>
        <textarea
          ref={textareaRef}
          id="order-transcript-input"
          rows={3}
          value={displayValue}
          readOnly={isListening}
          onChange={(e) => onOrderTextChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            language === "hi-IN"
              ? 'बोलें या टाइप करें: जैसे "2 किलो चीनी 90 रुपये, 1 लीटर दूध 66, 3 मैगी 14 वाली"'
              : 'Speak or type order: e.g. "2 kg sugar 90, 1 Amul butter 58, 3 Maggi 14 each"'
          }
          className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors resize-y ${
            isListening
              ? "border-rose-300 bg-rose-50/40 focus:ring-rose-500/30"
              : "border-slate-200 bg-slate-50/60 focus:bg-white focus:border-emerald-500 focus:ring-emerald-500/20"
          }`}
        />
      </div>

      {/* Bottom Action Row + Quick Samples */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400 mr-1">Try:</span>
          {SAMPLE_ORDERS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              disabled={isListening || isExtracting}
              onClick={() => {
                onLanguageChange(sample.lang);
                onOrderTextChange(sample.text);
                onExtract(sample.text);
              }}
              className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {orderText.trim() && !isListening && (
            <button
              type="button"
              onClick={() => onOrderTextChange("")}
              className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              Clear Text
            </button>
          )}
          <button
            type="button"
            disabled={!displayValue.trim() || isExtracting || isListening}
            onClick={() => onExtract()}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            {isExtracting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Extracting Items...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Extract to Bill</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
