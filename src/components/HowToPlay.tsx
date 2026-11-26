import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { ALL_PERK_TYPES, PERKS } from '../data/perks';
import { audio } from '../systems/audio';

interface HowToPlayProps {
  onBack: () => void;
}

export const HowToPlay: React.FC<HowToPlayProps> = ({ onBack }) => {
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
        <div>
          <h2 className="sub-title">HOW TO PLAY</h2>
          <p className="sub-desc">Survive the darkness & reach the exit portal</p>
        </div>
      </div>

      <div className="guide-sections">
        <section className="guide-card">
          <h3>CONTROLS</h3>
          <ul>
            <li>
              <strong>Desktop:</strong> Move with <code>WASD</code> or <code>Arrow Keys</code>. Press{' '}
              <code>Esc</code> to pause.
            </li>
            <li>
              <strong>Mobile / Touch:</strong> Use the on-screen virtual thumbstick in the bottom
              corner for smooth 360° movement.
            </li>
          </ul>
        </section>

        <section className="guide-card">
          <h3>LIGHT & MEMORY</h3>
          <ul>
            <li>Unexplored areas are pitch black. Your circular flashlight illuminates your path.</li>
            <li>Previously visited corridors retain a faint cyan memory glow so you can orient yourself.</li>
            <li>Upgrade your Flashlight Core in the Upgrade Bay to expand visibility up to 250 units.</li>
          </ul>
        </section>

        <section className="guide-card">
          <h3>COLLECTIBLE PERKS</h3>
          <div className="perk-guide-grid">
            {ALL_PERK_TYPES.map((type) => {
              const p = PERKS[type];
              return (
                <div key={type} className="perk-guide-item">
                  <span
                    className="perk-dot"
                    style={{ background: p.color, boxShadow: `0 0 10px ${p.color}` }}
                  />
                  <div>
                    <strong style={{ color: p.color }}>{p.name}</strong>
                    <p>{p.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="guide-card">
          <h3>HAZARDS & SECTORS</h3>
          <p>
            As you progress through the 10 chapters, new anomalies appear: patrolling Signal Orbs,
            Light-Draining Wells, Phase Walls, Magnetic Fields, Shadow Stalkers, Timed Lasers, and
            Quantum Teleporters. Watch for visual and audio warnings before lasers or walls activate.
          </p>
        </section>
      </div>
    </div>
  );
};
