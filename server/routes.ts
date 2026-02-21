import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { translateText } from "./translation"; // Eagerly import to pre-warm

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.post("/api/translate", async (req, res) => {
    try {
      const { text, targetLang } = req.body;

      if (!text || !targetLang) {
        return res.status(400).json({ message: "Text and target language are required" });
      }

      const startTime = Date.now();
      const translatedText = await translateText(text, targetLang);
      const elapsed = Date.now() - startTime;

      // Include timing info for client-side performance tracking
      res.json({ translatedText, translateTimeMs: elapsed });
    } catch (error) {
      console.error("Translation route error:", error);
      res.status(500).json({ message: "Translation failed" });
    }
  });

  // TTS Proxy - handles both GET and POST
  // Supports chunked streaming for long text via sentence and word splitting
  const handleTTS = async (req: any, res: any) => {
    try {
      const text = req.method === "POST" ? req.body.text : req.query.text;
      const lang = req.method === "POST" ? req.body.lang : req.query.lang;

      if (!text || !lang) {
        return res.status(400).json({ message: "text and lang are required" });
      }

      const textStr = text as string;
      const langStr = lang as string;

      // Google TTS has a ~200 char limit per request
      // We use 150 to be safe with multi-byte characters and prevent 400 errors
      if (textStr.length > 150) {
        const chunks = splitTextForTTS(textStr);
        const audioBuffers: Buffer[] = [];

        // Fetch all chunks in parallel for speed
        const promises = chunks.map(chunk => fetchTTSAudio(chunk, langStr));
        const results = await Promise.all(promises);

        for (const buf of results) {
          audioBuffers.push(buf);
        }

        const combined = Buffer.concat(audioBuffers);
        res.set("Content-Type", "audio/mpeg");
        res.set("Cache-Control", "public, max-age=3600");
        res.send(combined);
      } else {
        const audioBuffer = await fetchTTSAudio(textStr, langStr);
        res.set("Content-Type", "audio/mpeg");
        res.set("Cache-Control", "public, max-age=3600");
        res.send(audioBuffer);
      }
    } catch (error: any) {
      console.error("TTS proxy error:", error);
      res.status(500).json({ message: "TTS failed", details: error.message });
    }
  };

  app.get("/api/tts", handleTTS);
  app.post("/api/tts", handleTTS);

  return httpServer;
}

// ─── TTS helper functions ──────────────────────────────────────────────

function splitTextForTTS(text: string): string[] {
  console.log(`[TTS] Splitting text length: ${text.length}`);
  // First split by common sentence/phrase boundaries and newlines
  const sentences = text.match(/[^.!?,;:।\n]+[.!?।\n]*\s*/g) || [text];
  const chunks: string[] = [];
  let currentChunk = "";

  const LIMIT = 150; // Safer limit for complex languages

  for (const sentence of sentences) {
    if (sentence.length > LIMIT) {
      if (currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = "";
      }

      const words = sentence.split(/\s+/);
      for (const word of words) {
        if (currentChunk.length + word.length + 1 > LIMIT) {
          if (currentChunk) chunks.push(currentChunk.trim());
          currentChunk = word;
          if (currentChunk.length > LIMIT) {
            console.log(`[TTS] WARNING: Oversized word: "${currentChunk.substring(0, 20)}..."`);
            while (currentChunk.length > LIMIT) {
              chunks.push(currentChunk.substring(0, LIMIT));
              currentChunk = currentChunk.substring(LIMIT);
            }
          }
        } else {
          currentChunk = currentChunk ? `${currentChunk} ${word}` : word;
        }
      }
    } else if (currentChunk.length + sentence.length > LIMIT) {
      if (currentChunk) chunks.push(currentChunk.trim());
      currentChunk = sentence;
    } else {
      currentChunk += sentence;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  console.log(`[TTS] Created ${chunks.length} chunks`);
  return chunks;
}

async function fetchTTSAudio(text: string, lang: string): Promise<Buffer> {
  console.log(`[TTS] Fetching audio (${text.length} chars) in ${lang}`);
  const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(text)}`;

  const response = await fetch(ttsUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      "Referer": "https://translate.google.com/",
    },
  });

  if (!response.ok) {
    console.error(`[TTS] Google TTS error ${response.status} for text: "${text.substring(0, 50)}..."`);
    throw new Error(`Google TTS responded with ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
