import React from 'react';
import { ArrowLeft, Coins, Zap } from 'lucide-react';
import {
  getUpgradeNextCost,
  getUpgradeValue,
  UPGRADE_ORDER,
  UPGRADES,
} from '../data/upgrades';
import { audio } from '../systems/audio';
import type { SaveData, UpgradeId } from '../types/game';

interface UpgradeStoreProps {
  saveData: SaveData;
  onPurchase: (id: UpgradeId, cost: number) => void;
  onBack: () => void;
}

export const UpgradeStore: React.FC<UpgradeStoreProps> = ({
  saveData,
  onPurchase,
  onBack,
}) => {
  return (
    <div className="screen-container sub-screen">
      <div className="sub-header">
        <button
          className="btn-icon"
          onClick={() => {
            audio.playClick();
            onBack();
          }}
          aria-label="Back to Menu"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="sub-header-grow">
          <h2 className="sub-title">UPGRADE BAY</h2>
          <p className="sub-desc">Permanent enhancements for all 100 sectors</p>
        </div>
        <div className="coin-badge">
          <Coins size={18} className="icon-gold" />
          <span>{saveData.totalCoins}</span>
        </div>
      </div>

      <div className="upgrades-grid">
        {UPGRADE_ORDER.map((id) => {
          const def = UPGRADES[id];
          const tier = saveData.upgrades[id];
          const currentVal = getUpgradeValue(id, saveData.upgrades);
          const nextCost = getUpgradeNextCost(id, saveData.upgrades);
          const isMaxed = nextCost === null;
          const nextVal = !isMaxed ? def.values[tier + 1] : currentVal;
          const canAfford = nextCost !== null && saveData.totalCoins >= nextCost;

          return (
            <div
              key={id}
              className="upgrade-card"
              style={{ ['--up-color' as string]: def.accentColor }}
            >
              <div className="upgrade-card-top">
                <div>
                  <h3 className="upgrade-name" style={{ color: def.accentColor }}>
                    {def.name}
                  </h3>
                  <p className="upgrade-desc">{def.description}</p>
                </div>
                <span className="upgrade-tier-badge">
                  LV {tier + 1}/{def.values.length}
                </span>
              </div>

              <div className="upgrade-tiers-bar">
                {def.values.map((_, idx) => (
                  <div
                    key={idx}
                    className={`tier-pip ${idx <= tier ? 'filled' : ''}`}
                    style={idx <= tier ? { background: def.accentColor } : undefined}
                  />
                ))}
              </div>

              <div className="upgrade-preview">
                <span>
                  Current: <strong>{currentVal}{def.unit}</strong>
                </span>
                {!isMaxed && (
                  <span className="upgrade-arrow">
                    Next: <strong style={{ color: def.accentColor }}>{nextVal}{def.unit}</strong>
                  </span>
                )}
              </div>

              <button
                className={`btn-neon ${canAfford ? 'btn-primary' : ''}`}
                disabled={isMaxed || !canAfford}
                onClick={() => {
                  if (nextCost !== null && canAfford) {
                    audio.playPerkPickup('ENERGY_BOOST');
                    onPurchase(id, nextCost);
                  }
                }}
              >
                {isMaxed ? (
                  <span>MAX LEVEL</span>
                ) : (
                  <>
                    <Zap size={16} />
                    <span>UPGRADE • {nextCost} COINS</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
