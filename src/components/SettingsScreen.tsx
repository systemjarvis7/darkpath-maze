import React, { useState } from 'react';
import { ArrowLeft, Maximize, Minimize } from 'lucide-react';
import { audio } from '../systems/audio';
import type { QualityLevel, Settings } from '../types/game';

interface SettingsScreenProps {
  settings: Settings;
  onChange: (next: Settings) => void;
  onBack: () => void;
  isModal?: boolean;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onChange,
  onBack,
  isModal = false,
}) => {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    Boolean(typeof document !== 'undefined' && document.fullscreenElement),
  );

  const canFullscreen =
    typeof document !== 'undefined' && Boolean(document.documentElement.requestFullscreen);

  const toggleFullscreen = async () => {
    audio.playClick();
    if (!canFullscreen) return;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial on unsupported mobile browsers
    }
  };

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className={isModal ? 'modal-backdrop' : 'screen-container sub-screen'}>
      <div className={isModal ? 'modal-card modal-wide' : 'settings-wrap'}>
        <div className="sub-header">
          <button
            className="btn-icon"
            onClick={() => {
              audio.playClick();
              onBack();
            }}
            aria-label="Back"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="sub-title">SETTINGS</h2>
            <p className="sub-desc">Audio, visuals, and control calibration</p>
          </div>
        </div>

        <div className="settings-list">
          <div className="setting-row">
            <div>
              <div className="setting-label">Music Volume</div>
              <div className="setting-sub">Ambient synth soundtrack</div>
            </div>
            <div className="setting-control">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update('musicVolume', parseFloat(e.target.value))}
              />
              <span className="setting-val">{Math.round(settings.musicVolume * 100)}%</span>
            </div>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">SFX Volume</div>
              <div className="setting-sub">Pickups, portals, and alerts</div>
            </div>
            <div className="setting-control">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update('sfxVolume', parseFloat(e.target.value))}
              />
              <span className="setting-val">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Control Sensitivity</div>
              <div className="setting-sub">Virtual joystick responsiveness</div>
            </div>
            <div className="setting-control">
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={settings.controlSensitivity}
                onChange={(e) => update('controlSensitivity', parseFloat(e.target.value))}
              />
              <span className="setting-val">{settings.controlSensitivity.toFixed(1)}x</span>
            </div>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Render Quality</div>
              <div className="setting-sub">Adjust DPR & particle density</div>
            </div>
            <div className="quality-pills">
              {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
                <button
                  key={q}
                  className={`pill-btn ${settings.quality === q ? 'active' : ''}`}
                  onClick={() => {
                    audio.playClick();
                    update('quality', q);
                  }}
                >
                  {q.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Haptic Vibration</div>
              <div className="setting-sub">Tactile feedback on mobile devices</div>
            </div>
            <button
              className={`toggle-btn ${settings.vibration ? 'on' : ''}`}
              onClick={() => {
                audio.playClick();
                update('vibration', !settings.vibration);
              }}
            >
              {settings.vibration ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Reduced Motion</div>
              <div className="setting-sub">Disables screen shake & menu motion</div>
            </div>
            <button
              className={`toggle-btn ${settings.reducedMotion ? 'on' : ''}`}
              onClick={() => {
                audio.playClick();
                update('reducedMotion', !settings.reducedMotion);
              }}
            >
              {settings.reducedMotion ? 'ON' : 'OFF'}
            </button>
          </div>

          {canFullscreen && (
            <div className="setting-row">
              <div>
                <div className="setting-label">Fullscreen Mode</div>
                <div className="setting-sub">Expand viewport for immersion</div>
              </div>
              <button className="pill-btn active" onClick={toggleFullscreen}>
                {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
                <span>{isFullscreen ? 'EXIT' : 'ENTER'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
