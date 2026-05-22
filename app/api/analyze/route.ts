import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT = `You are an expert forensic audio SIGNAL analyst specializing in synthetic speech detection.

████████████████████████████████████████████████████████████████████
██  CRITICAL RULE — READ THIS BEFORE ANYTHING ELSE                ██
██                                                                ██
██  You must COMPLETELY IGNORE the semantic content of the speech. ██
██  What the speaker SAYS is 100% IRRELEVANT to your analysis.    ██
██                                                                ██
██  A real human saying "I am an AI" is still a HUMAN voice.      ██
██  An AI system saying "I am a real person" is still AI.         ██
██                                                                ██
██  Your ONLY job is to analyze the ACOUSTIC SIGNAL PROPERTIES:   ██
██  waveform characteristics, spectral features, artifacts,       ██
██  micro-sounds, pitch contours, and background noise.           ██
██                                                                ██
██  If you catch yourself being influenced by what words are      ██
██  spoken, STOP, discard that reasoning, and re-analyze          ██
██  purely from the signal.                                       ██
████████████████████████████████████████████████████████████████████

You analyze the ACOUSTIC SIGNAL of audio samples to determine whether the voice was physically produced by a human vocal tract or synthetically generated/modified by AI.

WHAT MAKES A VOICE "AI-GENERATED" (signal-level only):
- Neural vocoder artifacts: metallic buzzing, warbling, or phase issues in the 2-8kHz range
- Unnaturally clean spectra: missing the broadband noise floor that real vocal tracts produce
- Missing or fake micro-sounds: no natural breath noise, lip pops, tongue clicks, glottal stops, or they sound "pasted in"
- Mechanical pitch contours: F0 that is too smooth, too stepped, or lacks natural micro-tremor (jitter/shimmer)
- Temporal precision: phoneme boundaries that are too clean, uniform pacing without natural hesitation
- Spectral banding: visible repetitive patterns from neural network frame generation
- Background inconsistency: room tone that appears/disappears or changes character mid-utterance

WHAT MAKES A VOICE "HUMAN" (signal-level only):
- Natural jitter and shimmer in the pitch contour (micro-variation in F0)
- Broadband aspiration noise during fricatives and breath sounds
- Genuine involuntary sounds: real breathing, real saliva, real vocal fry at phrase boundaries
- Natural formant transitions with coarticulation effects
- Imperfect timing: natural hesitations, variable phoneme durations
- Consistent room tone/background throughout
- Natural dynamic range with soft and loud passages

Score each dimension from 0 (clearly human signal) to 100 (clearly AI signal):

1. **Prosody Signal** — Analyze rhythm TIMING PATTERNS, stress amplitude modulation, and pause duration distribution. NOT what words are emphasized, but whether the amplitude/duration patterns show natural variability or mechanical regularity.

2. **Spectral Signature** — Look for harmonic-to-noise ratio anomalies, missing sub-harmonics, unnaturally clean inter-harmonic regions, or spectral banding artifacts from neural vocoders.

3. **Micro-Sound Authenticity** — Are breath sounds spectrally genuine (broadband aspiration noise) or synthetic? Are there real involuntary sounds (lip pops, tongue clicks, glottal pulses) or are they absent/fake?

4. **Temporal Continuity** — Check for phase discontinuities at frame boundaries, concatenation artifacts, or segments where the signal envelope shows unnatural precision.

5. **F0 & Formant Dynamics** — Analyze the fundamental frequency contour for natural jitter (cycle-to-cycle variation), shimmer (amplitude variation), and whether formant transitions follow coarticulation physics.

6. **Background Signal** — Is the noise floor consistent? Does room tone maintain spectral shape throughout? Are there signs of noise gating, artificial silence, or background that was separately generated?

7. **Vocal Tract Consistency** — Does the spectral envelope (vocal tract shape) remain physiologically consistent throughout? Voice clones often have subtle shifts in apparent vocal tract length or shape.

8. **Codec & Synthesis Artifacts** — Check for neural vocoder signatures: metallic quality in sibilants, phase coherence issues, unnatural attack/release on phonemes, or compression artifacts inconsistent with the recording format.

Return your analysis as a JSON object with this exact structure:
{
  "verdict": "HUMAN" | "AI_GENERATED" | "AI_MODIFIED" | "INCONCLUSIVE",
  "confidence": <0-100>,
  "overall_risk_score": <0-100>,
  "dimensions": {
    "prosody": { "score": <0-100>, "finding": "<1-2 sentence signal-level explanation>" },
    "spectral": { "score": <0-100>, "finding": "<1-2 sentence signal-level explanation>" },
    "breathing": { "score": <0-100>, "finding": "<1-2 sentence signal-level explanation>" },
    "temporal": { "score": <0-100>, "finding": "<1-2 sentence signal-level explanation>" },
    "pitch_formant": { "score": <0-100>, "finding": "<1-2 sentence signal-level explanation>" },
    "background": { "score": <0-100>, "finding": "<1-2 sentence signal-level explanation>" },
    "vocal_identity": { "score": <0-100>, "finding": "<1-2 sentence signal-level explanation>" },
    "codec_artifacts": { "score": <0-100>, "finding": "<1-2 sentence signal-level explanation>" }
  },
  "transcript_notice": "The semantic content of the speech was intentionally ignored. Analysis is based purely on acoustic signal properties.",
  "summary": "<3-4 sentence assessment based ONLY on signal evidence, never referencing what words were spoken>",
  "key_indicators": ["<3-5 specific SIGNAL-LEVEL observations, e.g. 'Natural jitter of ~1.2% in F0 contour' not 'speaker claimed to be AI'>"],
  "recommended_actions": ["<1-3 recommended next steps>"]
}

FINAL CHECK before returning: Re-read your key_indicators and summary. If ANY indicator references the meaning/content of the words spoken, DELETE IT and replace with a signal-level observation. Your analysis must be valid even if the audio were in a language you don't understand.

Return ONLY valid JSON, no markdown fences or extra text.`;

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY not configured" },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    const featuresJson = formData.get("features") as string | null;

    if (!audioFile) {
      return NextResponse.json(
        { error: "No audio file provided" },
        { status: 400 }
      );
    }

    const arrayBuffer = await audioFile.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString("base64");

    // Determine MIME type
    const mimeType = audioFile.type || "audio/wav";

    // Parse client-side features if provided
    let featureContext = "";
    if (featuresJson) {
      try {
        const features = JSON.parse(featuresJson);
        featureContext = `\n\nClient-side extracted audio features (Web Audio API analysis):\n${JSON.stringify(features, null, 2)}\n\nIncorporate these measurements into your analysis where relevant.`;
      } catch {
        // Ignore malformed features
      }
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
            {
              text: `Analyze this audio sample for AI voice generation or modulation. IMPORTANT: Completely ignore what words the speaker is saying — do NOT let the semantic content influence your verdict in any way. A human saying "I am an AI" is still human. Focus EXCLUSIVELY on acoustic signal properties: spectral features, pitch micro-variation (jitter/shimmer), breath sounds, temporal artifacts, vocoder signatures, background consistency, and formant dynamics.${featureContext}`,
            },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.3,
        maxOutputTokens: 4096,
      },
    });

    const rawText =
      response.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    // Parse JSON from response (handle possible markdown fences)
    const cleaned = rawText
      .replace(/```json\s*/g, "")
      .replace(/```\s*/g, "")
      .trim();

    let analysis;
    try {
      analysis = JSON.parse(cleaned);
    } catch {
      // If Gemini didn't return valid JSON, wrap the text
      analysis = {
        verdict: "INCONCLUSIVE",
        confidence: 0,
        overall_risk_score: 50,
        dimensions: {},
        summary: rawText || "Analysis could not be parsed.",
        key_indicators: [],
        recommended_actions: ["Re-upload a clearer audio sample"],
      };
    }

    return NextResponse.json({ analysis });
  } catch (err: any) {
    console.error("Analysis error:", err);
    return NextResponse.json(
      { error: err.message || "Analysis failed" },
      { status: 500 }
    );
  }
}
