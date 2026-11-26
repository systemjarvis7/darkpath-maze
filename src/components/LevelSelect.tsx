import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Star } from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { audio } from '../systems/audio';
import type { SaveData } from '../types/game';

interface LevelSelectProps {
  saveData: SaveData;
  onSelectLevel: (level: number) => void;
  onBack: () => void;
}

export const LevelSelect: React.FC<LevelSelectProps> = ({
  saveData,
  onSelectLevel,
  onBack,
}) => {
  const initialChapter = Math.max(
    1,
    Math.min(10, Math.ceil(saveData.currentLevel / 10)),
  );
  const [selectedChapterId, setSelectedChapterId] = useState<number>(initialChapter);

  const chapter = CHAPTERS[selectedChapterId - 1];

  let chapterCompleted = 0;
  for (let lv = chapter.startLevel; lv <= chapter.endLevel; lv++) {
    if (saveData.levelStats[lv]?.completed) chapterCompleted++;
  }
  const chapterPercent = Math.round((chapterCompleted / 10) * 100);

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
          <h2 className="sub-title">SECTOR SELECT</h2>
          <p className="sub-desc">10 Chapters • 100 Procedural Mazes</p>
        </div>
      </div>

      <div className="chapter-tabs" role="tablist">
        {CHAPTERS.map((ch) => {
          const isUnlocked = saveData.highestUnlockedLevel >= ch.startLevel;
          return (
            <button
              key={ch.id}
              role="tab"
              aria-selected={selectedChapterId === ch.id}
              className={`chapter-tab ${selectedChapterId === ch.id ? 'active' : ''} ${
                !isUnlocked ? 'locked' : ''
              }`}
              style={{
                ['--ch-color' as string]: ch.accentColor,
              }}
              onClick={() => {
                audio.playClick();
                setSelectedChapterId(ch.id);
              }}
            >
              <span className="ch-num">CH {ch.id}</span>
              <span className="ch-name">{ch.name}</span>
            </button>
          );
        })}
      </div>

      <div
        className="chapter-banner"
        style={{ borderColor: `${chapter.accentColor}55` }}
      >
        <div>
          <div className="chapter-banner-title" style={{ color: chapter.accentColor }}>
            CHAPTER {chapter.id}: {chapter.name.toUpperCase()}
          </div>
          <div className="chapter-banner-sub">{chapter.mechanicsSummary}</div>
        </div>
        <div className="chapter-progress-box">
          <span>
            {chapterCompleted}/10 Cleared ({chapterPercent}%)
          </span>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${chapterPercent}%`, background: chapter.accentColor }}
            />
          </div>
        </div>
      </div>

      <div className="levels-grid">
        {Array.from({ length: 10 }, (_, idx) => {
          const lv = chapter.startLevel + idx;
          const unlocked = lv <= saveData.highestUnlockedLevel;
          const stats = saveData.levelStats[lv];
          const completed = Boolean(stats?.completed);
          const stars = stats?.bestStars ?? 0;

          return (
            <button
              key={lv}
              disabled={!unlocked}
              className={`level-tile ${unlocked ? 'unlocked' : 'locked'} ${
                completed ? 'completed' : ''
              } ${lv === saveData.currentLevel ? 'current' : ''}`}
              style={{ ['--ch-color' as string]: chapter.accentColor }}
              onClick={() => {
                audio.playClick();
                onSelectLevel(lv);
              }}
            >
              <div className="level-tile-top">
                <span className="level-num">{lv}</span>
                {!unlocked ? (
                  <Lock size={14} className="icon-muted" />
                ) : completed ? (
                  <CheckCircle2 size={14} style={{ color: chapter.accentColor }} />
                ) : null}
              </div>

              <div className="level-stars">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    size={12}
                    className={s <= stars ? 'star-filled' : 'star-empty'}
                    fill={s <= stars ? '#fbbf24' : 'none'}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
