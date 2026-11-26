import React, { useEffect, useRef } from 'react';
import { getChapterForLevel } from '../data/chapters';
import { PERKS } from '../data/perks';
import { getUpgradeValue } from '../data/upgrades';
import { audio } from '../systems/audio';
import { ParticleSystem } from '../systems/particles';
import { distSq, resolveMazeCollision } from '../systems/physics';
import type {
  ActivePerk,
  ActiveRunState,
  MazeData,
  PerkType,
  SaveData,
  Vec2,
} from '../types/game';

export interface HudSnapshot {
  level: number;
  chapterName: string;
  coinsInRun: number;
  totalLevelCoins: number;
  explorationPercent: number;
  elapsedSeconds: number;
  flashlightRadius: number;
  baseFlashlightRadius: number;
  activePerks: ActivePerk[];
  hasShield: boolean;
  isDrained: boolean;
}

interface GameCanvasProps {
  maze: MazeData;
  saveData: SaveData;
  paused: boolean;
  initialRunState: ActiveRunState | null;
  joystickVectorRef: React.MutableRefObject<Vec2>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onSaveRunState: (run: ActiveRunState) => void;
  onLevelComplete: (stats: {
    timeSeconds: number;
    explorationPercent: number;
    coinsCollectedValue: number;
  }) => void;
  onTogglePause: () => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  maze,
  saveData,
  paused,
  initialRunState,
  joystickVectorRef,
  onHudUpdate,
  onSaveRunState,
  onLevelComplete,
  onTogglePause,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const saveDataRef = useRef(saveData);
  saveDataRef.current = saveData;

