import { NpcDialogueTone, WeaponId, WeatherState } from './types';
import { PoliceSirenProfile } from './wanted';
import {
  createInitialSoundscapeTimers,
  SoundscapeCueEvent,
  SoundscapeEventTimers,
  SoundscapeProfile,
  stepSoundscapeEvents,
  TimeOfDayPeriod,
} from './soundscape';
import {
  createInitialWeatherEventTimers,
  stepWeatherAmbientEvents,
  WeatherAmbientAudioProfile,
  WeatherEventTimers,
} from './weather';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  // Shared procedural pink/brown noise buffer for all ambient weather beds
  private ambientNoiseBuffer: AudioBuffer | null = null;

  // Dynamic 3-track weather ambient beds (Clear city/bay breeze, Foggy coastal wind, Rainy downpour)
  private citySource: AudioBufferSourceNode | null = null;
  private cityGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windLfo: OscillatorNode | null = null;
  private windLfoGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  private desiredCityLevel = 0;
  private desiredWindLevel = 0;
  private desiredWindCutoffHz = 360;
  private desiredRainLevel = 0;
  private activeWeatherTrack: WeatherState | 'silent' = 'silent';
  private weatherEventTimers: WeatherEventTimers = createInitialWeatherEventTimers();

  // Continuous high-intensity SFPD pursuit siren bus
  private sirenCarrierA: OscillatorNode | null = null;
  private sirenCarrierB: OscillatorNode | null = null;
  private sirenLfo: OscillatorNode | null = null;
  private sirenLfoGain: GainNode | null = null;
  private sirenFilter: BiquadFilterNode | null = null;
  private sirenGain: GainNode | null = null;
  private desiredSirenGain = 0;

  // Dynamic district + time-of-day procedural soundscape buses
  private urbanSource: AudioBufferSourceNode | null = null;
  private urbanFilter: BiquadFilterNode | null = null;
  private urbanGain: GainNode | null = null;
  private hillWindSource: AudioBufferSourceNode | null = null;
  private hillWindFilter: BiquadFilterNode | null = null;
  private hillWindLfo: OscillatorNode | null = null;
  private hillWindLfoGain: GainNode | null = null;
  private hillWindGain: GainNode | null = null;
  private waterSource: AudioBufferSourceNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;
  private waterLfo: OscillatorNode | null = null;
  private waterLfoGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private techHumOscA: OscillatorNode | null = null;
  private techHumOscB: OscillatorNode | null = null;
  private techHumFilter: BiquadFilterNode | null = null;
  private techHumGain: GainNode | null = null;

  private desiredUrbanBustle = 0;
  private desiredUrbanCutoffHz = 700;
  private desiredHillWind = 0;
  private desiredHillWindCutoffHz = 500;
  private desiredWaterSurf = 0;
  private desiredTechHum = 0;
  private activeSoundscapeDistrict = 'none';
  private activeSoundscapePeriod: TimeOfDayPeriod | 'none' = 'none';
  private soundscapeTimers: SoundscapeEventTimers = createInitialSoundscapeTimers();

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx) {
      const t = this.ctx.currentTime;
      if (this.cityGain) {
        this.cityGain.gain.setTargetAtTime(muted ? 0 : this.desiredCityLevel * 0.032, t, 0.08);
      }
      if (this.windGain) {
        this.windGain.gain.setTargetAtTime(muted ? 0 : this.desiredWindLevel * 0.048, t, 0.08);
      }
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(muted ? 0 : this.desiredRainLevel * 0.058, t, 0.08);
      }
      if (this.sirenGain) {
        this.sirenGain.gain.setTargetAtTime(muted ? 0 : this.desiredSirenGain * 0.115, t, 0.08);
      }
      if (this.urbanGain) {
        this.urbanGain.gain.setTargetAtTime(muted ? 0 : this.desiredUrbanBustle * 0.038, t, 0.08);
      }
      if (this.hillWindGain) {
        this.hillWindGain.gain.setTargetAtTime(muted ? 0 : this.desiredHillWind * 0.044, t, 0.08);
      }
      if (this.waterGain) {
        this.waterGain.gain.setTargetAtTime(muted ? 0 : this.desiredWaterSurf * 0.042, t, 0.08);
      }
      if (this.techHumGain) {
        this.techHumGain.gain.setTargetAtTime(muted ? 0 : this.desiredTechHum * 0.014, t, 0.08);
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getActiveWeatherTrack(): WeatherState | 'silent' {
    return this.activeWeatherTrack;
  }

  public getActiveSoundscapeDistrict(): string {
    return this.activeSoundscapeDistrict;
  }

  public getActiveSoundscapePeriod(): TimeOfDayPeriod | 'none' {
    return this.activeSoundscapePeriod;
  }

  private getAmbientNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.ambientNoiseBuffer && this.ambientNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.ambientNoiseBuffer;
    }
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Warm pink/brown-leaning natural atmospheric noise
      lastOut = (lastOut + 0.06 * white) / 1.06;
      data[i] = lastOut * 2.4;
    }
    this.ambientNoiseBuffer = buffer;
    return buffer;
  }

  private ensureAmbientBeds(ctx: AudioContext): void {
    const buffer = this.getAmbientNoiseBuffer(ctx);
    const t = ctx.currentTime;

    if (!this.citySource) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260, t);
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);

      this.citySource = src;
      this.cityGain = gain;
    }

    if (!this.windSource) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, t);
      filter.Q.value = 3.0;

      // Slow organic coastal breathing LFO modulating the wind bandpass cutoff
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.18, t);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(110, t);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      lfo.start(t);

      this.windSource = src;
      this.windFilter = filter;
      this.windLfo = lfo;
      this.windLfoGain = lfoGain;
      this.windGain = gain;
    }

    if (!this.rainSource) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, t);
      filter.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);

      this.rainSource = src;
      this.rainGain = gain;
    }
  }

  /**
   * Dynamically crossfades San Francisco ambient audio tracks (clear city/bay breeze,
   * foggy coastal wind + bay foghorn, rainy downpour + distant rolling thunder)
   * based on live weather state and triggers procedural one-shot weather cues.
   */
  public updateWeatherAmbience(profile: WeatherAmbientAudioProfile, dt: number): void {
    this.desiredCityLevel = profile.active ? profile.cityBedGain : 0;
    this.desiredWindLevel = profile.active ? profile.windBedGain : 0;
    this.desiredWindCutoffHz = profile.windCutoffHz;
    this.desiredRainLevel = profile.active ? profile.rainBedGain : 0;
    this.activeWeatherTrack = profile.active ? profile.weather : 'silent';

    const tc = Math.max(0.12, profile.fadeTimeSec);

    if (!profile.active) {
      if (this.ctx) {
        const t = this.ctx.currentTime;
        this.cityGain?.gain.setTargetAtTime(0, t, tc);
        this.windGain?.gain.setTargetAtTime(0, t, tc);
        this.rainGain?.gain.setTargetAtTime(0, t, tc);
      }
      return;
    }

    // Advance one-shot weather cue timers even if context hasn't unlocked yet
    const step = stepWeatherAmbientEvents(profile.weather, this.weatherEventTimers, dt);
    this.weatherEventTimers = step.nextTimers;

    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;

    this.ensureAmbientBeds(this.ctx);
    const t = this.ctx.currentTime;

    this.cityGain?.gain.setTargetAtTime(this.desiredCityLevel * 0.032, t, tc);
    this.windGain?.gain.setTargetAtTime(this.desiredWindLevel * 0.048, t, tc);
    this.windFilter?.frequency.setTargetAtTime(this.desiredWindCutoffHz, t, 0.45);
    this.rainGain?.gain.setTargetAtTime(this.desiredRainLevel * 0.058, t, tc);

    if (step.event === 'thunder') {
      this.playDistantThunder();
    } else if (step.event === 'wind_gust') {
      this.playWindGust(profile.weather === 'foggy' ? 1.0 : 0.72);
    } else if (step.event === 'foghorn') {
      this.playDistantFoghorn();
    }
  }

  public stopWeatherAmbience(): void {
    this.desiredCityLevel = 0;
    this.desiredWindLevel = 0;
    this.desiredRainLevel = 0;
    this.activeWeatherTrack = 'silent';
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.cityGain?.gain.setTargetAtTime(0, t, 0.16);
      this.windGain?.gain.setTargetAtTime(0, t, 0.16);
      this.rainGain?.gain.setTargetAtTime(0, t, 0.16);
    }
  }

  private ensureDistrictSoundscapeBeds(ctx: AudioContext): void {
    const buffer = this.getAmbientNoiseBuffer(ctx);
    const t = ctx.currentTime;

    if (!this.urbanSource) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(700, t);
      filter.Q.value = 0.85;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);

      this.urbanSource = src;
      this.urbanFilter = filter;
      this.urbanGain = gain;
    }

    if (!this.hillWindSource) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(500, t);
      filter.Q.value = 2.6;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.13, t);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(140, t);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      lfo.start(t);

      this.hillWindSource = src;
      this.hillWindFilter = filter;
      this.hillWindLfo = lfo;
      this.hillWindLfoGain = lfoGain;
      this.hillWindGain = gain;
    }

    if (!this.waterSource) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(460, t);
      filter.Q.value = 0.9;

      // Gentle bay wave swell modulation on filter cutoff
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.21, t);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(175, t);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      lfo.start(t);

      this.waterSource = src;
      this.waterFilter = filter;
      this.waterLfo = lfo;
      this.waterLfoGain = lfoGain;
      this.waterGain = gain;
    }

    if (!this.techHumOscA) {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(55, t);
      oscB.frequency.setValueAtTime(110, t);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(145, t);
      filter.Q.value = 0.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      oscA.start(t);
      oscB.start(t);

      this.techHumOscA = oscA;
      this.techHumOscB = oscB;
      this.techHumFilter = filter;
      this.techHumGain = gain;
    }
  }

  /**
   * Dynamically crossfades multi-layered procedural soundscapes driven by the
   * player's current San Francisco district and time of day, and triggers
   * district-specific atmospheric one-shot cues.
   */
  public updateDistrictSoundscape(
    profile: SoundscapeProfile,
    weather: WeatherState,
    dt: number,
  ): void {
    this.desiredUrbanBustle = profile.active ? profile.urbanBustleGain : 0;
    this.desiredUrbanCutoffHz = profile.urbanCutoffHz;
    this.desiredHillWind = profile.active ? profile.hillWindGain : 0;
    this.desiredHillWindCutoffHz = profile.windCutoffHz;
    this.desiredWaterSurf = profile.active ? profile.waterSurfGain : 0;
    this.desiredTechHum = profile.active ? profile.techHumGain : 0;
    this.activeSoundscapeDistrict = profile.active ? profile.district : 'none';
    this.activeSoundscapePeriod = profile.active ? profile.period : 'none';

    const tc = Math.max(0.15, profile.fadeTimeSec);

    if (!profile.active) {
      if (this.ctx) {
        const t = this.ctx.currentTime;
        this.urbanGain?.gain.setTargetAtTime(0, t, tc);
        this.hillWindGain?.gain.setTargetAtTime(0, t, tc);
        this.waterGain?.gain.setTargetAtTime(0, t, tc);
        this.techHumGain?.gain.setTargetAtTime(0, t, tc);
      }
      return;
    }

    const step = stepSoundscapeEvents(
      profile.district,
      profile.period,
      weather,
      this.soundscapeTimers,
      dt,
    );
    this.soundscapeTimers = step.nextTimers;

    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;

    this.ensureDistrictSoundscapeBeds(this.ctx);
    const t = this.ctx.currentTime;

    this.urbanGain?.gain.setTargetAtTime(this.desiredUrbanBustle * 0.038, t, tc);
    this.urbanFilter?.frequency.setTargetAtTime(this.desiredUrbanCutoffHz, t, 0.55);
    this.hillWindGain?.gain.setTargetAtTime(this.desiredHillWind * 0.044, t, tc);
    this.hillWindFilter?.frequency.setTargetAtTime(this.desiredHillWindCutoffHz, t, 0.6);
    this.waterGain?.gain.setTargetAtTime(this.desiredWaterSurf * 0.042, t, tc);
    this.techHumGain?.gain.setTargetAtTime(this.desiredTechHum * 0.014, t, tc);

    if (step.event) {
      this.triggerSoundscapeCue(step.event);
    }
  }

  public stopDistrictSoundscape(): void {
    this.desiredUrbanBustle = 0;
    this.desiredHillWind = 0;
    this.desiredWaterSurf = 0;
    this.desiredTechHum = 0;
    this.activeSoundscapeDistrict = 'none';
    this.activeSoundscapePeriod = 'none';
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.urbanGain?.gain.setTargetAtTime(0, t, 0.16);
      this.hillWindGain?.gain.setTargetAtTime(0, t, 0.16);
      this.waterGain?.gain.setTargetAtTime(0, t, 0.16);
      this.techHumGain?.gain.setTargetAtTime(0, t, 0.16);
    }
  }

  private triggerSoundscapeCue(event: SoundscapeCueEvent): void {
    switch (event) {
      case 'traffic_chime':
        this.playDistrictTrafficChime();
        break;
      case 'cable_car_bell':
        this.playCableCarBell();
        break;
      case 'seagull':
        this.playSeagullCall();
        break;
      case 'birdsong':
        this.playBirdsongChirp();
        break;
      case 'night_cricket':
        this.playNightCricket();
        break;
      case 'street_chord':
        this.playStreetChord();
        break;
    }
  }

  private playDistrictTrafficChime(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Distant muted downtown horn or pedestrian crosswalk chirp
    if (Math.random() < 0.52) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1680, t);
      osc.frequency.exponentialRampToValueAtTime(920, t + 0.055);
      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.linearRampToValueAtTime(0.018, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
      return;
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0006, t);
    gain.gain.linearRampToValueAtTime(0.016, t + 0.03);
    gain.gain.setValueAtTime(0.014, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.24);
    filter.connect(gain);
    gain.connect(ctx.destination);

    [311, 392].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * (0.98 + Math.random() * 0.04), t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  private playCableCarBell(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Iconic two-tap San Francisco brass cable car bell ("ding-ding!")
    [0, 0.22].forEach((offset) => {
      [880, 1345].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + offset);
        gain.gain.setValueAtTime(0.0008, t + offset);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.022 : 0.012, t + offset + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0004, t + offset + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t + offset);
        osc.stop(t + offset + 0.44);
      });
    });
  }

  private playSeagullCall(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    [0, 0.28].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      const base = idx === 0 ? 1520 : 1380;
      osc.frequency.setValueAtTime(base, t + offset);
      osc.frequency.linearRampToValueAtTime(base + 340, t + offset + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + offset + 0.22);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, t + offset);
      filter.Q.value = 1.8;

      gain.gain.setValueAtTime(0.0006, t + offset);
      gain.gain.linearRampToValueAtTime(0.016, t + offset + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + offset + 0.23);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.24);
    });
  }

  private playBirdsongChirp(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const notes = [2150, 2680, 2420];
    notes.forEach((freq, idx) => {
      const start = t + idx * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, start + 0.05);
      gain.gain.setValueAtTime(0.0005, start);
      gain.gain.linearRampToValueAtTime(0.014, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0004, start + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.08);
    });
  }

  private playNightCricket(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Three delicate high-frequency nighttime cricket pulses
    [0, 0.065, 0.13].forEach((offset) => {
      const start = t + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4180, start);
      gain.gain.setValueAtTime(0.0004, start);
      gain.gain.linearRampToValueAtTime(0.009, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0004, start + 0.042);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.048);
    });
  }

  private playStreetChord(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Warm muted neighborhood electric-guitar / Rhodes chord bloom
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0006, t);
    gain.gain.linearRampToValueAtTime(0.014, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0004, t + 0.95);
    filter.connect(gain);
    gain.connect(ctx.destination);

    [220, 277.18, 329.63, 415.3].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.025);
      osc.connect(filter);
      osc.start(t + idx * 0.025);
      osc.stop(t + 1.0);
    });
  }

  public setRainAmbience(intensity: number): void {
    const clamped = Math.max(0, Math.min(1, intensity));
    this.desiredRainLevel = clamped;
    if (clamped <= 0.02) {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      }
      return;
    }
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.ensureAmbientBeds(this.ctx);
    this.rainGain?.gain.setTargetAtTime(clamped * 0.058, this.ctx.currentTime, 0.2);
  }

  /**
   * Procedural distant rolling thunder rumble for Pacific storm (rainy) weather.
   */
  public playDistantThunder(intensity = 1.0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dur = 2.9 + Math.random() * 1.1;
    const clamped = Math.max(0.4, Math.min(1.2, intensity));

    // 1. Filtered rolling noise rumble with two subtle crest peaks
    const src = ctx.createBufferSource();
    src.buffer = this.getAmbientNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, t);
    filter.frequency.exponentialRampToValueAtTime(85, t + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(125, t + dur * 0.62);
    filter.frequency.exponentialRampToValueAtTime(42, t + dur);
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, t);
    gain.gain.linearRampToValueAtTime(0.11 * clamped, t + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.045 * clamped, t + dur * 0.48);
    gain.gain.linearRampToValueAtTime(0.072 * clamped, t + dur * 0.62);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.05);

    // 2. Deep sub-bass atmospheric boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(54 + Math.random() * 8, t);
    sub.frequency.exponentialRampToValueAtTime(32, t + dur * 0.85);
    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.065 * clamped, t + 0.14);
    subGain.gain.exponentialRampToValueAtTime(0.0008, t + dur * 0.9);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(t);
    sub.stop(t + dur);
  }

  /**
   * Procedural sweeping Pacific coastal wind gust for foggy and stormy weather.
   */
  public playWindGust(intensity = 1.0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dur = 2.4 + Math.random() * 1.1;
    const clamped = Math.max(0.35, Math.min(1.2, intensity));

    const src = ctx.createBufferSource();
    src.buffer = this.getAmbientNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const peakHz = 560 + Math.random() * 240;
    filter.frequency.setValueAtTime(250, t);
    filter.frequency.exponentialRampToValueAtTime(peakHz, t + dur * 0.42);
    filter.frequency.exponentialRampToValueAtTime(280, t + dur);
    filter.Q.value = 3.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, t);
    gain.gain.linearRampToValueAtTime(0.052 * clamped, t + dur * 0.38);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /**
   * Distant Golden Gate / San Francisco Bay foghorn heard softly through coastal fog.
   */
  public playDistantFoghorn(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dur = 2.8;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, t);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, t);
    gain.gain.linearRampToValueAtTime(0.022, t + 0.55);
    gain.gain.setValueAtTime(0.02, t + dur - 0.85);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    filter.connect(gain);
    gain.connect(ctx.destination);

    // Warm brassy low A2 + E3 dyad evoking the Golden Gate Bridge diaphone horn
    [110, 164.8].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });
  }

  private pitchJitter(base: number): number {
    return base * (0.92 + Math.random() * 0.16);
  }

  public playFootstep(sprinting: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.pitchJitter(sprinting ? 140 : 105), t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.05);
    gain.gain.setValueAtTime(sprinting ? 0.06 : 0.035, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playWeaponFire(weapon: WeaponId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    if (weapon === 'fists') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.pitchJitter(180), t);
      osc.frequency.exponentialRampToValueAtTime(60, t + 0.09);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
      return;
    }

    if (weapon === 'taser' || weapon === 'emp') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const startFreq = weapon === 'emp' ? 620 : 940;
      const dur = weapon === 'emp' ? 0.24 : 0.14;
      osc.frequency.setValueAtTime(this.pitchJitter(startFreq), t);
      osc.frequency.exponentialRampToValueAtTime(weapon === 'emp' ? 75 : 220, t + dur);
      gain.gain.setValueAtTime(weapon === 'emp' ? 0.18 : 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.01);
      return;
    }

    // Pistol / Carbine crisp ballistic crack (filtered noise + low punch)
    const bufferSize = Math.floor(ctx.sampleRate * 0.11);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(this.pitchJitter(weapon === 'carbine' ? 1450 : 1100), t);
    filter.Q.setValueAtTime(0.9, t);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(weapon === 'carbine' ? 0.22 : 0.18, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(t);

    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(this.pitchJitter(165), t);
    punch.frequency.exponentialRampToValueAtTime(38, t + 0.08);
    pGain.gain.setValueAtTime(0.18, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    punch.connect(pGain);
    pGain.connect(ctx.destination);
    punch.start(t);
    punch.stop(t + 0.1);
  }

  public playHit(heavy: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(this.pitchJitter(heavy ? 120 : 280), t);
    osc.frequency.exponentialRampToValueAtTime(35, t + (heavy ? 0.16 : 0.08));
    gain.gain.setValueAtTime(heavy ? 0.2 : 0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.17 : 0.09));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playCash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [587.3, 880, 1174.6].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.06);
      gain.gain.setValueAtTime(0.11, t + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.19);
    });
  }

  public playAlarm(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.linearRampToValueAtTime(720, t + 0.18);
    osc.frequency.linearRampToValueAtTime(440, t + 0.36);
    gain.gain.setValueAtTime(0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.04);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  public playCarDoor(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playTelegraph(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(680, t + 0.14);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  /**
   * High-intensity SFPD escalation stinger (cruiser airhorn + dual-tone yelp burst)
   * triggered immediately whenever the player's Wanted Level increases.
   */
  public playWantedEscalationSiren(wantedLevel: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const level = Math.max(1, Math.min(5, Math.floor(wantedLevel)));
    const urgency = (level - 1) / 4; // 0..1

    // 1. Punchy dual-tone SFPD cruiser airhorn blast (filtered sawtooth dyad)
    const hornFilter = ctx.createBiquadFilter();
    hornFilter.type = 'lowpass';
    hornFilter.frequency.setValueAtTime(1250 + urgency * 550, t);
    hornFilter.Q.value = 1.6;
    const hornGain = ctx.createGain();
    hornGain.gain.setValueAtTime(0.001, t);
    hornGain.gain.linearRampToValueAtTime(0.095 + urgency * 0.035, t + 0.025);
    hornGain.gain.setValueAtTime(0.085 + urgency * 0.03, t + 0.22);
    hornGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    hornFilter.connect(hornGain);
    hornGain.connect(ctx.destination);

    [277, 349].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.connect(hornFilter);
      osc.start(t);
      osc.stop(t + 0.35);
    });

    // 2. High-intensity rising yelp siren surge following the airhorn
    const yelpOsc = ctx.createOscillator();
    const yelpFilter = ctx.createBiquadFilter();
    const yelpGain = ctx.createGain();
    yelpOsc.type = 'sawtooth';
    yelpFilter.type = 'bandpass';
    yelpFilter.frequency.setValueAtTime(1100 + urgency * 450, t + 0.16);
    yelpFilter.Q.value = 1.1;

    const peakFreq = 1220 + urgency * 320;
    const cycle = Math.max(0.24, 0.42 - urgency * 0.16);
    yelpOsc.frequency.setValueAtTime(620, t + 0.16);
    yelpOsc.frequency.linearRampToValueAtTime(peakFreq, t + 0.16 + cycle);
    yelpOsc.frequency.linearRampToValueAtTime(680, t + 0.16 + cycle * 2);
    yelpOsc.frequency.linearRampToValueAtTime(peakFreq * 0.94, t + 0.16 + cycle * 2.75);

    const endAt = t + 0.16 + cycle * 2.9;
    yelpGain.gain.setValueAtTime(0.001, t + 0.16);
    yelpGain.gain.linearRampToValueAtTime(0.085 + urgency * 0.035, t + 0.21);
    yelpGain.gain.setValueAtTime(0.075 + urgency * 0.03, endAt - 0.16);
    yelpGain.gain.exponentialRampToValueAtTime(0.001, endAt);

    yelpOsc.connect(yelpFilter);
    yelpFilter.connect(yelpGain);
    yelpGain.connect(ctx.destination);
    yelpOsc.start(t + 0.16);
    yelpOsc.stop(endAt + 0.02);
  }

  /**
   * Continuous adaptive SFPD pursuit siren bus that scales pitch modulation rate,
   * loudness, and filter brightness with Wanted Level and smoothly fades out as
   * the player loses the police or clears their heat.
   */
  public updatePoliceSiren(profile: PoliceSirenProfile): void {
    const clampedGain = profile.active ? Math.max(0, Math.min(1, profile.gain)) : 0;
    this.desiredSirenGain = clampedGain;

    if (clampedGain <= 0.008) {
      if (this.sirenGain && this.ctx) {
        this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, Math.max(0.12, profile.fadeTimeSec));
      }
      return;
    }

    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;

    const t = this.ctx.currentTime;
    if (!this.sirenCarrierA || !this.sirenCarrierB || !this.sirenLfo || !this.sirenLfoGain || !this.sirenFilter || !this.sirenGain) {
      const carrierA = this.ctx.createOscillator();
      const carrierB = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      carrierA.type = 'sawtooth';
      carrierB.type = 'triangle';
      carrierA.frequency.setValueAtTime(profile.centerFreqHz, t);
      carrierB.frequency.setValueAtTime(profile.centerFreqHz * 1.012, t);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(profile.sweepHz, t);
      lfoGain.gain.setValueAtTime(profile.depthHz, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(profile.filterCutoffHz, t);
      filter.Q.value = 1.4;

      gain.gain.setValueAtTime(0, t);

      lfo.connect(lfoGain);
      lfoGain.connect(carrierA.frequency);
      lfoGain.connect(carrierB.frequency);

      carrierA.connect(filter);
      carrierB.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      carrierA.start(t);
      carrierB.start(t);
      lfo.start(t);

      this.sirenCarrierA = carrierA;
      this.sirenCarrierB = carrierB;
      this.sirenLfo = lfo;
      this.sirenLfoGain = lfoGain;
      this.sirenFilter = filter;
      this.sirenGain = gain;
    }

    const tc = Math.max(0.12, profile.fadeTimeSec);
    this.sirenCarrierA.frequency.setTargetAtTime(profile.centerFreqHz, t, 0.18);
    this.sirenCarrierB.frequency.setTargetAtTime(profile.centerFreqHz * 1.012, t, 0.18);
    this.sirenLfo.frequency.setTargetAtTime(profile.sweepHz, t, 0.22);
    this.sirenLfoGain.gain.setTargetAtTime(profile.depthHz, t, 0.22);
    this.sirenFilter.frequency.setTargetAtTime(profile.filterCutoffHz, t, tc);
    this.sirenGain.gain.setTargetAtTime(clampedGain * 0.115, t, tc);
  }

  public stopPoliceSiren(): void {
    this.desiredSirenGain = 0;
    if (this.sirenGain && this.ctx) {
      this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    }
  }

  public playPoliceSirenPulse(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.065, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    filter.connect(gain);
    gain.connect(ctx.destination);

    [280, 352].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playDialogueChirp(tone: NpcDialogueTone): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (tone === 'police' || tone === 'warning') {
      // Short crisp SFPD/security walkie-talkie squelch blip
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(tone === 'police' ? 980 : 760, t);
      osc.frequency.setValueAtTime(tone === 'police' ? 1280 : 620, t + 0.045);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
      return;
    }

    // Subtle warm notification tick for civilian district / wanted reactions
    osc.type = 'sine';
    const startFreq = tone === 'wanted' ? 520 : 420;
    const endFreq = tone === 'wanted' ? 680 : 540;
    osc.frequency.setValueAtTime(this.pitchJitter(startFreq), t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.065);
    gain.gain.setValueAtTime(0.04, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playDroneDeploy(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [320, 480, 760].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.045);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.16, t + idx * 0.045 + 0.08);
      gain.gain.setValueAtTime(0.001, t + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.075, t + idx * 0.045 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.15);
    });
  }

  public playDronePulseScan(spottedCount = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(spottedCount > 0 ? 1040 : 780, t);
    osc.frequency.exponentialRampToValueAtTime(spottedCount > 0 ? 1680 : 520, t + 0.19);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.085, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playDroneRecall(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [680, 420].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.055);
      gain.gain.setValueAtTime(0.06, t + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.12);
    });
  }

  public playThermalToggle(enabled: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const freqs = enabled ? [520, 980, 1460] : [1180, 640];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = enabled ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.038);
      gain.gain.setValueAtTime(0.001, t + idx * 0.038);
      gain.gain.linearRampToValueAtTime(0.068, t + idx * 0.038 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.038 + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.038);
      osc.stop(t + idx * 0.038 + 0.105);
    });
  }
}

export const gameAudio = new GameAudioEngine();
