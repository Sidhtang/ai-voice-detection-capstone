# VoiceForensics — AI Voice Detection

State-of-the-art AI voice detection app. Upload or record audio to detect synthetic speech, voice cloning, and AI-generated audio using multi-dimensional forensic analysis.

## Architecture

```
┌─────────────────────────────────────────────────┐
│  Browser (Client)                               │
│  ┌────────────┐  ┌──────────────────────────┐   │
│  │ Audio Input │  │ Web Audio API             │   │
│  │ Upload/Rec  │→ │ Feature Extraction        │   │
│  └────────────┘  │ • Spectral centroid/rolloff│   │
│                  │ • Pitch stability (ACF)    │   │
│                  │ • Zero-crossing rate       │   │
│                  │ • Energy variance          │   │
│                  │ • Silence ratio            │   │
│                  │ • Spectral flatness        │   │
│                  │ • Hi-freq energy ratio     │   │
│                  └───────────┬────────────────┘   │
│                              │                    │
│                    audio blob + features JSON     │
│                              │                    │
└──────────────────────────────┼────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────┐
│  /api/analyze (Next.js API Route)                │
│  ┌──────────────────────────────────────────┐    │
│  │ Gemini 2.5 Flash (temp=0.3)              │    │
│  │ 8-dimension forensic analysis:           │    │
│  │  1. Prosody & Naturalness                │    │
│  │  2. Spectral Consistency                 │    │
│  │  3. Breathing & Micro-Expressions        │    │
│  │  4. Temporal Artifacts                   │    │
│  │  5. Pitch & Formant Analysis             │    │
│  │  6. Background Consistency               │    │
│  │  7. Vocal Identity Coherence             │    │
│  │  8. Codec & Generation Artifacts         │    │
│  └──────────────────────────────────────────┘    │
│  Returns: verdict, confidence, dimension scores, │
│           key evidence, recommended actions       │
└──────────────────────────────────────────────────┘
```

## Detection Techniques

**Client-side (Web Audio API):**
- Spectral centroid & rolloff frequency
- Spectral flatness (tonality vs noise)
- Zero-crossing rate
- Autocorrelation-based pitch stability
- Frame-level energy variance
- Silence ratio detection
- High-frequency energy distribution

**Server-side (Gemini 2.5 Flash):**
- Prosody & rhythm naturalness assessment
- Spectral artifact detection
- Breathing/micro-expression analysis
- Temporal discontinuity detection
- F0 contour & formant transition analysis
- Background/room tone consistency
- Vocal identity coherence across utterance
- Neural vocoder artifact detection

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure API key
cp .env.local.example .env.local
# Edit .env.local and add your Gemini API key from https://aistudio.google.com/apikey

# 3. Run dev server
npm run dev
```

## Deploy to Vercel

```bash
# Option A: Vercel CLI
npm i -g vercel
vercel

# When prompted, add GEMINI_API_KEY as an environment variable

# Option B: GitHub integration
# 1. Push to GitHub
# 2. Import in vercel.com/new
# 3. Add GEMINI_API_KEY in Settings → Environment Variables
# 4. Deploy
```

## Stack

- **Framework:** Next.js 14 (App Router)
- **AI Model:** Gemini 2.5 Flash via `@google/genai`
- **Audio Processing:** Web Audio API (client-side feature extraction)
- **UI:** Tailwind CSS + Framer Motion
- **Fonts:** Outfit (display), Source Serif 4 (body), DM Mono (data)
- **Deploy:** Vercel
