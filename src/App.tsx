/**
 * Chroma Strike 3D - Minimalist 3D FPS
 * Inspired by the visual philosophy of Flats FPS:
 * Solid color graphics, zero photographic textures, simple geometric architecture,
 * distinctive weapon colors, and smooth 60 FPS combat.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { GameOverModal } from './components/GameOverModal';
import { HUD } from './components/HUD';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import { PauseMenu } from './components/PauseMenu';
import { GameEngine } from './game/GameEngine';
import {
  CharacterColor,
  DamageIndicator,
  GameMode,
  GameSettings,
  HitMarkerState,
  KillFeedEntry,
  PlayerStats,
  WeaponType,
} from './types/game';

const DEFAULT_SETTINGS: GameSettings = {
  mouseSensitivity: 1.6,
  touchSensitivity: 1.8,
  fov: 78,
  masterVolume: 0.7,
  invertY: false,
  showFps: true,
  crosshairStyle: 'cross',
  showDamageNumbers: true,
  cameraTiltAmount: 1.0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const gameEngineRef = useRef<GameEngine | null>(null);

  // App / Game Screen State
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'paused' | 'gameover'>('menu');
  const [selectedMap, setSelectedMap] = useState<string>('prism');
  const [selectedMode, setSelectedMode] = useState<GameMode>('ffa');
  const [playerColor, setPlayerColor] = useState<CharacterColor>('cyan');

  // Settings
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem('chroma_strike_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [isMuted, setIsMuted] = useState<boolean>(false);

  // In-Game Live HUD States
  const [health, setHealth] = useState<number>(100);
  const [maxHealth] = useState<number>(100);
  const [ammo, setAmmo] = useState<number>(30);
  const [magSize, setMagSize] = useState<number>(30);
  const [isReloading, setIsReloading] = useState<boolean>(false);
  const [activeWeapon, setActiveWeapon] = useState<WeaponType>('rifle');
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [hitMarker, setHitMarker] = useState<HitMarkerState>({
    active: false,
    isHeadshot: false,
    time: 0,
  });
  const [damageIndicators, setDamageIndicators] = useState<DamageIndicator[]>([]);
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [isAds, setIsAds] = useState<boolean>(false);

  const [stats, setStats] = useState<PlayerStats>({
    kills: 0,
    deaths: 0,
    score: 0,
    damageDealt: 0,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
  });

  const [matchVictory, setMatchVictory] = useState<boolean>(false);

  // Mobile & Orientation Detection
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    return (
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0)
    );
  });

  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
  });
  const [dismissRotateHint, setDismissRotateHint] = useState<boolean>(false);

  useEffect(() => {
    const handleOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', handleOrientation);
    window.addEventListener('orientationchange', handleOrientation);
    return () => {
      window.removeEventListener('resize', handleOrientation);
      window.removeEventListener('orientationchange', handleOrientation);
    };
  }, []);

  // Save settings to localStorage
  const handleUpdateSettings = (newSettings: GameSettings) => {
    setSettings(newSettings);
    try {
      localStorage.setItem('chroma_strike_settings', JSON.stringify(newSettings));
    } catch {
      // Ignored
    }
    if (gameEngineRef.current) {
      gameEngineRef.current.setSettings(newSettings);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    soundEngine.setVolume(nextMuted ? 0 : settings.masterVolume);
  };

  // Launch Match
  const handleStartGame = (mapId: string, mode: GameMode, color: CharacterColor) => {
    soundEngine.init();
    setSelectedMap(mapId);
    setSelectedMode(mode);
    setPlayerColor(color);
    setKillFeed([]);
    setDamageIndicators([]);
    setStats({
      kills: 0,
      deaths: 0,
      score: 0,
      damageDealt: 0,
      shotsFired: 0,
      shotsHit: 0,
      headshots: 0,
    });

    setGameState('playing');
  };

  // Setup WebGL Engine when entering 'playing' state
  useEffect(() => {
    if (gameState !== 'playing' && gameState !== 'paused') return;
    if (!canvasMountRef.current) return;

    if (!gameEngineRef.current) {
      const callbacks = {
        onStatsUpdate: (newStats: PlayerStats) => setStats({ ...newStats }),
        onHealthUpdate: (h: number) => setHealth(h),
        onAmmoUpdate: (a: number, m: number, r: boolean) => {
          setAmmo(a);
          setMagSize(m);
          setIsReloading(r);
        },
        onWeaponChange: (w: WeaponType) => setActiveWeapon(w),
        onKillFeed: (entry: KillFeedEntry) => {
          setKillFeed((prev) => [...prev.slice(-6), entry]);
        },
        onHitMarker: (hit: HitMarkerState) => setHitMarker(hit),
        onMatchEnd: (victory: boolean, finalStats: PlayerStats) => {
          setMatchVictory(victory);
          setStats({ ...finalStats });
          setGameState('gameover');
          if (gameEngineRef.current) {
            gameEngineRef.current.exitPointerLock();
          }
        },
        onDamageIndicatorsUpdate: (indicators: DamageIndicator[]) => {
          setDamageIndicators(indicators);
        },
      };

      const engine = new GameEngine(
        canvasMountRef.current,
        callbacks,
        settings,
        selectedMap,
        selectedMode,
        playerColor
      );

      gameEngineRef.current = engine;
    }

    const checkPointerLock = () => {
      setIsPointerLocked(document.pointerLockElement !== null);
    };

    document.addEventListener('pointerlockchange', checkPointerLock);
    return () => {
      document.removeEventListener('pointerlockchange', checkPointerLock);
    };
  }, [gameState, selectedMap, selectedMode, playerColor, settings]);

  // Cleanup engine on return to menu or unmount
  useEffect(() => {
    if (gameState === 'menu') {
      if (gameEngineRef.current) {
        gameEngineRef.current.destroy();
        gameEngineRef.current = null;
      }
    }
  }, [gameState]);

  // Request pointer lock helper
  const handleRequestPointerLock = useCallback(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.requestPointerLock();
    }
  }, []);

  // Pause Handlers
  const handlePause = () => {
    if (gameState === 'playing') {
      setGameState('paused');
      if (gameEngineRef.current) {
        gameEngineRef.current.exitPointerLock();
      }
    }
  };

  const handleResume = () => {
    setGameState('playing');
    if (!isMobile && gameEngineRef.current) {
      gameEngineRef.current.requestPointerLock();
    }
  };

  const handleRestartMatch = () => {
    if (gameEngineRef.current) {
      gameEngineRef.current.startMatch();
    }
    setKillFeed([]);
    setDamageIndicators([]);
    setGameState('playing');
    if (!isMobile && gameEngineRef.current) {
      gameEngineRef.current.requestPointerLock();
    }
  };

  const handleQuitToMenu = () => {
    if (gameEngineRef.current) {
      gameEngineRef.current.destroy();
      gameEngineRef.current = null;
    }
    setGameState('menu');
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0a0c14] select-none touch-none">
      {/* Mobile Landscape Orientation Banner */}
      {isPortrait && !dismissRotateHint && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-md bg-gradient-to-r from-cyan-600/95 to-blue-600/95 border border-cyan-300/40 rounded-xl px-4 py-2.5 shadow-2xl flex items-center justify-between text-white animate-bounce-subtle backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <span className="text-xl">🔄</span>
            <div className="flex flex-col text-left">
              <span className="text-xs font-mono font-black tracking-tight uppercase">
                MIRINGKAN HP KE LANDSCAPE
              </span>
              <span className="text-[10px] text-cyan-100 font-mono">
                Agar layar lebar & mantap seperti game FPS PC/konsol beneran!
              </span>
            </div>
          </div>
          <button
            onClick={() => setDismissRotateHint(true)}
            className="text-xs font-mono font-bold bg-black/40 hover:bg-black/60 px-2.5 py-1 rounded-lg text-white ml-2 transition-colors cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {/* 1. Dedicated WebGL Canvas Container (outside React HUD overlays) */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 w-full h-full ${
          gameState === 'menu' ? 'hidden' : 'block'
        }`}
      />

      {/* 2. Main Menu */}
      {gameState === 'menu' && (
        <MainMenu
          onStartGame={handleStartGame}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          initialColor={playerColor}
          initialMap={selectedMap}
        />
      )}

      {/* 3. In-Game HUD Overlay */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <>
          <HUD
            health={health}
            maxHealth={maxHealth}
            ammo={ammo}
            magSize={magSize}
            isReloading={isReloading}
            activeWeapon={activeWeapon}
            playerColor={playerColor}
            killFeed={killFeed}
            hitMarker={hitMarker}
            damageIndicators={damageIndicators}
            stats={stats}
            onSelectWeapon={(w) => gameEngineRef.current?.switchWeapon(w)}
            onPause={handlePause}
            isPointerLocked={isPointerLocked}
            onRequestPointerLock={handleRequestPointerLock}
            isMobile={isMobile}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
          />

          {/* Mobile Virtual Controls */}
          {isMobile && gameState === 'playing' && (
            <MobileControls
              onMoveChange={(vec) => {
                if (gameEngineRef.current) gameEngineRef.current.mobileMove = vec;
              }}
              onLookChange={(delta) => {
                if (gameEngineRef.current) gameEngineRef.current.mobileLook = delta;
              }}
              onFireChange={(firing) => {
                if (gameEngineRef.current) gameEngineRef.current.isMobileFiring = firing;
              }}
              onJump={() => {
                if (gameEngineRef.current) {
                  // Simulate space
                  (gameEngineRef.current as unknown as { keys: Record<string, boolean> }).keys['Space'] = true;
                  setTimeout(() => {
                    if (gameEngineRef.current) {
                      (gameEngineRef.current as unknown as { keys: Record<string, boolean> }).keys['Space'] = false;
                    }
                  }, 80);
                }
              }}
              onReload={() => gameEngineRef.current?.reload()}
              onToggleAds={(ads) => {
                setIsAds(ads);
                gameEngineRef.current?.toggleAimDownSights(ads);
              }}
              onCycleWeapon={() => {
                const weps: WeaponType[] = ['rifle', 'pistol', 'shotgun', 'sniper', 'rocket'];
                const idx = weps.indexOf(activeWeapon);
                const next = weps[(idx + 1) % weps.length];
                gameEngineRef.current?.switchWeapon(next);
              }}
              activeWeapon={activeWeapon}
              isAds={isAds}
            />
          )}
        </>
      )}

      {/* 4. Pause Menu */}
      {gameState === 'paused' && (
        <PauseMenu
          onResume={handleResume}
          onRestart={handleRestartMatch}
          onQuit={handleQuitToMenu}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {/* 5. Game Over / Match End Modal */}
      {gameState === 'gameover' && (
        <GameOverModal
          victory={matchVictory}
          stats={stats}
          onPlayAgain={handleRestartMatch}
          onMainMenu={handleQuitToMenu}
        />
      )}
    </main>
  );
}
