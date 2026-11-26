import { App as CapApp } from '@capacitor/app';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import type { HudSnapshot } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { HowToPlay } from './components/HowToPlay';
import { IntroStory } from './components/IntroStory';
import { LevelCompleteModal } from './components/LevelCompleteModal';
import { LevelSelect } from './components/LevelSelect';
import { MainMenu } from './components/MainMenu';
import { MenuBackground } from './components/MenuBackground';
import { PauseModal } from './components/PauseModal';
import { SettingsScreen } from './components/SettingsScreen';
import { UpgradeStore } from './components/UpgradeStore';
import { VirtualJoystick } from './components/VirtualJoystick';
import { getChapterForLevel, getLevelConfig } from './data/chapters';
import { audio } from './systems/audio';
import { generateMaze } from './systems/mazeGenerator';
import {
  applyLevelCompletion,
  getLevelSeed,
  hasExistingSave,
  hasSeenIntro,
  loadSaveData,
  markIntroSeen,
  persistSaveData,
  purchaseUpgrade,
  resetProgressKeepSettings,
  saveActiveRun,
} from './systems/storage';
import type {
  ActiveRunState,
  LevelCompletionResult,
  SaveData,
  ScreenState,
  Settings,
  UpgradeId,
  Vec2,
} from './types/game';

