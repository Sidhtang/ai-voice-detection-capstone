/**
 * Client-side audio feature extraction using Web Audio API.
 * Extracts spectral, temporal, and pitch features that augment Gemini's analysis.
 */

export interface AudioFeatures {
  duration_seconds: number;
  sample_rate: number;
  num_channels: number;
  rms_energy: number;
  peak_amplitude: number;
  dynamic_range_db: number;
  zero_crossing_rate: number;
  spectral_centroid_hz: number;
  spectral_rolloff_hz: number;
  spectral_flatness: number;
  pitch_stability: number;
  silence_ratio: number;
  energy_variance: number;
  spectral_flux_mean: number;
  high_freq_energy_ratio: number;
  waveform: Float32Array;
  spectrum: Float32Array;
}

export async function extractAudioFeatures(
  audioBlob: Blob
): Promise<AudioFeatures> {
  const arrayBuffer = await audioBlob.arrayBuffer();
  const audioCtx = new (window.AudioContext ||
    (window as any).webkitAudioContext)();

  const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  const channelData = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;
  const duration = audioBuffer.duration;

  // RMS Energy
  let sumSq = 0;
  for (let i = 0; i < channelData.length; i++) {
    sumSq += channelData[i] * channelData[i];
  }
  const rmsEnergy = Math.sqrt(sumSq / channelData.length);

  // Peak amplitude
  let peak = 0;
  for (let i = 0; i < channelData.length; i++) {
    const abs = Math.abs(channelData[i]);
    if (abs > peak) peak = abs;
  }

  // Dynamic range
  const dynamicRange =
    peak > 0 && rmsEnergy > 0
      ? 20 * Math.log10(peak / rmsEnergy)
      : 0;

  // Zero crossing rate
  let zeroCrossings = 0;
  for (let i = 1; i < channelData.length; i++) {
    if (
      (channelData[i] >= 0 && channelData[i - 1] < 0) ||
      (channelData[i] < 0 && channelData[i - 1] >= 0)
    ) {
      zeroCrossings++;
    }
  }
  const zeroCrossingRate = zeroCrossings / channelData.length;

  // FFT Analysis
  const fftSize = 2048;
  const offlineCtx = new OfflineAudioContext(1, channelData.length, sampleRate);
  const source = offlineCtx.createBufferSource();
  const analyser = offlineCtx.createAnalyser();
  analyser.fftSize = fftSize;

  const bufferCopy = offlineCtx.createBuffer(1, channelData.length, sampleRate);
  bufferCopy.getChannelData(0).set(channelData);
  source.buffer = bufferCopy;
  source.connect(analyser);
  analyser.connect(offlineCtx.destination);
  source.start(0);
  await offlineCtx.startRendering();

  const freqData = new Float32Array(analyser.frequencyBinCount);
  analyser.getFloatFrequencyData(freqData);

  // Convert dB to linear for calculations
  const linearSpectrum = new Float32Array(freqData.length);
  for (let i = 0; i < freqData.length; i++) {
    linearSpectrum[i] = Math.pow(10, freqData[i] / 20);
  }

  // Spectral centroid
  let weightedSum = 0;
  let totalEnergy = 0;
  const binWidth = sampleRate / fftSize;
  for (let i = 0; i < linearSpectrum.length; i++) {
    const freq = i * binWidth;
    const mag = linearSpectrum[i] * linearSpectrum[i];
    weightedSum += freq * mag;
    totalEnergy += mag;
  }
  const spectralCentroid = totalEnergy > 0 ? weightedSum / totalEnergy : 0;

  // Spectral rolloff (85%)
  const threshold = totalEnergy * 0.85;
  let cumEnergy = 0;
  let rolloffBin = 0;
  for (let i = 0; i < linearSpectrum.length; i++) {
    cumEnergy += linearSpectrum[i] * linearSpectrum[i];
    if (cumEnergy >= threshold) {
      rolloffBin = i;
      break;
    }
  }
  const spectralRolloff = rolloffBin * binWidth;

  // Spectral flatness (geometric mean / arithmetic mean)
  let logSum = 0;
  let linSum = 0;
  let validBins = 0;
  for (let i = 1; i < linearSpectrum.length; i++) {
    if (linearSpectrum[i] > 1e-10) {
      logSum += Math.log(linearSpectrum[i]);
      linSum += linearSpectrum[i];
      validBins++;
    }
  }
  const spectralFlatness =
    validBins > 0
      ? Math.exp(logSum / validBins) / (linSum / validBins)
      : 0;

  // High frequency energy ratio (above 4kHz)
  const highFreqBin = Math.floor(4000 / binWidth);
  let highEnergy = 0;
  for (let i = highFreqBin; i < linearSpectrum.length; i++) {
    highEnergy += linearSpectrum[i] * linearSpectrum[i];
  }
  const highFreqRatio = totalEnergy > 0 ? highEnergy / totalEnergy : 0;

  // Silence ratio (frames below -40dB)
  const frameSize = Math.floor(sampleRate * 0.025); // 25ms frames
  const hopSize = Math.floor(sampleRate * 0.01); // 10ms hop
  let silentFrames = 0;
  let totalFrames = 0;
  const frameEnergies: number[] = [];

  for (let i = 0; i + frameSize < channelData.length; i += hopSize) {
    let frameEnergy = 0;
    for (let j = 0; j < frameSize; j++) {
      frameEnergy += channelData[i + j] * channelData[i + j];
    }
    frameEnergy = Math.sqrt(frameEnergy / frameSize);
    frameEnergies.push(frameEnergy);
    if (frameEnergy < 0.01) silentFrames++;
    totalFrames++;
  }
  const silenceRatio = totalFrames > 0 ? silentFrames / totalFrames : 0;

  // Energy variance (normalized)
  const meanEnergy =
    frameEnergies.reduce((a, b) => a + b, 0) / frameEnergies.length;
  let energyVariance = 0;
  for (const e of frameEnergies) {
    energyVariance += (e - meanEnergy) * (e - meanEnergy);
  }
  energyVariance =
    frameEnergies.length > 0 ? energyVariance / frameEnergies.length : 0;

  // Pitch stability via autocorrelation (simplified)
  const pitchFrameSize = Math.floor(sampleRate * 0.04);
  const pitches: number[] = [];
  for (
    let start = 0;
    start + pitchFrameSize < channelData.length;
    start += Math.floor(sampleRate * 0.02)
  ) {
    const frame = channelData.slice(start, start + pitchFrameSize);
    const pitch = estimatePitch(frame, sampleRate);
    if (pitch > 50 && pitch < 600) pitches.push(pitch);
  }

  let pitchStability = 1;
  if (pitches.length > 2) {
    const meanPitch = pitches.reduce((a, b) => a + b, 0) / pitches.length;
    let pitchVar = 0;
    for (const p of pitches) {
      pitchVar += ((p - meanPitch) / meanPitch) * ((p - meanPitch) / meanPitch);
    }
    pitchVar /= pitches.length;
    pitchStability = Math.max(0, 1 - Math.sqrt(pitchVar));
  }

  // Spectral flux (frame-to-frame spectral change)
  // Simplified: use energy variance as proxy
  const spectralFluxMean = energyVariance * 100;

  // Downsample waveform for visualization (max 1000 points)
  const targetPoints = 1000;
  const step = Math.max(1, Math.floor(channelData.length / targetPoints));
  const waveform = new Float32Array(Math.ceil(channelData.length / step));
  for (let i = 0; i < waveform.length; i++) {
    waveform[i] = channelData[i * step] || 0;
  }

  await audioCtx.close();

  return {
    duration_seconds: Math.round(duration * 100) / 100,
    sample_rate: sampleRate,
    num_channels: audioBuffer.numberOfChannels,
    rms_energy: Math.round(rmsEnergy * 10000) / 10000,
    peak_amplitude: Math.round(peak * 10000) / 10000,
    dynamic_range_db: Math.round(dynamicRange * 100) / 100,
    zero_crossing_rate: Math.round(zeroCrossingRate * 10000) / 10000,
    spectral_centroid_hz: Math.round(spectralCentroid),
    spectral_rolloff_hz: Math.round(spectralRolloff),
    spectral_flatness: Math.round(spectralFlatness * 10000) / 10000,
    pitch_stability: Math.round(pitchStability * 1000) / 1000,
    silence_ratio: Math.round(silenceRatio * 1000) / 1000,
    energy_variance: Math.round(energyVariance * 1000000) / 1000000,
    spectral_flux_mean: Math.round(spectralFluxMean * 10000) / 10000,
    high_freq_energy_ratio: Math.round(highFreqRatio * 10000) / 10000,
    waveform,
    spectrum: freqData,
  };
}

/** Simple autocorrelation pitch estimation */
function estimatePitch(frame: Float32Array, sampleRate: number): number {
  const minLag = Math.floor(sampleRate / 600); // max 600Hz
  const maxLag = Math.floor(sampleRate / 50); // min 50Hz

  let bestCorr = -1;
  let bestLag = minLag;

  for (let lag = minLag; lag < Math.min(maxLag, frame.length); lag++) {
    let corr = 0;
    let norm1 = 0;
    let norm2 = 0;
    const len = frame.length - lag;
    for (let i = 0; i < len; i++) {
      corr += frame[i] * frame[i + lag];
      norm1 += frame[i] * frame[i];
      norm2 += frame[i + lag] * frame[i + lag];
    }
    const denom = Math.sqrt(norm1 * norm2);
    if (denom > 0) {
      const normalized = corr / denom;
      if (normalized > bestCorr) {
        bestCorr = normalized;
        bestLag = lag;
      }
    }
  }

  return bestCorr > 0.3 ? sampleRate / bestLag : 0;
}
