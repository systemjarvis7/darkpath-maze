import React from 'react';
import { Home, Play, RotateCcw, Settings } from 'lucide-react';
import { audio } from '../systems/audio';

interface PauseModalProps {
  level: number;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  level,
  onResume,
  onRestart,
  onSettings,
  onMainMenu,
}) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-kicker">SECTOR {level}</div>
        <h2 className="modal-title">PAUSED</h2>

        <div className="modal-stack">
          <button
            className="btn-neon btn-primary"
            onClick={() => {
              audio.playClick();
              onResume();
            }}
          >
            <Play size={18} />
            <span>RESUME</span>
          </button>

          <button
            className="btn-neon"
            onClick={() => {
              audio.playClick();
              onRestart();
            }}
          >
            <RotateCcw size={18} />
            <span>RESTART SECTOR</span>
          </button>

          <button
            className="btn-neon"
            onClick={() => {
              audio.playClick();
              onSettings();
            }}
          >
            <Settings size={18} />
            <span>SETTINGS</span>
          </button>

          <button
            className="btn-neon"
            onClick={() => {
              audio.playClick();
              onMainMenu();
            }}
          >
            <Home size={18} />
            <span>MAIN MENU</span>
          </button>
        </div>
      </div>
    </div>
  );
};