  const callbacksRef = useRef({
    onHudUpdate,
    onSaveRunState,
    onLevelComplete,
    onTogglePause,
  });
  callbacksRef.current = {
    onHudUpdate,
    onSaveRunState,
    onLevelComplete,
    onTogglePause,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const fogCanvas = document.createElement('canvas');
    const fogCtx = fogCanvas.getContext('2d');
    if (!fogCtx) return;

    const { cols, rows, cellSize } = maze.config;
    const chapter = getChapterForLevel(maze.config.level);
    const particles = new ParticleSystem();

    // Clone mutable entities for this run
    const coins = maze.coins.map((c) => ({ ...c }));
    const perks = maze.perks.map((p) => ({ ...p }));
    const hazards = maze.hazards.map((h) => ({
      ...h,
      waypoints: h.waypoints ? h.waypoints.map((w) => ({ ...w })) : undefined,
    }));
    const teleporters = maze.teleporters.map((t) => ({ ...t }));

    const explored = new Uint8Array(cols * rows);
    let exploredCount = 0;

    // Restore from ActiveRunState if continuing same level
    let playerX = maze.startPos.x;
    let playerY = maze.startPos.y;
    let elapsedSeconds = 0;
    let hasShield = false;

    if (initialRunState && initialRunState.level === maze.config.level) {
      playerX = initialRunState.playerX;
      playerY = initialRunState.playerY;
      elapsedSeconds = initialRunState.elapsedSeconds;
      hasShield = initialRunState.hasShield;

      const coinSet = new Set(initialRunState.collectedCoinIds);
      for (const c of coins) {
        if (coinSet.has(c.id)) c.collected = true;
      }
      const perkSet = new Set(initialRunState.collectedPerkIds);
      for (const p of perks) {
        if (perkSet.has(p.id)) p.collected = true;
      }
      for (const idx of initialRunState.exploredIndices) {
        if (idx >= 0 && idx < explored.length && explored[idx] === 0) {
          explored[idx] = 1;
          exploredCount++;
        }
      }
    }

    let vx = 0;
    let vy = 0;
    let camX = playerX;
    let camY = playerY;
    let lightX = playerX;
    let lightY = playerY;
    let currentLightRadius = getUpgradeValue('flashlight', saveDataRef.current.upgrades);
    let invulnTimer = 0;
    let shakeTimer = 0;
    let completed = false;
    let globalTime = 0;
    let scannerPulseRadius = 0;

    const activePerks = new Map<PerkType, ActivePerk>();
    if (hasShield) {
      activePerks.set('SHIELD', { type: 'SHIELD', remaining: 1, duration: 1 });
    }

    const keysDown = new Set<string>();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        callbacksRef.current.onTogglePause();
        return;
      }
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        keysDown.add(k);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);

    let viewW = 800;
    let viewH = 600;
    let dpr = 1;

    const updateCanvasSize = () => {
      const parent = canvas.parentElement;
      viewW = parent ? parent.clientWidth : window.innerWidth;
      viewH = parent ? parent.clientHeight : window.innerHeight;
      const quality = saveDataRef.current.settings.quality;
      const maxDpr = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1;
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;

      fogCanvas.width = canvas.width;
      fogCanvas.height = canvas.height;

      particles.setMaxParticles(quality === 'low' ? 90 : quality === 'medium' ? 170 : 260);
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);

    const vibrate = (ms: number) => {
      if (saveDataRef.current.settings.vibration && navigator.vibrate) {
        navigator.vibrate(ms);
      }
    };

    const buildRunState = (): ActiveRunState => {
      const exploredIndices: number[] = [];
      for (let i = 0; i < explored.length; i++) {
        if (explored[i] === 1) exploredIndices.push(i);
      }
      return {
        level: maze.config.level,
        playerX,
        playerY,
        elapsedSeconds,
        collectedCoinIds: coins.filter((c) => c.collected).map((c) => c.id),
        collectedPerkIds: perks.filter((p) => p.collected).map((p) => p.id),
        exploredIndices,
        hasShield: activePerks.has('SHIELD'),
      };
    };

    const emitHud = () => {
      const baseRadius = getUpgradeValue('flashlight', saveDataRef.current.upgrades);
      const coinsInRun = coins
        .filter((c) => c.collected)
        .reduce((sum, c) => sum + c.value, 0);
      const totalLevelCoins = coins.reduce((sum, c) => sum + c.value, 0);
      const explorationPercent = Math.min(
        100,
        Math.round((exploredCount / Math.max(1, maze.totalWalkableCells)) * 100),
      );
      callbacksRef.current.onHudUpdate({
        level: maze.config.level,
        chapterName: chapter.name,
        coinsInRun,
        totalLevelCoins,
        explorationPercent,
        elapsedSeconds,
        flashlightRadius: Math.round(currentLightRadius),
        baseFlashlightRadius: baseRadius,
        activePerks: Array.from(activePerks.values()),
        hasShield: activePerks.has('SHIELD'),
        isDrained: currentLightRadius < baseRadius * 0.85,
      });
    };

    // Initial HUD emit
    emitHud();

    let hudTimer = 0;
    let saveTimer = 0;
    let trailTimer = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const triggerHit = (sourceX: number, sourceY: number) => {
      if (invulnTimer > 0 || completed) return;

      if (activePerks.has('SHIELD')) {
        activePerks.delete('SHIELD');
        invulnTimer = 1.6;
        shakeTimer = 0.2;
        audio.playShieldBreak();
        vibrate(45);
        particles.emit(playerX, playerY, 24, '#34d399', 140, 3.2, 0.7);
        particles.addText(playerX, playerY - 18, 'SHIELD ABSORBED', '#34d399');
        emitHud();
        return;
      }

      invulnTimer = 1.4;
      shakeTimer = 0.32;
      elapsedSeconds += 3; // 3s time penalty on hit
      audio.playHit();
      vibrate(80);

      // Gentle knockback away from hazard
      const dx = playerX - sourceX;
      const dy = playerY - sourceY;
      const d = Math.hypot(dx, dy) || 1;
      const pushed = resolveMazeCollision(
        playerX + (dx / d) * 18,
        playerY + (dy / d) * 18,
        9,
        maze,
        hazards,
      );
      playerX = pushed.x;
      playerY = pushed.y;

      particles.emit(playerX, playerY, 20, '#fb7185', 130, 3, 0.6);
      particles.addText(playerX, playerY - 18, '+3s SHOCK', '#fb7185');
    };

    const step = (now: number) => {
      rafId = requestAnimationFrame(step);
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      if (document.hidden || pausedRef.current || completed) {
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      globalTime += dt;
      elapsedSeconds += dt;
      if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

      const settings = saveDataRef.current.settings;
      const upgrades = saveDataRef.current.upgrades;
      const baseSpeed = getUpgradeValue('speed', upgrades);
      const baseLight = getUpgradeValue('flashlight', upgrades);
      const baseMagnet = getUpgradeValue('magnet', upgrades);
      const perkMult = getUpgradeValue('perkDuration', upgrades);

      // 1. Gather input vector
      let ix = joystickVectorRef.current.x;
      let iy = joystickVectorRef.current.y;

      if (keysDown.has('w') || keysDown.has('arrowup')) iy -= 1;
      if (keysDown.has('s') || keysDown.has('arrowdown')) iy += 1;
      if (keysDown.has('a') || keysDown.has('arrowleft')) ix -= 1;
      if (keysDown.has('d') || keysDown.has('arrowright')) ix += 1;

      const mag = Math.hypot(ix, iy);
      if (mag > 1) {
        ix /= mag;
        iy /= mag;
      }

      // Apply magnet field forces from hazards
      let forceX = 0;
      let forceY = 0;
      let drainedFactor = 1.0;
      const timeFrozen = activePerks.has('TIME_FREEZE');

      for (const h of hazards) {
        if (h.type === 'ENERGY_DRAIN') {
          const d = Math.hypot(playerX - h.x, playerY - h.y);
          if (d < h.radius) {
            const closeness = 1 - d / h.radius;
            drainedFactor = Math.min(drainedFactor, 1 - closeness * (h.strength ?? 0.45));
          }
        } else if (h.type === 'MAGNET_FIELD' && !timeFrozen) {
          const dx = h.x - playerX;
          const dy = h.y - playerY;
          const d = Math.hypot(dx, dy);
          if (d > 6 && d < h.radius) {
            const pull = (1 - d / h.radius) * (h.strength ?? 80);
            forceX += (dx / d) * pull;
            forceY += (dy / d) * pull;
          }
        }
      }

      // Smooth velocity interpolation
      const targetVx = ix * baseSpeed + forceX;
      const targetVy = iy * baseSpeed + forceY;
      const accel = 1 - Math.exp(-16 * dt);
      vx += (targetVx - vx) * accel;
      vy += (targetVy - vy) * accel;

      const nextPos = resolveMazeCollision(
        playerX + vx * dt,
        playerY + vy * dt,
        9,
        maze,
        hazards,
      );
      const movedDist = Math.hypot(nextPos.x - playerX, nextPos.y - playerY);
      playerX = nextPos.x;
      playerY = nextPos.y;

      if (movedDist > 0.35) {
        audio.playMoveStep();
        trailTimer += dt;
        if (trailTimer >= 0.045 && !settings.reducedMotion) {
          trailTimer = 0;
          particles.emit(playerX, playerY, 1, '#00f0ff', 18, 2.0, 0.35);
        }
      }

      // 2. Smooth flashlight & camera follow
      const lightLerp = 1 - Math.exp(-18 * dt);
      lightX += (playerX - lightX) * lightLerp;
      lightY += (playerY - lightY) * lightLerp;

      const camLerp = 1 - Math.exp(-9 * dt);
      camX += (playerX - camX) * camLerp;
      camY += (playerY - camY) * camLerp;

      // Update active perks
      for (const [pType, pData] of activePerks.entries()) {
        if (pType === 'SHIELD') continue;
        pData.remaining -= dt;
        if (pData.remaining <= 0) {
          activePerks.delete(pType);
        }
      }

      // Compute target flashlight radius
      let targetLight = baseLight * drainedFactor;
      if (activePerks.has('ENERGY_BOOST')) targetLight *= 1.65;
      if (activePerks.has('FLASH_BURST')) targetLight *= 2.35;
      if (activePerks.has('GHOST_LIGHT')) targetLight *= 2.75;

      const pulseWave = settings.reducedMotion ? 0 : Math.sin(globalTime * 3.2) * 2.5;
      currentLightRadius += (targetLight + pulseWave - currentLightRadius) * (1 - Math.exp(-8 * dt));

      if (activePerks.has('SCANNER')) {
        scannerPulseRadius = (scannerPulseRadius + 240 * dt) % 280;
      } else {
        scannerPulseRadius = 0;
      }

      // 3. Mark explored cells within light radius
      const markRadius = Math.max(currentLightRadius * 0.92, cellSize * 0.85);
      const minC = Math.max(0, Math.floor((playerX - markRadius) / cellSize));
      const maxC = Math.min(cols - 1, Math.floor((playerX + markRadius) / cellSize));
      const minR = Math.max(0, Math.floor((playerY - markRadius) / cellSize));
      const maxR = Math.min(rows - 1, Math.floor((playerY + markRadius) / cellSize));
      const markSq = markRadius * markRadius;

      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const idx = r * cols + c;
          if (explored[idx] === 1) continue;
          const cx = c * cellSize + cellSize / 2;
          const cy = r * cellSize + cellSize / 2;
          if (distSq(playerX, playerY, cx, cy) <= markSq) {
            explored[idx] = 1;
            exploredCount++;
          }
        }
      }

      // 4. Update Coins & Magnet
      const magnetActive = activePerks.has('COIN_MAGNET');
      const magnetRadius = magnetActive ? Math.max(baseMagnet * 2.5, 175) : baseMagnet;

      for (const coin of coins) {
        if (coin.collected) continue;
        if (coin.moving && !timeFrozen) {
          coin.movePhase += dt * 2.1;
          coin.x = coin.baseX + Math.cos(coin.movePhase) * coin.moveRadius;
          coin.y = coin.baseY + Math.sin(coin.movePhase * 1.3) * coin.moveRadius;
        }
        const d = Math.hypot(playerX - coin.x, playerY - coin.y);
        if (d < magnetRadius && d > 1) {
          const pullSpeed = magnetActive ? 290 : 140;
          coin.x += ((playerX - coin.x) / d) * pullSpeed * dt;
          coin.y += ((playerY - coin.y) / d) * pullSpeed * dt;
        }
        if (d < 16) {
          coin.collected = true;
          audio.playCoinPickup(coin.hidden);
          vibrate(15);
          particles.emit(
            coin.x,
            coin.y,
            coin.hidden ? 18 : 10,
            coin.hidden ? '#fde047' : '#fbbf24',
            95,
            2.6,
            0.5,
          );
          particles.addText(
            coin.x,
            coin.y - 12,
            coin.hidden ? `+${coin.value} HIDDEN!` : `+${coin.value}`,
            '#fbbf24',
          );
          emitHud();
        }
      }

      // 5. Update Perks
      for (const perk of perks) {
        if (perk.collected) continue;
        if (distSq(playerX, playerY, perk.x, perk.y) < 20 * 20) {
          perk.collected = true;
          const meta = PERKS[perk.type];
          audio.playPerkPickup(perk.type);
          vibrate(25);
          particles.emit(perk.x, perk.y, 20, meta.color, 120, 3, 0.65);
          particles.addText(perk.x, perk.y - 14, meta.name.toUpperCase(), meta.color);

          if (perk.type === 'SHIELD') {
            activePerks.set('SHIELD', { type: 'SHIELD', remaining: 1, duration: 1 });
          } else {
            const dur = meta.baseDuration * perkMult;
            activePerks.set(perk.type, { type: perk.type, remaining: dur, duration: dur });
          }
          emitHud();
        }
      }

      // 6. Update Teleporters
      for (const tp of teleporters) {
        if (tp.cooldown > 0) {
          tp.cooldown = Math.max(0, tp.cooldown - dt);
          continue;
        }
        if (distSq(playerX, playerY, tp.a.x, tp.a.y) < 16 * 16) {
          playerX = tp.b.x;
          playerY = tp.b.y;
          tp.cooldown = 1.6;
          audio.playTeleport();
          vibrate(30);
          particles.emit(tp.b.x, tp.b.y, 22, tp.color, 130, 3, 0.6);
        } else if (distSq(playerX, playerY, tp.b.x, tp.b.y) < 16 * 16) {
          playerX = tp.a.x;
          playerY = tp.a.y;
          tp.cooldown = 1.6;
          audio.playTeleport();
          vibrate(30);
          particles.emit(tp.a.x, tp.a.y, 22, tp.color, 130, 3, 0.6);
        }
      }

      // 7. Update Hazards
      for (const h of hazards) {
        if (!timeFrozen) {
          if (h.type === 'MOVING_ORB' && h.waypoints && h.waypoints.length > 1) {
            const target = h.waypoints[h.waypointIndex ?? 1];
            const dx = target.x - h.x;
            const dy = target.y - h.y;
            const d = Math.hypot(dx, dy);
            const spd = h.speed ?? 65;
            if (d < spd * dt + 2) {
              h.x = target.x;
              h.y = target.y;
              h.waypointIndex = ((h.waypointIndex ?? 1) + 1) % h.waypoints.length;
            } else {
              h.x += (dx / d) * spd * dt;
              h.y += (dy / d) * spd * dt;
            }
          } else if (h.type === 'SHADOW_CREATURE') {
            const distToPlayer = Math.hypot(playerX - h.x, playerY - h.y);
            const flee = activePerks.has('FLASH_BURST');
            const spd = h.speed ?? 58;
            if (distToPlayer < 145 && distToPlayer > 1) {
              const dir = flee ? -1 : 1;
              const nx = h.x + ((playerX - h.x) / distToPlayer) * spd * dir * dt;
              const ny = h.y + ((playerY - h.y) / distToPlayer) * spd * dir * dt;
              const resolved = resolveMazeCollision(nx, ny, h.radius, maze, []);
              h.x = resolved.x;
              h.y = resolved.y;
            } else if (h.waypoints && h.waypoints.length > 1) {
              const target = h.waypoints[h.waypointIndex ?? 1];
              const dx = target.x - h.x;
              const dy = target.y - h.y;
              const d = Math.hypot(dx, dy);
              if (d < 4) {
                h.waypointIndex = ((h.waypointIndex ?? 1) + 1) % h.waypoints.length;
              } else {
                h.x += (dx / d) * (spd * 0.7) * dt;
                h.y += (dy / d) * (spd * 0.7) * dt;
              }
            }
          } else if (h.type === 'LASER_BARRIER') {
            const period = h.period ?? 4.0;
            h.phase = ((h.phase ?? 0) + dt) % period;
            const t = h.phase;
            h.warning = t >= 1.8 && t < 2.6;
            const wasActive = h.active;
            h.active = t >= 2.6;
            if (h.warning && !wasActive && distSq(playerX, playerY, h.x, h.y) < 160 * 160) {
              audio.playHazardWarning();
            }
          } else if (h.type === 'PHANTOM_WALL') {
            const period = h.period ?? 4.6;
            h.phase = ((h.phase ?? 0) + dt) % period;
            const t = h.phase;
            h.warning = t >= 2.2 && t < 2.9;
            h.active = t >= 2.9;
          }
        }

        // Collision checks
        if (h.type === 'MOVING_ORB' || h.type === 'SHADOW_CREATURE') {
          const hitDist = h.radius + 8;
          if (distSq(playerX, playerY, h.x, h.y) < hitDist * hitDist) {
            triggerHit(h.x, h.y);
          }
        } else if (h.type === 'LASER_BARRIER' && h.active) {
          if (h.orientation === 'horizontal') {
            if (Math.abs(playerX - h.x) < h.radius && Math.abs(playerY - h.y) < 11) {
              triggerHit(h.x, h.y);
            }
          } else {
            if (Math.abs(playerY - h.y) < h.radius && Math.abs(playerX - h.x) < 11) {
              triggerHit(h.x, h.y);
            }
          }
        }
      }

      // 8. Check Exit Portal
      if (distSq(playerX, playerY, maze.exitPos.x, maze.exitPos.y) < 22 * 22) {
        completed = true;
        audio.playLevelComplete();
        vibrate(50);
        const coinsCollectedValue = coins
          .filter((c) => c.collected)
          .reduce((sum, c) => sum + c.value, 0);
        const explorationPercent = Math.min(
          100,
          Math.round((exploredCount / Math.max(1, maze.totalWalkableCells)) * 100),
        );
        callbacksRef.current.onLevelComplete({
          timeSeconds: Math.round(elapsedSeconds * 10) / 10,
          explorationPercent,
          coinsCollectedValue,
        });
        return;
      }

      particles.update(dt);

      // Periodic HUD & save updates
      hudTimer += dt;
      if (hudTimer >= 0.12) {
        hudTimer = 0;
        emitHud();
      }
      saveTimer += dt;
      if (saveTimer >= 2.5) {
        saveTimer = 0;
        callbacksRef.current.onSaveRunState(buildRunState());
      }

      // ================= RENDER =================
      ctx.save();
      ctx.scale(dpr, dpr);

      // Clear background
      ctx.fillStyle = '#050610';
      ctx.fillRect(0, 0, viewW, viewH);

      const shakeX = shakeTimer > 0 && !settings.reducedMotion ? (Math.random() - 0.5) * 8 : 0;
      const shakeY = shakeTimer > 0 && !settings.reducedMotion ? (Math.random() - 0.5) * 8 : 0;

      const offsetX = viewW / 2 - camX + shakeX;
      const offsetY = viewH / 2 - camY + shakeY;

      ctx.save();
      ctx.translate(offsetX, offsetY);

      // Visible cell bounds for culling
      const visMinC = Math.max(0, Math.floor((camX - viewW / 2) / cellSize) - 1);
      const visMaxC = Math.min(cols - 1, Math.ceil((camX + viewW / 2) / cellSize) + 1);
      const visMinR = Math.max(0, Math.floor((camY - viewH / 2) / cellSize) - 1);
      const visMaxR = Math.min(rows - 1, Math.ceil((camY + viewH / 2) / cellSize) + 1);

      // Floor subtle grid & explored memory tint
      for (let r = visMinR; r <= visMaxR; r++) {
        for (let c = visMinC; c <= visMaxC; c++) {
          const x0 = c * cellSize;
          const y0 = r * cellSize;
          const isExp = explored[r * cols + c] === 1;
          ctx.fillStyle = isExp ? '#0a1226' : '#060814';
          ctx.fillRect(x0, y0, cellSize, cellSize);
        }
      }

      // Energy drains & magnet fields (ground layer)
      for (const h of hazards) {
        if (h.type === 'ENERGY_DRAIN') {
          const grad = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, h.radius);
          grad.addColorStop(0, 'rgba(139, 92, 246, 0.45)');
          grad.addColorStop(0.6, 'rgba(88, 28, 135, 0.2)');
          grad.addColorStop(1, 'rgba(5, 6, 16, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (h.type === 'MAGNET_FIELD') {
          const pulse = 0.75 + Math.sin(globalTime * 4 + (h.phase ?? 0)) * 0.25;
          ctx.strokeStyle = `rgba(192, 132, 252, ${0.32 * pulse})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius * 0.65, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius * 0.35, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Teleporters
      for (const tp of teleporters) {
        for (const pad of [tp.a, tp.b]) {
          ctx.strokeStyle = tp.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, 13 + Math.sin(globalTime * 5) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `${tp.color}33`;
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Exit Portal (cyan-purple animated energy rings)
      const ex = maze.exitPos.x;
      const ey = maze.exitPos.y;
      const portalGrad = ctx.createRadialGradient(ex, ey, 3, ex, ey, 28);
      portalGrad.addColorStop(0, 'rgba(0, 240, 255, 0.95)');
      portalGrad.addColorStop(0.5, 'rgba(192, 132, 252, 0.55)');
      portalGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = portalGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(globalTime * 1.8);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.rotate(-globalTime * 3.1);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 1.3);
      ctx.stroke();
      ctx.restore();

      // Coins
      for (const coin of coins) {
        if (coin.collected) continue;
        const pulse = Math.sin(globalTime * 4.5 + coin.pulseOffset);
        const r = (coin.hidden ? 7.5 : 6) + pulse * 0.9;
        ctx.fillStyle = coin.hidden ? 'rgba(253, 224, 71, 0.25)' : 'rgba(251, 191, 36, 0.22)';
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, r + 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = coin.hidden ? '#fde047' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.arc(coin.x - 1.5, coin.y - 1.5, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Perks
      for (const perk of perks) {
        if (perk.collected) continue;
        const meta = PERKS[perk.type];
        const bob = Math.sin(globalTime * 3.5 + perk.pulseOffset) * 2.5;
        const py = perk.y + bob;

        ctx.fillStyle = `${meta.color}33`;
        ctx.beginPath();
        ctx.arc(perk.x, py, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 2;
        ctx.save();
        ctx.translate(perk.x, py);
        ctx.rotate(Math.PI / 4 + globalTime * 0.9);
        ctx.strokeRect(-7, -7, 14, 14);
        ctx.fillStyle = meta.color;
        ctx.fillRect(-3.5, -3.5, 7, 7);
        ctx.restore();
      }

      // Maze Walls (dark navy core + thin neon outline)
      ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = chapter.wallColor;
      ctx.beginPath();
      for (let r = visMinR; r <= visMaxR; r++) {
        for (let c = visMinC; c <= visMaxC; c++) {
          const cell = maze.grid[r][c];
          const x0 = c * cellSize;
          const y0 = r * cellSize;
          const x1 = x0 + cellSize;
          const y1 = y0 + cellSize;
          if (cell.top) {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y0);
          }
          if (cell.left) {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x0, y1);
          }
          if (r === rows - 1 && cell.bottom) {
            ctx.moveTo(x0, y1);
            ctx.lineTo(x1, y1);
          }
          if (c === cols - 1 && cell.right) {
            ctx.moveTo(x1, y0);
            ctx.lineTo(x1, y1);
          }
        }
      }
      ctx.stroke();

      // Thin neon wall edge highlight
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = chapter.accentColor;
      ctx.globalAlpha = 0.72;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Dynamic Hazards (Phantom walls, Lasers, Orbs, Shadow Creatures)
      for (const h of hazards) {
        if (h.type === 'PHANTOM_WALL' && h.col !== undefined && h.row !== undefined) {
          const x = (h.col + 1) * cellSize;
          const y0 = h.row * cellSize;
          const y1 = y0 + cellSize;
          if (h.active) {
            ctx.strokeStyle = '#a78bfa';
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(x, y0);
            ctx.lineTo(x, y1);
            ctx.stroke();
          } else if (h.warning) {
            ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
            ctx.setLineDash([5, 5]);
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(x, y0);
            ctx.lineTo(x, y1);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else if (h.type === 'LASER_BARRIER') {
          const len = h.radius;
          const x1 = h.orientation === 'horizontal' ? h.x - len : h.x;
          const y1 = h.orientation === 'horizontal' ? h.y : h.y - len;
          const x2 = h.orientation === 'horizontal' ? h.x + len : h.x;
          const y2 = h.orientation === 'horizontal' ? h.y : h.y + len;

          if (h.active) {
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.stroke();
          } else if (h.warning) {
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else if (h.type === 'MOVING_ORB') {
          ctx.fillStyle = timeFrozen ? 'rgba(56, 189, 248, 0.35)' : 'rgba(244, 63, 94, 0.3)';
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius + 5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = timeFrozen ? '#38bdf8' : '#f43f5e';
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (h.type === 'SHADOW_CREATURE') {
          ctx.fillStyle = timeFrozen ? 'rgba(56, 189, 248, 0.3)' : 'rgba(217, 70, 239, 0.35)';
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius + 6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#1e052b';
          ctx.strokeStyle = timeFrozen ? '#38bdf8' : '#e879f9';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Particles (world layer)
      particles.render(ctx);

      // Player (tiny cyan glowing square with animated core)
      const blink = invulnTimer > 0 && Math.floor(globalTime * 16) % 2 === 0;
      if (!blink) {
        const pGlow = ctx.createRadialGradient(playerX, playerY, 2, playerX, playerY, 22);
        pGlow.addColorStop(0, 'rgba(0, 240, 255, 0.75)');
        pGlow.addColorStop(1, 'rgba(0, 240, 255, 0)');
        ctx.fillStyle = pGlow;
        ctx.beginPath();
        ctx.arc(playerX, playerY, 22, 0, Math.PI * 2);
        ctx.fill();

        const sqSize = 14;
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(playerX - sqSize / 2, playerY - sqSize / 2, sqSize, sqSize);

        const coreSize = 6 + Math.sin(globalTime * 7) * 1.2;
        ctx.fillStyle = '#e0faff';
        ctx.fillRect(playerX - coreSize / 2, playerY - coreSize / 2, coreSize, coreSize);
      }

      // Shield ring around player
      if (activePerks.has('SHIELD')) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(playerX, playerY, 15 + Math.sin(globalTime * 5) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore(); // end world transform

      // ================= FOG OF WAR LAYER =================
      fogCtx.save();
      fogCtx.setTransform(1, 0, 0, 1, 0, 0);
      fogCtx.globalCompositeOperation = 'source-over';
      fogCtx.fillStyle = '#02030a';
      fogCtx.fillRect(0, 0, fogCanvas.width, fogCanvas.height);

      fogCtx.scale(dpr, dpr);
      fogCtx.translate(offsetX, offsetY);
      fogCtx.globalCompositeOperation = 'destination-out';

      // Faintly reveal previously explored cells (memory glow)
      fogCtx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      for (let r = visMinR; r <= visMaxR; r++) {
        for (let c = visMinC; c <= visMaxC; c++) {
          if (explored[r * cols + c] === 1) {
            fogCtx.fillRect(c * cellSize - 2, r * cellSize - 2, cellSize + 4, cellSize + 4);
          }
        }
      }

      // Scanner sonar reveal
      if (activePerks.has('SCANNER') && scannerPulseRadius > 0) {
        const scanGrad = fogCtx.createRadialGradient(
          lightX,
          lightY,
          Math.max(0, scannerPulseRadius - 45),
          lightX,
          lightY,
          scannerPulseRadius + 20,
        );
        scanGrad.addColorStop(0, 'rgba(255,255,255,0)');
        scanGrad.addColorStop(0.5, 'rgba(255,255,255,0.65)');
        scanGrad.addColorStop(1, 'rgba(255,255,255,0)');
        fogCtx.fillStyle = scanGrad;
        fogCtx.beginPath();
        fogCtx.arc(lightX, lightY, scannerPulseRadius + 20, 0, Math.PI * 2);
        fogCtx.fill();
      }

      // Primary circular flashlight gradient
      const fGrad = fogCtx.createRadialGradient(
        lightX,
        lightY,
        currentLightRadius * 0.12,
        lightX,
        lightY,
        currentLightRadius,
      );
      fGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      fGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.92)');
      fGrad.addColorStop(0.82, 'rgba(255, 255, 255, 0.42)');
      fGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      fogCtx.fillStyle = fGrad;
      fogCtx.beginPath();
      fogCtx.arc(lightX, lightY, currentLightRadius, 0, Math.PI * 2);
      fogCtx.fill();
      fogCtx.restore();

      // Composite fog onto main canvas
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(fogCanvas, 0, 0);
      ctx.restore();

      // Subtle scanner ring overlay above fog
      if (activePerks.has('SCANNER') && scannerPulseRadius > 0) {
        ctx.save();
        ctx.translate(offsetX, offsetY);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(lightX, lightY, scannerPulseRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // end dpr scale
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('resize', updateCanvasSize);
      if (!completed) {
        callbacksRef.current.onSaveRunState(buildRunState());
      }
    };
  }, [maze, initialRunState, joystickVectorRef]);

  return <canvas ref={canvasRef} className="game-canvas" />;
};
