import React from 'react';
import { ArrowRight, Coins, Home, RotateCcw, Star } from 'lucide-react';
import { audio } from '../systems/audio';
import type { LevelCompletionResult } from '../types/game';

interface LevelCompleteModalProps {
  result: LevelCompletionResult;
  onNextLevel: () => void;
  onRetry: () => void;
  onMainMenu: () => void;
}

export const LevelCompleteModal: React.FC<LevelCompleteModalProps> = ({
  result,
  onNextLevel,
  onRetry,
  onMainMenu,
}) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card complete-card">
        <div className="modal-kicker">PORTAL REACHED</div>
        <h2 className="modal-title">SECTOR {result.level} CLEARED</h2>

        <div className="complete-stars">
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              size={30}
              className={s <= result.stars ? 'star-filled' : 'star-empty'}
              fill={s <= result.stars ? '#fbbf24' : 'none'}
            />
          ))}
        </div>

        <div className="complete-stats">
          <div className="c-stat">
            <span>TIME</span>
            <strong>{result.timeSeconds.toFixed(1)}s</strong>
          </div>
          <div className="c-stat">
            <span>EXPLORED</span>
            <strong>{result.explorationPercent}%</strong>
          </div>
          <div className="c-stat">
            <span>COINS FOUND</span>
            <strong className="gold">{result.coinsCollectedInRun}</strong>
          </div>
        </div>

        <div className="reward-box">
          {result.isReplay ? (
            <div className="replay-note">
              Replay Run — Sector coin rewards already claimed.
            </div>
          ) : (
            <>
              <div className="reward-row">
                <span>Maze Coins</span>
                <span>+{result.newCoinsEarned}</span>
              </div>
              <div className="reward-row">
                <span>Clear Bonus</span>
                <span>+{result.clearBonusEarned}</span>
              </div>
              {result.explorationBonusEarned > 0 && (
                <div className="reward-row">
                  <span>Explorer Bonus (85%+)</span>
                  <span>+{result.explorationBonusEarned}</span>
                </div>
              )}
              <div className="reward-total">
                <span>TOTAL AWARDED</span>
                <span className="gold">
                  <Coins size={16} /> +{result.totalCoinsAwarded}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="modal-stack">
          {result.level < 100 && (
            <button
              className="btn-neon btn-primary"
              onClick={() => {
                audio.playClick();
                onNextLevel();
              }}
            >
              <span>NEXT SECTOR ({result.level + 1})</span>
              <ArrowRight size={18} />
            </button>
          )}
          <button
            className="btn-neon"
            onClick={() => {
              audio.playClick();
              onRetry();
            }}
          >
            <RotateCcw size={18} />
            <span>RETRY</span>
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
