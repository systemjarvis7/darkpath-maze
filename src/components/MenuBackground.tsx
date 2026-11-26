import React, { useEffect, useRef } from 'react';
import { getLevelConfig } from '../data/chapters';
import { generateMaze } from '../systems/mazeGenerator';

interface MenuBackgroundProps {
  reducedMotion: boolean;
}

export const MenuBackground: React.FC<MenuBackgroundProps> = ({ reducedMotion }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const maze = generateMaze(getLevelConfig(3));
    const { cols, rows, cellSize } = maze.config;

    // Build a simple looping path through open cells using DFS walk
    const visited = new Set<string>();
    const path: Array<{ x: number; y: number }> = [];

    const dfs = (c: number, r: number) => {
      visited.add(`${c},${r}`);
      path.push({ x: c * cellSize + cellSize / 2, y: r * cellSize + cellSize / 2 });
      const cell = maze.grid[r][c];
      const nexts: Array<[number, number]> = [];
      if (!cell.right && c < cols - 1) nexts.push([c + 1, r]);
      if (!cell.bottom && r < rows - 1) nexts.push([c, r + 1]);
      if (!cell.left && c > 0) nexts.push([c - 1, r]);
      if (!cell.top && r > 0) nexts.push([c, r - 1]);
      for (const [nc, nr] of nexts) {
        if (!visited.has(`${nc},${nr}`)) {
          dfs(nc, nr);
          path.push({ x: c * cellSize + cellSize / 2, y: r * cellSize + cellSize / 2 });
        }
      }
    };
    dfs(0, 0);

    let pathIdx = 0;
    let px = path[0].x;
    let py = path[0].y;
    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (document.hidden) return;

      if (!reducedMotion && path.length > 1) {
        const target = path[pathIdx];
        const dx = target.x - px;
        const dy = target.y - py;
        const d = Math.hypot(dx, dy);
        const speed = 78;
        if (d < speed * dt + 2) {
          px = target.x;
          py = target.y;
          pathIdx = (pathIdx + 1) % path.length;
        } else {
          px += (dx / d) * speed * dt;
          py += (dy / d) * speed * dt;
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w <= 0 || h <= 0 || !Number.isFinite(px) || !Number.isFinite(py)) return;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#050610';
      ctx.fillRect(0, 0, w, h);

      const scale = Math.max(w / (cols * cellSize), h / (rows * cellSize)) * 0.9;
      const offsetX = (w - cols * cellSize * scale) / 2;
      const offsetY = (h - rows * cellSize * scale) / 2;

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // Subtle maze walls
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.12)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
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

      // Ambient flashlight around wandering square
      const glow = ctx.createRadialGradient(px, py, 4, px, py, 145);
      glow.addColorStop(0, 'rgba(0, 240, 255, 0.34)');
      glow.addColorStop(0.5, 'rgba(192, 132, 252, 0.12)');
      glow.addColorStop(1, 'rgba(5, 6, 16, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 145, 0, Math.PI * 2);
      ctx.fill();

      // Wandering glowing square
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(px - 6, py - 6, 12, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 2.5, py - 2.5, 5, 5);

      ctx.restore();

      // Vignette overlay so menu text stays crisp
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, Math.max(w, h) * 0.75);
      vig.addColorStop(0, 'rgba(5, 6, 16, 0.35)');
      vig.addColorStop(1, 'rgba(5, 6, 16, 0.88)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return <canvas ref={canvasRef} className="menu-bg-canvas" />;
};