export function App() {
  const [showIntro, setShowIntro] = useState<boolean>(
    () => !hasSeenIntro() && !hasExistingSave(),
  );
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [playingLevel, setPlayingLevel] = useState<number>(saveData.currentLevel);
  const [runKey, setRunKey] = useState<number>(1);
  const [resumeRunState, setResumeRunState] = useState<ActiveRunState | null>(null);
  const [paused, setPaused] = useState<boolean>(false);
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState<boolean>(false);
  const [completionResult, setCompletionResult] = useState<LevelCompletionResult | null>(null);
  const [isTouchViewport, setIsTouchViewport] = useState<boolean>(false);

  const joystickVectorRef = useRef<Vec2>({ x: 0, y: 0 });

  const [hud, setHud] = useState<HudSnapshot>({
    level: 1,
    chapterName: 'Awakening',
    coinsInRun: 0,
    totalLevelCoins: 0,
    explorationPercent: 0,
    elapsedSeconds: 0,
    flashlightRadius: 100,
    baseFlashlightRadius: 100,
    activePerks: [],
    hasShield: false,
    isDrained: false,
  });

  // Detect touch capability or mobile viewport for virtual joystick
  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 920;
      setIsTouchViewport(hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  // Sync audio settings & unlock WebAudio on first gesture
  useEffect(() => {
    audio.applySettings(saveData.settings);
  }, [saveData.settings]);

  useEffect(() => {
    if (showIntro) return;
    const unlockAudio = () => {
      audio.unlock();
      audio.startAmbientMusic();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, [showIntro]);

  useEffect(() => {
    audio.setPaused(showIntro || paused || screen !== 'playing');
  }, [showIntro, paused, screen]);

  const handleIntroComplete = useCallback(() => {
    markIntroSeen();
    setShowIntro(false);
    audio.unlock();
    audio.startAmbientMusic();
  }, []);

  // Handle Android hardware / gesture Back button cleanly without closing the app
  const backStateRef = useRef({
    showIntro,
    screen,
    paused,
    pauseSettingsOpen,
    hasCompletion: Boolean(completionResult),
  });
  backStateRef.current = {
    showIntro,
    screen,
    paused,
    pauseSettingsOpen,
    hasCompletion: Boolean(completionResult),
  };

  useEffect(() => {
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    CapApp.addListener('backButton', () => {
      const st = backStateRef.current;
      if (st.showIntro) {
        handleIntroComplete();
        return;
      }
      if (st.screen === 'playing') {
        if (st.hasCompletion) {
          setCompletionResult(null);
          setScreen('menu');
        } else if (st.pauseSettingsOpen) {
          setPauseSettingsOpen(false);
        } else if (st.paused) {
          setPaused(false);
        } else {
          setPaused(true);
        }
        return;
      }
      if (st.screen !== 'menu') {
        setScreen('menu');
        return;
      }
      CapApp.exitApp();
    })
      .then((handle) => {
        listenerHandle = handle;
      })
      .catch(() => {
        // Ignore on web browsers where Capacitor native bridge isn't present
      });

    return () => {
      listenerHandle?.remove().catch(() => {});
    };
  }, [handleIntroComplete]);

  const activeMaze = useMemo(() => {
    const seed = getLevelSeed(saveData, playingLevel);
    const config = getLevelConfig(playingLevel, seed);
    return generateMaze(config);
  }, [playingLevel, saveData.levelSeeds]);

  const startLevel = useCallback(
    (level: number, runToRestore: ActiveRunState | null = null) => {
      const ch = getChapterForLevel(level);
      setPlayingLevel(level);
      setResumeRunState(runToRestore);
      setCompletionResult(null);
      setPaused(false);
      setPauseSettingsOpen(false);
      setHud((prev) => ({
        ...prev,
        level,
        chapterName: ch.name,
      }));
      setSaveData((prev) => {
        const next: SaveData = {
          ...prev,
          hasStarted: true,
          currentLevel: level,
        };
        persistSaveData(next);
        return next;
      });
      setRunKey((k) => k + 1);
      setScreen('playing');
    },
    [],
  );

  const handleContinue = () => {
    if (saveData.activeRun) {
      startLevel(saveData.activeRun.level, saveData.activeRun);
    } else {
      startLevel(saveData.currentLevel, null);
    }
  };

  const handleNewGameConfirmed = () => {
    const fresh = resetProgressKeepSettings(saveData);
    setSaveData(fresh);
    startLevel(1, null);
  };

  const handleSaveRunState = useCallback((run: ActiveRunState) => {
    setSaveData((prev) => saveActiveRun(prev, run));
  }, []);

  const handleLevelComplete = useCallback(
    (stats: {
      timeSeconds: number;
      explorationPercent: number;
      coinsCollectedValue: number;
    }) => {
      setSaveData((prev) => {
        const { nextSave, result } = applyLevelCompletion(prev, {
          level: activeMaze.config.level,
          timeSeconds: stats.timeSeconds,
          parTimeSeconds: activeMaze.config.parTimeSeconds,
          explorationPercent: stats.explorationPercent,
          coinsCollectedValue: stats.coinsCollectedValue,
          clearRewardCoins: activeMaze.config.clearRewardCoins,
        });
        setCompletionResult(result);
        return nextSave;
      });
    },
    [activeMaze],
  );

  const handlePurchaseUpgrade = (id: UpgradeId, cost: number) => {
    setSaveData((prev) => purchaseUpgrade(prev, id, cost) ?? prev);
  };

  const handleSettingsChange = (nextSettings: Settings) => {
    setSaveData((prev) => {
      const next = { ...prev, settings: nextSettings };
      persistSaveData(next);
      return next;
    });
  };

  const handleToggleFullscreen = async () => {
    if (!document.documentElement.requestFullscreen) return;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const handleJoystickVector = useCallback((vec: Vec2) => {
    joystickVectorRef.current = vec;
  }, []);

  if (showIntro) {
    return (
      <div className={`app-root ${saveData.settings.reducedMotion ? 'reduced-motion' : ''}`}>
        <IntroStory settings={saveData.settings} onComplete={handleIntroComplete} />
      </div>
    );
  }

  return (
    <div className={`app-root ${saveData.settings.reducedMotion ? 'reduced-motion' : ''}`}>
      {screen !== 'playing' && (
        <MenuBackground reducedMotion={saveData.settings.reducedMotion} />
      )}

      {screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          onNavigate={setScreen}
          onContinue={handleContinue}
          onNewGameConfirmed={handleNewGameConfirmed}
          onWatchStory={() => setShowIntro(true)}
        />
      )}

      {screen === 'levelSelect' && (
        <LevelSelect
          saveData={saveData}
          onSelectLevel={(lv) => startLevel(lv, null)}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'upgrades' && (
        <UpgradeStore
          saveData={saveData}
          onPurchase={handlePurchaseUpgrade}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'howToPlay' && <HowToPlay onBack={() => setScreen('menu')} />}

      {screen === 'settings' && (
        <SettingsScreen
          settings={saveData.settings}
          onChange={handleSettingsChange}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'playing' && (
        <div className="gameplay-viewport">
          <GameCanvas
            key={`${playingLevel}-${runKey}`}
            maze={activeMaze}
            saveData={saveData}
            paused={paused || Boolean(completionResult)}
            initialRunState={resumeRunState}
            joystickVectorRef={joystickVectorRef}
            onHudUpdate={setHud}
            onSaveRunState={handleSaveRunState}
            onLevelComplete={handleLevelComplete}
            onTogglePause={() => {
              if (!completionResult) {
                setPaused((p) => !p);
                setPauseSettingsOpen(false);
              }
            }}
          />

          <GameHud
            hud={hud}
            onPause={() => {
              if (!completionResult) setPaused(true);
            }}
            onToggleFullscreen={handleToggleFullscreen}
          />

          {isTouchViewport && !paused && !completionResult && (
            <VirtualJoystick
              onVectorChange={handleJoystickVector}
              sensitivity={saveData.settings.controlSensitivity}
            />
          )}

          {paused && !pauseSettingsOpen && !completionResult && (
            <PauseModal
              level={playingLevel}
              onResume={() => setPaused(false)}
              onRestart={() => startLevel(playingLevel, null)}
              onSettings={() => setPauseSettingsOpen(true)}
              onMainMenu={() => {
                setPaused(false);
                setScreen('menu');
              }}
            />
          )}

          {paused && pauseSettingsOpen && !completionResult && (
            <SettingsScreen
              settings={saveData.settings}
              onChange={handleSettingsChange}
              onBack={() => setPauseSettingsOpen(false)}
              isModal
            />
          )}

          {completionResult && (
            <LevelCompleteModal
              result={completionResult}
              onNextLevel={() => startLevel(Math.min(100, completionResult.level + 1), null)}
              onRetry={() => startLevel(completionResult.level, null)}
              onMainMenu={() => {
                setCompletionResult(null);
                setScreen('menu');
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default App;
