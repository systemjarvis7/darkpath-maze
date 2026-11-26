import React from 'react';
import { Coins, Compass, Maximize, Pause, Shield, Zap } from 'lucide-react';
import { PERKS } from '../data/perks';
import { audio } from '../systems/audio';
import type { HudSnapshot } from './GameCanvas';

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleFullscreen: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onPause,
  onToggleFullscreen,
}) => {
  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="game-hud">
      <div className="hud-top">
        <div className="hud-group">
          <div className="hud-pill hud-level">
            <span className="hud-kicker">SECTOR {hud.level}</span>
            <span className="hud-chapter">{hud.chapterName}</span>
          </div>

          <div className="hud-pill">
            <Coins size={15} className="icon-gold" />
            <span className="hud-val gold">
              {hud.coinsInRun}/{hud.totalLevelCoins}
            </span>
          </div>

          <div className="hud-pill hide-xs">
            <Compass size={15} className="icon-cyan" />
            <span className="hud-val">{hud.explorationPercent}%</span>
          </div>

          <div className={`hud-pill ${hud.isDrained ? 'drained' : ''}`}>
            <Zap size={15} className={hud.isDrained ? 'icon-purple' : 'icon-cyan'} />
            <span className="hud-val">{hud.flashlightRadius}u</span>
          </div>

          <div className="hud-pill hide-xs">
            <span className="hud-val mono">{formatTime(hud.elapsedSeconds)}</span>
          </div>
        </div>

        <div className="hud-actions">
          <button
            className="btn-icon hud-btn"
            onClick={() => {
              audio.playClick();
              onToggleFullscreen();
            }}
            aria-label="Toggle Fullscreen"
          >
            <Maximize size={18} />
          </button>
          <button
            className="btn-icon hud-btn"
            onClick={() => {
              audio.playClick();
              onPause();
            }}
            aria-label="Pause Game"
          >
            <Pause size={18} />
          </button>
        </div>
      </div>

      {hud.activePerks.length > 0 && (
        <div className="hud-perks">
          {hud.activePerks.map((ap) => {
            const meta = PERKS[ap.type];
            const pct =
              ap.type === 'SHIELD'
                ? 100
                : Math.max(0, Math.min(100, (ap.remaining / ap.duration) * 100));
            return (
              <div
                key={ap.type}
                className="hud-perk-chip"
                style={{ borderColor: meta.color, color: meta.color }}
              >
                <div className="hud-perk-row">
                  {ap.type === 'SHIELD' ? <Shield size={13} /> : <Zap size={13} />}
                  <span>{meta.shortName}</span>
                  <span className="mono">
                    {ap.type === 'SHIELD' ? '1x' : `${Math.ceil(ap.remaining)}s`}
                  </span>
                </div>
                <div className="hud-perk-bar">
                  <div
                    className="hud-perk-fill"
                    style={{ width: `${pct}%`, background: meta.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
