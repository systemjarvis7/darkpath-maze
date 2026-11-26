import React, { useCallback, useEffect, useRef, useState } from 'react';
import { IntroAudioController, NARRATION_CUES } from '../systems/introAudio';
import type { Settings } from '../types/game';

interface IntroStoryProps {
  settings: Settings;
  onComplete: () => void;
}

const SCENE_IMAGES = [
  '/intro/scene1.jpg',
  '/intro/scene2.jpg',
  '/intro/scene3.jpg',
  '/intro/scene4.jpg',
];

const TOTAL_DURATION_SEC = 30.0;

function getSceneIndex(elapsedSec: number): number {
  if (elapsedSec < 5) return 0;
  if (elapsedSec < 10) return 1;
  if (elapsedSec < 17) return 2;
  if (elapsedSec < 25) return 3;
  return 4;
}

function getActiveCaption(elapsedSec: number): string {
  let current = '';
  for (const cue of NARRATION_CUES) {
    if (elapsedSec >= cue.timeSec) {
      current = cue.text;
    }
  }
  return current;
}

export const IntroStory: React.FC<IntroStoryProps> = ({ settings, onComplete }) => {
  const [assetsReady, setAssetsReady] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const audioRef = useRef<IntroAudioController | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    audioRef.current?.stopAll();
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, 550);
  }, [onComplete]);

  // Preload all 4 illustrations + audio controller
  useEffect(() => {
    let cancelled = false;
    const controller = new IntroAudioController();
    audioRef.current = controller;

    const preloadImages = SCENE_IMAGES.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = src;
        }),
    );

    Promise.all([...preloadImages, controller.preload()]).then(async () => {
      if (cancelled) return;
      setAssetsReady(true);
      const unlocked = await controller.tryUnlockAudio();
      if (cancelled) return;
      if (unlocked) {
        controller.start(settings.musicVolume, settings.sfxVolume);
        setPlaying(true);
      } else {
        setNeedsTap(true);
      }
    });

    return () => {
      cancelled = true;
      controller.stopAll();
    };
  }, [settings.musicVolume, settings.sfxVolume]);

  const handleTapToBegin = async () => {
    const controller = audioRef.current;
    if (!controller) return;
    await controller.tryUnlockAudio();
    setNeedsTap(false);
    controller.start(settings.musicVolume, settings.sfxVolume);
    setPlaying(true);
  };

  // Main 30-second timeline loop
  useEffect(() => {
    if (!playing || exiting) return;
    const startMs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const sec = (now - startMs) / 1000;
      if (sec >= TOTAL_DURATION_SEC) {
        setElapsed(TOTAL_DURATION_SEC);
        finishIntro();
        return;
      }
      setElapsed(sec);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, exiting, finishIntro]);

  // Subtle floating dust / golden light fragments overlay
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas || settings.reducedMotion) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const motes = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.015,
      vy: -0.012 - Math.random() * 0.02,
      gold: Math.random() > 0.45,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    let last = performance.now();

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (document.hidden) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      for (const m of motes) {
        m.x = (m.x + m.vx * dt + 1) % 1;
        m.y = (m.y + m.vy * dt + 1) % 1;
        const alpha = 0.25 + 0.35 * Math.sin(now * 0.002 + m.phase);
        ctx.globalAlpha = Math.max(0.05, alpha);
        ctx.fillStyle = m.gold ? '#fde047' : '#00f0ff';
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [settings.reducedMotion]);

  const sceneIdx = getSceneIndex(elapsed);
  const caption = playing ? getActiveCaption(elapsed) : '';

  return (
    <div className={`intro-root ${exiting ? 'exiting' : ''}`}>
      {/* Preloaded Scene Layers with smooth cinematic crossfade & subtle parallax */}
      {SCENE_IMAGES.map((src, idx) => {
        const isActive = playing && sceneIdx === idx;
        return (
          <div
            key={src}
            className={`intro-scene-layer ${isActive ? 'active' : ''} ${
              settings.reducedMotion ? 'no-motion' : `motion-${idx}`
            }`}
            style={{ backgroundImage: `url(${src})` }}
            aria-hidden="true"
          />
        );
      })}

      {/* Atmospheric vignette & gradient depth */}
      <div className="intro-vignette" aria-hidden="true" />

      {/* Floating dust & golden fragment particles */}
      <canvas ref={particleCanvasRef} className="intro-particles" aria-hidden="true" />

      {/* Scene 5: Title & Tagline (25s - 30s) */}
      {playing && sceneIdx === 4 && (
        <div className="intro-title-stage">
          <h1 className="intro-title">DARKPATH</h1>
          <p className="intro-subtitle">BEYOND THE LIGHT</p>
          <p className="intro-tagline">
            &ldquo;You cannot see the path. You must discover it.&rdquo;
          </p>
        </div>
      )}

      {/* Synchronized Narration Subtitles */}
      {playing && caption && sceneIdx < 4 && (
        <div className="intro-caption-wrap" aria-live="polite">
          <p className="intro-caption">{caption}</p>
        </div>
      )}

      {/* Minimal Tap-to-Begin Overlay if browser blocked audio autoplay */}
      {assetsReady && needsTap && !playing && (
        <button
          className="intro-tap-overlay"
          onClick={handleTapToBegin}
          aria-label="Tap to begin introduction story"
        >
          <div className="intro-tap-square" />
          <span className="intro-tap-text">TAP TO BEGIN</span>
        </button>
      )}

      {/* Subtle Skip Intro Control */}
      <button
        className="intro-skip-btn"
        onClick={() => {
          finishIntro();
        }}
      >
        SKIP INTRO →
      </button>
    </div>
  );
};
