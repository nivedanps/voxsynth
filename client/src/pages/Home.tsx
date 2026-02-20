import { useState, useEffect, useRef } from "react";
import { Copy, Trash2, Play, Square, Mic, Settings2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const [text, setText] = useState("");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const { toast } = useToast();

  const synth = window.speechSynthesis;

  useEffect(() => {
    const loadVoices = () => {
      const availableVoices = synth.getVoices();
      setVoices(availableVoices);
      if (availableVoices.length > 0 && !selectedVoice) {
        // Prefer english voices by default if available
        const defaultVoice = availableVoices.find(v => v.lang.startsWith('en')) || availableVoices[0];
        setSelectedVoice(defaultVoice);
      }
    };

    loadVoices();
    if (synth.onvoiceschanged !== undefined) {
      synth.onvoiceschanged = loadVoices;
    }
  }, [synth, selectedVoice]);

  // Keep speaking state in sync with actual synthesis
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isSpeaking) {
      interval = setInterval(() => {
        if (!synth.speaking) {
          setIsSpeaking(false);
          clearInterval(interval);
        }
      }, 50);
    }
    return () => clearInterval(interval);
  }, [isSpeaking, synth]);

  const handlePlay = () => {
    if (!text.trim()) {
      toast({
        title: "No text provided",
        description: "Please enter some text to synthesize.",
        variant: "destructive",
      });
      return;
    }

    // Stop current speech before starting new one
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;

    utterance.onstart = () => {
      setIsSpeaking(true);
    };
    utterance.onend = () => {
      setIsSpeaking(false);
    };
    utterance.onerror = (event) => {
      console.error("SpeechSynthesisUtterance error", event);
      setIsSpeaking(false);
    };

    synth.speak(utterance);
    
    // Fallback for browsers where onstart might be delayed
    setIsSpeaking(true);
  };

  const handleStop = () => {
    if (synth.speaking) {
      synth.cancel();
      setIsSpeaking(false);
    }
  };

  const copyToClipboard = () => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: "Text copied to clipboard",
    });
  };

  const clearText = () => {
    setText("");
    if (synth.speaking) {
      handleStop();
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-8">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl md:text-5xl font-display font-bold tracking-tight bg-gradient-to-br from-white to-white/40 bg-clip-text text-transparent">
            VoxSynth
          </h1>
          <p className="text-muted-foreground font-light tracking-wide">
            Zero-latency neural text-to-audio engine
          </p>
        </div>

        {/* Main Dashboard */}
        <div className="glass-panel rounded-3xl p-6 md:p-8 flex flex-col md:flex-row gap-8">
          
          {/* Left Column: Text Input */}
          <div className="flex-1 flex flex-col gap-4">
            <div className="flex items-center justify-between px-2">
              <label className="text-sm font-medium text-foreground/80 flex items-center gap-2">
                <Mic className="w-4 h-4 text-primary" />
                Input Text
              </label>
              <div className="flex gap-2">
                <button 
                  onClick={copyToClipboard}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                  title="Copy to clipboard"
                  data-testid="button-copy"
                >
                  <Copy className="w-4 h-4 text-muted-foreground hover:text-white" />
                </button>
                <button 
                  onClick={clearText}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                  title="Clear text"
                  data-testid="button-clear"
                >
                  <Trash2 className="w-4 h-4 text-muted-foreground hover:text-white" />
                </button>
              </div>
            </div>
            
            <div className="relative flex-1 group">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Enter text to synthesize into audio..."
                className="glass-input w-full h-full min-h-[250px] md:min-h-full rounded-2xl p-5 resize-none font-sans text-base leading-relaxed placeholder:text-muted-foreground/50"
                data-testid="input-text"
              />
              <div className="absolute bottom-4 right-4 text-xs text-muted-foreground bg-black/40 px-3 py-1 rounded-full backdrop-blur-md border border-white/5">
                {text.length} characters
              </div>
            </div>
          </div>

          {/* Right Column: Controls */}
          <div className="w-full md:w-[320px] flex flex-col gap-6">
            
            {/* Visualizer */}
            <div className="glass rounded-2xl p-6 flex flex-col items-center justify-center min-h-[140px] relative overflow-hidden">
              <div className="absolute inset-0 bg-primary/5 mix-blend-overlay"></div>
              <div className="flex items-end gap-1 h-12 w-full justify-center">
                {Array.from({ length: 15 }).map((_, i) => (
                  <div 
                    key={i} 
                    className={`w-2 md:w-3 bg-gradient-to-t from-primary/80 to-primary rounded-full visualizer-bar ${isSpeaking ? '' : 'paused'}`}
                  ></div>
                ))}
              </div>
              <div className="mt-4 text-xs font-medium uppercase tracking-widest text-primary/80">
                {isSpeaking ? 'Synthesizing...' : 'Ready'}
              </div>
            </div>

            {/* Voice Settings */}
            <div className="glass rounded-2xl p-6 flex flex-col gap-6">
              <div className="flex items-center gap-2 mb-2">
                <Settings2 className="w-4 h-4 text-primary" />
                <h3 className="font-medium text-sm">Engine Parameters</h3>
              </div>

              {/* Voice Selector */}
              <div className="space-y-3">
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Voice</label>
                <select
                  value={selectedVoice?.name || ""}
                  onChange={(e) => {
                    const voice = voices.find(v => v.name === e.target.value);
                    if (voice) setSelectedVoice(voice);
                  }}
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50 text-foreground appearance-none"
                  data-testid="select-voice"
                >
                  {voices.map(voice => (
                    <option key={voice.name} value={voice.name} className="bg-background text-foreground">
                      {voice.name} ({voice.lang})
                    </option>
                  ))}
                </select>
              </div>

              {/* Rate Slider */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Speed</label>
                  <span className="text-xs font-mono bg-white/5 px-2 py-0.5 rounded">{rate}x</span>
                </div>
                <input 
                  type="range" 
                  min="0.5" max="2" step="0.1" 
                  value={rate}
                  onChange={(e) => setRate(parseFloat(e.target.value))}
                  className="w-full"
                  data-testid="slider-rate"
                />
              </div>

              {/* Pitch Slider */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Pitch</label>
                  <span className="text-xs font-mono bg-white/5 px-2 py-0.5 rounded">{pitch}</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="2" step="0.1" 
                  value={pitch}
                  onChange={(e) => setPitch(parseFloat(e.target.value))}
                  className="w-full"
                  data-testid="slider-pitch"
                />
              </div>

              {/* Volume Slider */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Volume</label>
                  <span className="text-xs font-mono bg-white/5 px-2 py-0.5 rounded">{Math.round(volume * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="1" step="0.1" 
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="w-full"
                  data-testid="slider-volume"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={handlePlay}
                className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl font-medium transition-all duration-300 ${
                  isSpeaking 
                    ? 'bg-primary/20 border border-primary/50 text-primary shadow-[0_0_20px_rgba(124,58,237,0.3)] animate-pulse' 
                    : 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl hover:shadow-primary/20 hover:-translate-y-0.5'
                }`}
                data-testid="button-play"
              >
                <Play className="w-5 h-5" fill="currentColor" />
                {isSpeaking ? 'Regenerate' : 'Generate Audio'}
              </button>
              
              <button
                onClick={handleStop}
                disabled={!isSpeaking}
                className="p-4 rounded-2xl bg-destructive/10 hover:bg-destructive/20 border border-destructive/20 text-destructive transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-0.5"
                title="Stop Audio"
                data-testid="button-stop"
              >
                <Square className="w-5 h-5" fill="currentColor" />
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
