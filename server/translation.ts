import { translate } from 'google-translate-api-x';

// ─── In-memory LRU translation cache ───────────────────────────────────
interface CacheEntry {
    translatedText: string;
    timestamp: number;
}

const CACHE_MAX_SIZE = 200;
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

const translationCache = new Map<string, CacheEntry>();

function getCacheKey(text: string, targetLang: string): string {
    return `${targetLang}::${text}`;
}

function getCached(text: string, targetLang: string): string | null {
    const key = getCacheKey(text, targetLang);
    const entry = translationCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
        translationCache.delete(key);
        return null;
    }
    // Move to end (LRU)
    translationCache.delete(key);
    translationCache.set(key, entry);
    return entry.translatedText;
}

function setCache(text: string, targetLang: string, translatedText: string) {
    const key = getCacheKey(text, targetLang);
    // Evict oldest if at capacity
    if (translationCache.size >= CACHE_MAX_SIZE) {
        const firstKey = translationCache.keys().next().value;
        if (firstKey) translationCache.delete(firstKey);
    }
    translationCache.set(key, { translatedText, timestamp: Date.now() });
}

// ─── Parallel chunk translation for long texts ─────────────────────────
const CHUNK_THRESHOLD = 200; // characters; texts longer than this get chunked

function splitIntoSentences(text: string): string[] {
    // Split on sentence boundaries while keeping the delimiters
    const sentences = text.match(/[^.!?]+[.!?]+\s*/g);
    if (!sentences) return [text];

    // Also grab any trailing text without punctuation
    const joined = sentences.join('');
    if (joined.length < text.length) {
        sentences.push(text.slice(joined.length));
    }
    return sentences.filter(s => s.trim().length > 0);
}

function mergeIntoChunks(sentences: string[], maxChunkSize: number = 150): string[] {
    const chunks: string[] = [];
    let current = '';

    for (const sentence of sentences) {
        if (current.length + sentence.length > maxChunkSize && current.length > 0) {
            chunks.push(current.trim());
            current = sentence;
        } else {
            current += sentence;
        }
    }
    if (current.trim()) {
        chunks.push(current.trim());
    }

    return chunks.length > 0 ? chunks : [sentences.join('')];
}

async function translateChunk(chunk: string, targetLang: string): Promise<string> {
    // Check cache first for individual chunks too
    const cached = getCached(chunk, targetLang);
    if (cached) return cached;

    const res = await translate(chunk, { to: targetLang });
    const result = res.text;
    setCache(chunk, targetLang, result);
    return result;
}

// ─── Main export ───────────────────────────────────────────────────────
export async function translateText(text: string, targetLang: string): Promise<string> {
    try {
        // 1. Check full-text cache first (instant return ~0ms)
        const cached = getCached(text, targetLang);
        if (cached) {
            console.log(`[Translation] Cache HIT for "${text.substring(0, 40)}..." -> ${targetLang}`);
            return cached;
        }

        console.log(`[Translation] Cache MISS, translating "${text.substring(0, 40)}..." -> ${targetLang}`);
        const startTime = Date.now();

        let result: string;

        if (text.length > CHUNK_THRESHOLD) {
            // 2. For long texts: split into sentence-based chunks and translate in parallel
            const sentences = splitIntoSentences(text);
            const chunks = mergeIntoChunks(sentences);

            if (chunks.length > 1) {
                console.log(`[Translation] Splitting into ${chunks.length} parallel chunks`);
                const translatedChunks = await Promise.all(
                    chunks.map(chunk => translateChunk(chunk, targetLang))
                );
                result = translatedChunks.join(' ');
            } else {
                // Single chunk, translate directly
                const res = await translate(text, { to: targetLang });
                result = res.text;
            }
        } else {
            // 3. Short texts: translate directly (single API call)
            const res = await translate(text, { to: targetLang });
            result = res.text;
        }

        // Cache the full result
        setCache(text, targetLang, result);

        const elapsed = Date.now() - startTime;
        console.log(`[Translation] Completed in ${elapsed}ms`);

        return result;
    } catch (error) {
        console.error("Translation error:", error);
        throw error; // Re-throw so the route handler returns 500, not the original text
    }
}

// Pre-warm: do a tiny translation at module load to initialize internal connections
(async () => {
    try {
        await translate('hi', { to: 'hi' });
        console.log('[Translation] Module pre-warmed successfully');
    } catch (e) {
        // Silent fail for pre-warm, it's just optimization
    }
})();
