import { useState, useEffect, useRef, useCallback } from "react";
import {
  Copy, Trash2, Play, Square, Mic, Globe, Languages,
  Sparkles, Zap, Clock, Volume2, Brain, Waves
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Check, ChevronsUpDown } from "lucide-react";

// ═══════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════

const INDIAN_LANGUAGES = ['hi', 'kn', 'ta', 'te', 'mr', 'gu', 'bn', 'pa', 'ml'];
const LANGUAGE_NAMES: Record<string, string> = {
  'hi': 'Hindi', 'kn': 'Kannada', 'ta': 'Tamil', 'te': 'Telugu',
  'mr': 'Marathi', 'gu': 'Gujarati', 'bn': 'Bengali', 'pa': 'Punjabi',
  'ml': 'Malayalam', 'en': 'English'
};

const LANGUAGE_FLAGS: Record<string, string> = {
  'hi': '🇮🇳', 'kn': '🇮🇳', 'ta': '🇮🇳', 'te': '🇮🇳',
  'mr': '🇮🇳', 'gu': '🇮🇳', 'bn': '🇮🇳', 'pa': '🇮🇳',
  'ml': '🇮🇳', 'en': '🌐'
};

// ═══════════════════════════════════════════════════════════════════
// CLIENT-SIDE TRANSLATION CACHE
// ═══════════════════════════════════════════════════════════════════

const clientCache = new Map<string, string>();
function getClientCacheKey(text: string, lang: string) {
  return `${lang}::${text}`;
}

// ═══════════════════════════════════════════════════════════════════
// NEURAL NETWORK CANVAS — Animated particle system with connections
// ═══════════════════════════════════════════════════════════════════

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  radius: number;
  opacity: number;
  pulseSpeed: number;
  pulseOffset: number;
}

function NeuralNetworkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animRef = useRef<number>(0);
  const mouseRef = useRef({ x: -1000, y: -1000 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Track mouse for interactive glow
    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('mousemove', handleMouseMove);

    // Initialize particles
    const PARTICLE_COUNT = Math.min(80, Math.floor(window.innerWidth * window.innerHeight / 15000));
    const CONNECTION_DISTANCE = 180;
    const particles: Particle[] = [];

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: Math.random() * 2 + 1,
        opacity: Math.random() * 0.5 + 0.2,
        pulseSpeed: Math.random() * 0.02 + 0.01,
        pulseOffset: Math.random() * Math.PI * 2,
      });
    }
    particlesRef.current = particles;

    const drawFrame = (time: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Update & draw particles
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;

        // Wrap around edges
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        // Pulsing glow
        const pulse = Math.sin(time * p.pulseSpeed + p.pulseOffset) * 0.3 + 0.7;
        const finalOpacity = p.opacity * pulse;

        // Draw node glow
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 6);
        gradient.addColorStop(0, `rgba(138, 79, 255, ${finalOpacity * 0.8})`);
        gradient.addColorStop(0.4, `rgba(185, 142, 255, ${finalOpacity * 0.3})`);
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 6, 0, Math.PI * 2);
        ctx.fill();

        // Draw node core
        ctx.fillStyle = `rgba(210, 180, 255, ${finalOpacity})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw connections
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < CONNECTION_DISTANCE) {
            const opacity = (1 - dist / CONNECTION_DISTANCE) * 0.15;
            ctx.strokeStyle = `rgba(138, 79, 255, ${opacity})`;
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      // Mouse proximity glow
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;
      if (mx > 0 && my > 0) {
        for (const p of particles) {
          const dx = p.x - mx;
          const dy = p.y - my;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 200) {
            const brightness = (1 - dist / 200) * 0.4;
            const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 20);
            glow.addColorStop(0, `rgba(45, 212, 191, ${brightness})`);
            glow.addColorStop(1, 'transparent');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      animRef.current = requestAnimationFrame(drawFrame);
    };

    animRef.current = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="neural-canvas" />;
}

// ═══════════════════════════════════════════════════════════════════
// TEAL WAVEFORM SVG — Animated audio waveform visualization
// ═══════════════════════════════════════════════════════════════════

function TealWaveform({ isActive, barCount = 40 }: { isActive: boolean; barCount?: number }) {
  const [heights, setHeights] = useState<number[]>(Array(barCount).fill(4));

  useEffect(() => {
    if (!isActive) {
      setHeights(Array(barCount).fill(4));
      return;
    }

    const interval = setInterval(() => {
      setHeights(prev => prev.map(() =>
        isActive ? Math.random() * 28 + 4 : 4
      ));
    }, 120);

    return () => clearInterval(interval);
  }, [isActive, barCount]);

  return (
    <div className={cn("waveform-container", isActive && "active")}>
      <svg
        width="100%"
        height="40"
        viewBox={`0 0 ${barCount * 6} 40`}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="waveGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="1" />
            <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.2" />
          </linearGradient>
          <filter id="waveGlow">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {heights.map((h, i) => (
          <rect
            key={i}
            x={i * 6}
            y={40 - h}
            width="3"
            height={h}
            rx="1.5"
            fill="url(#waveGrad)"
            filter={isActive ? "url(#waveGlow)" : undefined}
            style={{ transition: 'height 0.12s ease, y 0.12s ease' }}
          />
        ))}
      </svg>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// STATUS LED — Animated status indicator
// ═══════════════════════════════════════════════════════════════════

function StatusLED({ status }: { status: 'standby' | 'translating' | 'synthesizing' }) {
  const config = {
    standby: {
      color: 'bg-white/15',
      glow: '',
      label: 'STANDBY',
      animate: ''
    },
    translating: {
      color: 'bg-amber-400',
      glow: 'shadow-[0_0_12px_rgba(251,191,36,0.7)]',
      label: 'TRANSLATING',
      animate: 'animate-pulse'
    },
    synthesizing: {
      color: 'bg-emerald-400',
      glow: 'shadow-[0_0_12px_rgba(52,211,153,0.7)]',
      label: 'SYNTHESIZING',
      animate: ''
    }
  };
  const c = config[status];

  return (
    <div className="flex items-center gap-2.5">
      <div className={cn("w-2 h-2 rounded-full transition-all duration-500", c.color, c.glow, c.animate)} />
      <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-white/35 font-medium">
        {c.label}
      </span>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// MAIN HOME COMPONENT
// ═══════════════════════════════════════════════════════════════════

export default function Home() {
  const [text, setText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [availableLanguages, setAvailableLanguages] = useState<string[]>([]);

  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);

  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [volume, setVolume] = useState(1);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [activeWordIndex, setActiveWordIndex] = useState<number | null>(null);
  const [translateTimeMs, setTranslateTimeMs] = useState<number | null>(null);

  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const [useFallback, setUseFallback] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { toast } = useToast();
  const synth = window.speechSynthesis;

  // ─── Voice loading ─────────────────────────────────────────────
  useEffect(() => {
    const loadVoices = () => {
      let availableVoices = synth.getVoices();
      setVoices(availableVoices);

      const langs = new Set<string>();
      availableVoices.forEach(v => langs.add(v.lang.split('-')[0]));
      INDIAN_LANGUAGES.forEach(l => langs.add(l));

      const sortedLangs = Array.from(langs).sort((a, b) => {
        const aIsIndian = INDIAN_LANGUAGES.includes(a);
        const bIsIndian = INDIAN_LANGUAGES.includes(b);
        const aIsEnglish = a === 'en';
        const bIsEnglish = b === 'en';
        if (aIsEnglish && !bIsEnglish) return -1;
        if (!aIsEnglish && bIsEnglish) return 1;
        if (aIsIndian && !bIsIndian) return -1;
        if (!aIsIndian && bIsIndian) return 1;
        return a.localeCompare(b);
      });
      setAvailableLanguages(sortedLangs);

      if (!selectedVoice && availableVoices.length > 0) {
        const defaultVoice = availableVoices.find(v => v.lang === 'en-US' && v.name.includes('Google'))
          || availableVoices.find(v => v.lang.startsWith('en'))
          || availableVoices[0];
        setSelectedVoice(defaultVoice);
      }
    };

    loadVoices();
    if (synth.onvoiceschanged !== undefined) {
      synth.onvoiceschanged = loadVoices;
    }
  }, [synth]);

  // ─── Voice selection on language change ────────────────────────
  useEffect(() => {
    if (!selectedLanguage) return;
    const languageVoices = voices.filter(v => v.lang.startsWith(selectedLanguage));

    if (languageVoices.length > 0) {
      setUseFallback(false);
      if (!selectedVoice || !selectedVoice.lang.startsWith(selectedLanguage)) {
        const bestVoice = languageVoices.find(v => v.name.includes('Google')) || languageVoices[0];
        setSelectedVoice(bestVoice);
      }
    } else {
      setUseFallback(true);
      setSelectedVoice(null);
    }
  }, [selectedLanguage, voices, selectedVoice]);

  // ─── Reset translation on language change ──────────────────────
  useEffect(() => {
    setTranslatedText("");
    setTranslateTimeMs(null);
  }, [selectedLanguage]);

  // ─── Fallback audio player ─────────────────────────────────────
  const playFallbackAudio = async (textToPlay: string, langCode: string) => {
    if (fallbackAudioRef.current) {
      fallbackAudioRef.current.pause();
      URL.revokeObjectURL(fallbackAudioRef.current.src);
      fallbackAudioRef.current = null;
    }

    try {
      setIsSpeaking(true);
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToPlay, lang: langCode })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.details || "TTS failed");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      fallbackAudioRef.current = audio;
      audio.playbackRate = rate;
      audio.volume = volume;

      audio.onended = () => {
        setIsSpeaking(false);
        setActiveWordIndex(null);
        URL.revokeObjectURL(url);
      };
      audio.onerror = () => {
        setIsSpeaking(false);
        URL.revokeObjectURL(url);
        toast({ title: "Playback Error", description: "Could not play audio from cloud service.", variant: "destructive" });
      };
      await audio.play();
    } catch (error: any) {
      setIsSpeaking(false);
      console.error("TTS Playback Error:", error);
      toast({
        title: "Synthesis Failed",
        description: error.message || "Could not generate audio. Please try again.",
        variant: "destructive"
      });
    }
  };

  // ─── Translate + Speak pipeline ────────────────────────────────
  const translateAndSpeak = useCallback(async (inputText: string, targetLang: string) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    let textToSpeak = inputText;

    try {
      if (targetLang !== 'en') {
        const cacheKey = getClientCacheKey(inputText, targetLang);
        const cached = clientCache.get(cacheKey);

        if (cached) {
          textToSpeak = cached;
          setTranslatedText(cached);
          setTranslateTimeMs(0);
        } else {
          setIsTranslating(true);
          const startTime = performance.now();

          const res = await fetch('/api/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: inputText, targetLang }),
            signal: controller.signal
          });

          if (controller.signal.aborted) return;
          setIsTranslating(false);

          if (res.ok) {
            const data = await res.json();
            textToSpeak = data.translatedText;
            setTranslatedText(textToSpeak);
            const elapsed = Math.round(performance.now() - startTime);
            setTranslateTimeMs(data.translateTimeMs || elapsed);
            clientCache.set(cacheKey, textToSpeak);
          } else {
            throw new Error("Translation failed");
          }
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setIsTranslating(false);
      setIsSpeaking(false);
      toast({ title: "Translation Failed", description: "Audio aborted to ensure accuracy.", variant: "destructive" });
      return;
    }

    if (controller.signal.aborted) return;

    if (useFallback) {
      playFallbackAudio(textToSpeak, targetLang);
    } else {
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang;
      } else {
        utterance.lang = targetLang === 'en' ? 'en-US' : targetLang + '-IN';
      }
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = volume;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => { setIsSpeaking(false); setActiveWordIndex(null); synth.cancel(); };
      utterance.onerror = () => { setIsSpeaking(false); playFallbackAudio(textToSpeak, targetLang); };
      utterance.onboundary = (event) => { if (event.name === 'word') setActiveWordIndex(event.charIndex); };

      if (synth.paused) synth.resume();
      synth.speak(utterance);
      setIsSpeaking(true);
    }
  }, [useFallback, selectedVoice, rate, pitch, volume, synth, toast]);

  const handlePlay = async () => {
    if (!text.trim()) {
      toast({ title: "Input Required", description: "Please enter some text first.", variant: "destructive" });
      return;
    }
    stopAudio();
    setTranslatedText("");
    setActiveWordIndex(null);
    setTranslateTimeMs(null);
    await translateAndSpeak(text, selectedLanguage);
  };

  const stopAudio = () => {
    if (synth.speaking) synth.cancel();
    if (fallbackAudioRef.current) { fallbackAudioRef.current.pause(); fallbackAudioRef.current = null; }
    if (abortControllerRef.current) { abortControllerRef.current.abort(); abortControllerRef.current = null; }
    setIsSpeaking(false);
    setIsTranslating(false);
    setActiveWordIndex(null);
  };

  const copyToClipboard = () => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: "Text copied to clipboard." });
  };

  const clearAll = () => {
    setText("");
    setTranslatedText("");
    setTranslateTimeMs(null);
    stopAudio();
  };

  const currentStatus = isSpeaking ? 'synthesizing' : isTranslating ? 'translating' : 'standby';

  // ═══════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════

  return (
    <>
      {/* Background layers */}
      <NeuralNetworkCanvas />
      <div className="floating-spheres">
        <div className="sphere sphere-1" />
        <div className="sphere sphere-2" />
        <div className="sphere sphere-3" />
      </div>
      <div className="noise-overlay" />

      {/* Main app */}
      <div className="min-h-screen w-full flex items-center justify-center p-3 sm:p-6 lg:p-8 relative z-10">
        <div className="w-full max-w-[1280px] mx-auto flex flex-col gap-5 animate-entrance">

          {/* ─── HEADER ─────────────────────────────────────── */}
          <header className="flex flex-col items-center justify-center text-center space-y-3 mb-2">
            <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full glass-card text-xs font-semibold tracking-wider uppercase cursor-default group hover:border-[rgba(138,79,255,0.3)] transition-all duration-500">
              <Brain className="w-3.5 h-3.5 text-[#b98eff] group-hover:text-[#8a4fff] transition-colors" />
              <span className="bg-gradient-to-r from-[#b98eff] to-[#8a4fff] bg-clip-text text-transparent">
                VoxSynth Ultra
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#8a4fff] animate-pulse shadow-[0_0_8px_rgba(138,79,255,0.8)]" />
            </div>
            <h1
              className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-[-0.04em] text-glow pb-1"
              style={{
                fontFamily: "'Space Grotesk', 'Inter', sans-serif",
                background: 'linear-gradient(135deg, #ffffff 0%, #d4bfff 40%, #b98eff 70%, #8a4fff 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              VoxSynth
            </h1>
            <p className="text-white/25 text-sm tracking-wide max-w-md font-light">
              Neural voice synthesis with real-time translation across 10+ languages
            </p>
          </header>

          {/* ─── MAIN GLASS CARD ────────────────────────────── */}
          <div className="glass-card rounded-[1.75rem] p-[2px] shadow-[0_20px_80px_rgba(0,0,0,0.5)] overflow-hidden">
            <div className="flex flex-col lg:flex-row rounded-[calc(1.75rem-2px)] overflow-hidden">

              {/* ═══ LEFT COLUMN — Input + Translation ═══════ */}
              <div className="flex-1 flex flex-col min-w-0">

                {/* Input Section */}
                <div className="flex-1 p-5 md:p-7 flex flex-col gap-4 relative min-h-[280px]">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold tracking-[0.15em] text-[#b98eff]/70 uppercase flex items-center gap-2">
                      <Mic className="w-3.5 h-3.5 text-[#8a4fff]" />
                      Input Source
                    </label>
                    <div className="flex gap-1">
                      <button
                        onClick={copyToClipboard}
                        className="h-8 w-8 flex items-center justify-center text-white/25 hover:text-white/70 hover:bg-white/5 rounded-lg transition-all duration-300"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={clearAll}
                        className="h-8 w-8 flex items-center justify-center text-white/25 hover:text-red-400 hover:bg-red-500/8 rounded-lg transition-all duration-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="relative flex-1">
                    <textarea
                      id="input-source"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Type or paste your text here..."
                      className="glass-input-field w-full h-full rounded-xl p-5 text-lg md:text-xl font-light leading-relaxed resize-none border-0"
                      style={{ fontFamily: "'Inter', sans-serif" }}
                    />
                    <div className="absolute bottom-3 right-4 flex items-center gap-3 pointer-events-none">
                      <span className="text-[10px] font-mono text-white/15">{text.length} chars</span>
                    </div>
                  </div>
                </div>

                {/* Translation Output Section */}
                <div className="h-[240px] translation-section border-t border-[#2dd4bf]/15 p-5 md:p-7 flex flex-col gap-3 relative overflow-hidden">

                  {/* Animated teal accent line at top */}
                  <div className="absolute top-0 left-0 right-0 h-[1px] translation-glow-line" />

                  {/* Teal waveform at bottom */}
                  <TealWaveform isActive={isSpeaking} />

                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center gap-2.5 text-[11px] font-bold tracking-[0.15em] uppercase">
                      <div className="w-6 h-6 rounded-md bg-[#2dd4bf]/10 border border-[#2dd4bf]/20 flex items-center justify-center">
                        <Globe className="w-3.5 h-3.5 text-[#2dd4bf]" />
                      </div>
                      <span className={cn(
                        "transition-colors duration-300",
                        isTranslating ? "text-amber-400 animate-pulse" :
                          translatedText ? "text-[#2dd4bf] text-glow-teal" :
                            "text-white/50"
                      )}>
                        {isTranslating ? 'Translating...' :
                          translatedText ? `Translated to ${LANGUAGE_NAMES[selectedLanguage] || selectedLanguage}` :
                            'Translation Output'}
                      </span>
                    </div>
                    {translateTimeMs !== null && (
                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#2dd4bf]/50 bg-[#2dd4bf]/[0.06] px-3 py-1 rounded-full border border-[#2dd4bf]/15">
                        <Clock className="w-2.5 h-2.5" />
                        {translateTimeMs === 0 ? (
                          <span className="text-[#2dd4bf]/80">⚡ cached</span>
                        ) : (
                          <span>{translateTimeMs}ms</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 rounded-xl translation-content-box p-4 overflow-y-auto relative z-10">
                    {isTranslating ? (
                      <div className="h-full flex items-center justify-center">
                        <div className="flex items-center gap-4">
                          <div className="flex gap-1.5">
                            {[0, 1, 2].map(i => (
                              <div
                                key={i}
                                className="w-2.5 h-2.5 rounded-full animate-bounce"
                                style={{
                                  animationDelay: `${i * 150}ms`,
                                  background: i === 0 ? '#8a4fff' : i === 1 ? '#b98eff' : '#2dd4bf',
                                  boxShadow: `0 0 10px ${i === 0 ? 'rgba(138,79,255,0.5)' : i === 1 ? 'rgba(185,142,255,0.5)' : 'rgba(45,212,191,0.5)'}`
                                }}
                              />
                            ))}
                          </div>
                          <span className="text-white/40 text-sm">Processing neural translation...</span>
                        </div>
                      </div>
                    ) : translatedText ? (
                      <p className="text-[17px] text-white/90 font-medium leading-relaxed animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {translatedText}
                      </p>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center gap-3 relative">
                        {/* Animated scan line */}
                        <div className="translation-scan-line" />
                        <Waves className="w-5 h-5 text-[#2dd4bf]/25" />
                        <span className="text-white/25 text-sm font-medium tracking-wide">
                          Translation will appear here automatically
                        </span>
                        <span className="text-white/10 text-[10px] font-mono tracking-widest uppercase">
                          Select a language & hit synthesize
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* ═══ RIGHT COLUMN — Controls ═════════════════ */}
              <div className="w-full lg:w-[400px] bg-black/50 backdrop-blur-xl p-5 md:p-7 flex flex-col gap-6 border-t lg:border-t-0 lg:border-l border-white/10">

                {/* Visualizer Panel */}
                <div className="glass-card-inner rounded-2xl h-[140px] relative overflow-hidden flex flex-col items-center justify-center">
                  {/* Inner noise texture */}
                  <div
                    className="absolute inset-0 opacity-[0.04] mix-blend-overlay"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
                    }}
                  />

                  {/* Visualizer bars */}
                  <div className="relative z-10 flex items-end justify-center gap-[3px] h-14 w-full px-10">
                    {Array.from({ length: 20 }).map((_, i) => (
                      <div
                        key={i}
                        className={cn(
                          "visualizer-bar rounded-full transition-all duration-300",
                          !isSpeaking && "paused"
                        )}
                        style={{
                          animationDelay: `${i * 0.07}s`,
                          height: isSpeaking ? `${Math.random() * 60 + 20}%` : '3px',
                          width: '3px',
                          background: isSpeaking
                            ? `linear-gradient(to top, #8a4fff, #b98eff, #e040fb)`
                            : 'rgba(138, 79, 255, 0.15)',
                          boxShadow: isSpeaking
                            ? '0 0 12px rgba(138, 79, 255, 0.5)'
                            : 'none',
                        }}
                      />
                    ))}
                  </div>

                  {/* Status LED */}
                  <div className="relative z-10 mt-3">
                    <StatusLED status={currentStatus} />
                  </div>
                </div>

                {/* Controls */}
                <div className="space-y-6 delay-100 animate-entrance flex-1">

                  {/* Target Language */}
                  <div className="space-y-2.5">
                    <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] flex items-center gap-2">
                      <Languages className="w-3 h-3 text-[#8a4fff]/60" />
                      Target Language
                    </label>
                    <div className="relative group">
                      <select
                        id="target-language"
                        value={selectedLanguage}
                        onChange={(e) => setSelectedLanguage(e.target.value)}
                        className="glass-select w-full rounded-xl px-4 py-3 text-sm text-white cursor-pointer appearance-none relative z-10 font-medium"
                      >
                        {availableLanguages.map(lang => (
                          <option key={lang} value={lang} className="bg-[#0c0a1a] text-white">
                            {LANGUAGE_FLAGS[lang] || '🌍'} {LANGUAGE_NAMES[lang] || lang.toUpperCase()}
                          </option>
                        ))}
                      </select>
                      <ChevronsUpDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 pointer-events-none group-hover:text-[#8a4fff]/60 transition-colors" />
                    </div>
                  </div>

                  {/* Neural Voice Selector */}
                  {!useFallback && (
                    <div className="space-y-2.5">
                      <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] flex items-center gap-2">
                        <Zap className="w-3 h-3 text-amber-400/60" />
                        Neural Voice
                      </label>

                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            role="combobox"
                            className="w-full justify-between bg-white/[0.03] border-white/[0.06] text-white hover:bg-white/[0.06] hover:text-white h-11 rounded-xl hover:border-[rgba(138,79,255,0.25)] transition-all duration-300"
                          >
                            <span className="truncate text-sm opacity-80 font-medium">
                              {selectedVoice ? selectedVoice.name : "Select Voice..."}
                            </span>
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-20" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[320px] p-0 bg-[#0c0a1a] border-white/[0.08] shadow-[0_20px_60px_rgba(0,0,0,0.6)] max-h-[300px] overflow-y-auto z-50 rounded-xl">
                          <Command className="bg-transparent">
                            <CommandInput placeholder="Search voice..." className="text-white border-b border-white/[0.04]" />
                            <CommandList>
                              <CommandEmpty>No voices available.</CommandEmpty>
                              <CommandGroup>
                                {voices
                                  .filter(v => v.lang.startsWith(selectedLanguage))
                                  .map((voice) => (
                                    <CommandItem
                                      key={voice.name}
                                      value={voice.name}
                                      onSelect={() => setSelectedVoice(voice)}
                                      className="data-[selected='true']:bg-white/[0.06] text-white cursor-pointer py-2.5"
                                    >
                                      <Check className={cn("mr-2 h-3 w-3 text-[#8a4fff]", selectedVoice?.name === voice.name ? "opacity-100" : "opacity-0")} />
                                      <span className="text-sm font-medium">{voice.name}</span>
                                    </CommandItem>
                                  ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>
                  )}

                  {/* Cloud Fallback Notice */}
                  {useFallback && (
                    <div className="p-3.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/15 text-xs text-amber-200/80 leading-relaxed flex items-start gap-2.5 animate-in fade-in zoom-in duration-300">
                      <Waves className="w-4 h-4 text-amber-500/80 mt-0.5 shrink-0" />
                      <div>
                        <span className="font-bold text-amber-400 block mb-0.5 text-[11px] tracking-wide">Cloud Stream Active</span>
                        <span className="text-white/35">Streaming high-fidelity audio from neural cloud (local voice unavailable).</span>
                      </div>
                    </div>
                  )}

                  {/* Speed & Pitch Sliders */}
                  <div className="grid grid-cols-2 gap-5 pt-1">
                    <div className="space-y-3">
                      <div className="flex justify-between items-end">
                        <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/25">Speed</label>
                        <span className="text-[10px] font-mono text-[#8a4fff] bg-[#8a4fff]/10 px-2 py-0.5 rounded-md font-semibold">{rate}x</span>
                      </div>
                      <input
                        type="range" min="0.5" max="2" step="0.1"
                        value={rate} onChange={(e) => setRate(parseFloat(e.target.value))}
                      />
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between items-end">
                        <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/25">Pitch</label>
                        <span className="text-[10px] font-mono text-[#8a4fff] bg-[#8a4fff]/10 px-2 py-0.5 rounded-md font-semibold">{pitch}</span>
                      </div>
                      <input
                        type="range" min="0" max="2" step="0.1"
                        value={pitch} onChange={(e) => setPitch(parseFloat(e.target.value))}
                      />
                    </div>
                  </div>

                  {/* Volume */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/25 flex items-center gap-1.5">
                        <Volume2 className="w-3 h-3 text-white/20" />
                        Volume
                      </label>
                      <span className="text-[10px] font-mono text-[#8a4fff] bg-[#8a4fff]/10 px-2 py-0.5 rounded-md font-semibold">{Math.round(volume * 100)}%</span>
                    </div>
                    <input
                      type="range" min="0" max="1" step="0.05"
                      value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))}
                    />
                  </div>
                </div>

                {/* ─── SYNTHESIZE BUTTON ───────────────────── */}
                <div className="mt-auto pt-4 delay-200 animate-entrance">
                  <button
                    id="synthesize-btn"
                    onClick={isSpeaking ? stopAudio : handlePlay}
                    disabled={isTranslating}
                    className={cn(
                      "w-full h-[52px] rounded-xl font-bold text-sm tracking-[0.2em] uppercase flex items-center justify-center gap-3 transition-all duration-400",
                      isTranslating
                        ? "synth-btn-loading text-amber-400/80"
                        : isSpeaking
                          ? "synth-btn-stop text-red-400"
                          : "synth-btn text-white"
                    )}
                    style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif" }}
                  >
                    {isTranslating ? (
                      <> <Globe className="w-4 h-4 animate-spin" /> Translating </>
                    ) : isSpeaking ? (
                      <> <Square fill="currentColor" className="w-3.5 h-3.5" /> Stop Playback </>
                    ) : (
                      <> <Play fill="currentColor" className="w-4 h-4" /> Synthesize Audio </>
                    )}
                  </button>
                </div>

              </div>
            </div>
          </div>

          {/* Footer micro-text */}
          <div className="text-center text-[10px] text-white/10 font-mono tracking-widest uppercase mt-2">
            made  by NIVEDAN
          </div>
        </div>
      </div>
    </>
  );
}
