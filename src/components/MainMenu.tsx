import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Compass,
  Film,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Sparkles,
  Zap,
} from 'lucide-react';
import { getUpgradeValue } from '../data/upgrades';
import { audio } from '../systems/audio';
import { getOverallCompletionPercent } from '../systems/storage';
import type { SaveData, ScreenState } from '../types/game';

interface MainMenuProps {
  saveData: SaveData;
  onNavigate: (screen: ScreenState) => void;
  onContinue: () => void;
  onNewGameConfirmed: () => void;
  onWatchStory: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onNavigate,
  onContinue,
  onNewGameConfirmed,
  onWatchStory,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const completionPercent = getOverallCompletionPercent(saveData);
  const flashlightTier = saveData.upgrades.flashlight + 1;
  const flashlightUnits = getUpgradeValue('flashlight', saveData.upgrades);
  const hasExistingProgress =
    saveData.hasStarted ||
    saveData.highestUnlockedLevel > 1 ||
    saveData.totalCoins > 0 ||
    Object.keys(saveData.levelStats).length > 0;

  const handleNewGameClick = () => {
    audio.playClick();
    if (hasExistingProgress) {
      setConfirmReset(true);
    } else {
      onNewGameConfirmed();
    }
  };

  return (
    <div className="screen-container menu-screen">
      <div className="menu-content">
        <header className="menu-header">
          <div className="menu-badge">NEON LABYRINTH // 100 SECTORS</div>
          <h1 className="game-title">DARKPATH</h1>
          <p className="game-subtitle">BEYOND THE LIGHT</p>
        </header>

        <section className="stats-strip" aria-label="Player Progress">
          <div className="stat-pill">
            <Coins size={16} className="icon-gold" />
            <div>
              <span className="stat-label">TOTAL COINS</span>
              <span className="stat-val gold">{saveData.totalCoins}</span>
            </div>
          </div>
          <div className="stat-pill">
            <Compass size={16} className="icon-cyan" />
            <div>
              <span className="stat-label">CURRENT</span>
              <span className="stat-val">LV {saveData.currentLevel}</span>
            </div>
          </div>
          <div className="stat-pill">
            <Award size={16} className="icon-purple" />
            <div>
              <span className="stat-label">UNLOCKED</span>
              <span className="stat-val">{saveData.highestUnlockedLevel}/100</span>
            </div>
          </div>
          <div className="stat-pill">
            <Zap size={16} className="icon-cyan" />
            <div>
              <span className="stat-label">FLASHLIGHT</span>
              <span className="stat-val">
                T{flashlightTier} ({flashlightUnits}u)
              </span>
            </div>
          </div>
          <div className="stat-pill">
            <Sparkles size={16} className="icon-emerald" />
            <div>
              <span className="stat-label">COMPLETION</span>
              <span className="stat-val">{completionPercent}%</span>
            </div>
          </div>
        </section>

        <nav className="menu-actions" aria-label="Main Menu">
          <button
            className="btn-neon btn-primary"
            onClick={() => {
              audio.playClick();
              onContinue();
            }}
          >
            <Play size={18} />
            <span>
              CONTINUE {saveData.activeRun ? `(SECTOR ${saveData.activeRun.level})` : `(SECTOR ${saveData.currentLevel})`}
            </span>
          </button>

          <button className="btn-neon" onClick={handleNewGameClick}>
            <RotateCcw size={18} />
            <span>NEW GAME</span>
          </button>

          <div className="menu-grid-2">
            <button
              className="btn-neon"
              onClick={() => {
                audio.playClick();
                onNavigate('levelSelect');
              }}
            >
              <Compass size={18} />
              <span>LEVEL SELECT</span>
            </button>

            <button
              className="btn-neon btn-accent-gold"
              onClick={() => {
                audio.playClick();
                onNavigate('upgrades');
              }}
            >
              <Zap size={18} />
              <span>UPGRADES</span>
            </button>

            <button
              className="btn-neon"
              onClick={() => {
                audio.playClick();
                onNavigate('howToPlay');
              }}
            >
              <BookOpen size={18} />
              <span>HOW TO PLAY</span>
            </button>

            <button
              className="btn-neon"
              onClick={() => {
                audio.playClick();
                onNavigate('settings');
              }}
            >
              <SettingsIcon size={18} />
              <span>SETTINGS</span>
            </button>
          </div>

          <button
            className="btn-neon btn-story"
            onClick={() => {
              audio.playClick();
              onWatchStory();
            }}
          >
            <Film size={18} />
            <span>STORY OF OUR SQUARE</span>
          </button>
        </nav>
      </div>

      {confirmReset && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2 className="modal-title">RESET PROGRESS?</h2>
            <p className="modal-text">
              Starting a new game will erase your unlocked levels, coins, and permanent upgrades.
              Your audio and display settings will be kept.
            </p>
            <div className="modal-actions">
              <button
                className="btn-neon"
                onClick={() => {
                  audio.playClick();
                  setConfirmReset(false);
                }}
              >
                CANCEL
              </button>
              <button
                className="btn-neon btn-danger"
                onClick={() => {
                  audio.playClick();
                  setConfirmReset(false);
                  onNewGameConfirmed();
                }}
              >
                CONFIRM RESET
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
