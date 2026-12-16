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
import { DEFAULT_CUSTOM_CONTROLS, mergeCustomControls } from './game/controlsConfig';
import {
  EventState,
  loadEventState,
  recordMatchEventProgress,
} from './game/eventSystem';
import {
  CharacterColor,
  CTFState,
  DamageIndicator,
  DominationTeam,
  GameMode,
  GameSettings,
  HitMarkerState,
  KillFeedEntry,
  MinimapSnapshot,
  PlayerStats,
  SectorDominationState,
  TeamScoreState,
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
  mobileAutoAim: true,
  customControls: DEFAULT_CUSTOM_CONTROLS,
};

function createEmptyStats(): PlayerStats {
  return {
    kills: 0,
    deaths: 0,
    score: 0,
    damageDealt: 0,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const gameEngineRef = useRef<GameEngine | null>(null);

  // App / Game Screen State
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'paused' | 'gameover'>('menu');
  const [selectedMap, setSelectedMap] = useState<string>('coastal');
  const [selectedMode, setSelectedMode] = useState<GameMode>('sector_domination');
  const [playerColor, setPlayerColor] = useState<CharacterColor>('red');
  const [dominationTeam, setDominationTeam] = useState<DominationTeam>('invaders');

  // Settings
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem('chroma_strike_settings');
      if (!saved) return DEFAULT_SETTINGS;
      const parsed = JSON.parse(saved) as Partial<GameSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        customControls: mergeCustomControls(parsed.customControls),
      };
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
  const [reloadProgress, setReloadProgress] = useState<number>(0);
  const [activeWeapon, setActiveWeapon] = useState<WeaponType>('rifle');
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [hitMarker, setHitMarker] = useState<HitMarkerState>({
    active: false,
    isHeadshot: false,
    time: 0,
  });
  const [damageIndicators, setDamageIndicators] = useState<DamageIndicator[]>([]);
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [allowUnlockedPlay, setAllowUnlockedPlay] = useState<boolean>(false);
  const [isAds, setIsAds] = useState<boolean>(false);

  // Death & Respawn State
  const [isDead, setIsDead] = useState<boolean>(false);
  const [respawnCountdown, setRespawnCountdown] = useState<number>(0);
  const [killerInfo, setKillerInfo] = useState<{
    name: string;
    color: CharacterColor;
    weapon?: WeaponType;
  } | null>(null);

  const [stats, setStats] = useState<PlayerStats>(createEmptyStats);
  const [sectorState, setSectorState] = useState<SectorDominationState | null>(null);
  const [ctfState, setCtfState] = useState<CTFState | null>(null);
  const [teamScoreState, setTeamScoreState] = useState<TeamScoreState | null>(null);
  const [autoAimLocked, setAutoAimLocked] = useState<boolean>(false);
  const [minimapSnapshot, setMinimapSnapshot] = useState<MinimapSnapshot | null>(null);
  const [isCrouching, setIsCrouching] = useState<boolean>(false);
  const [eventState, setEventState] = useState<EventState>(() => loadEventState());

  const recordedKillsRef = useRef<number>(0);
  const recordedHeadshotsRef = useRef<number>(0);
  const recordedSectorRoundRef = useRef<number>(0);

  const [matchVictory, setMatchVictory] = useState<boolean>(false);

  // Mobile & Orientation Detection
  const [isMobile] = useState<boolean>(() => {
    return (
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0)
    );
  });

  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
  });
  const [bypassPortraitLock, setBypassPortraitLock] = useState<boolean>(false);

  // Auto-lock to landscape orientation on startup and on first touch (critical for APK & Web)
  const triggerLandscapeLock = useCallback(async () => {
    try {
      const orientation = window.screen?.orientation as ScreenOrientation | undefined;
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      } else if (
        typeof (window.screen as unknown as { lockOrientation?: (o: string) => boolean })
          .lockOrientation === 'function'
      ) {
        (
          window.screen as unknown as { lockOrientation: (o: string) => boolean }
        ).lockOrientation('landscape');
      }
    } catch {
      // Ignored if browser requires user gesture
    }
  }, []);

  useEffect(() => {
    triggerLandscapeLock();

    const handleFirstGesture = () => {
      triggerLandscapeLock();
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { passive: true });
    window.addEventListener('click', handleFirstGesture, { passive: true });

    const handleOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) {
        setBypassPortraitLock(false);
      } else {
        triggerLandscapeLock();
      }
    };
    window.addEventListener('resize', handleOrientation);
    window.addEventListener('orientationchange', handleOrientation);

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('click', handleFirstGesture);
      window.removeEventListener('resize', handleOrientation);
      window.removeEventListener('orientationchange', handleOrientation);
    };
  }, [triggerLandscapeLock]);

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
  const handleStartGame = (
    mapId: string,
    mode: GameMode,
    color: CharacterColor,
    team: DominationTeam = 'invaders'
  ) => {
    soundEngine.init();
    setSelectedMap(mapId);
    setSelectedMode(mode);
    setDominationTeam(team);
    setPlayerColor(
      mode === 'sector_domination'
        ? team === 'invaders'
          ? 'red'
          : 'blue'
        : color
    );
    setKillFeed([]);
    setDamageIndicators([]);
    setIsAds(false);
    setIsCrouching(false);
    setIsDead(false);
    setRespawnCountdown(0);
    setKillerInfo(null);
    setReloadProgress(0);
    setSectorState(null);
    setCtfState(null);
    setTeamScoreState(null);
    setAutoAimLocked(false);
    setMinimapSnapshot(null);
    setHitMarker({ active: false, isHeadshot: false, time: 0 });
    setStats(createEmptyStats());
    recordedKillsRef.current = 0;
    recordedHeadshotsRef.current = 0;
    recordedSectorRoundRef.current = 0;

    setGameState('playing');
  };

  // Setup WebGL Engine when entering 'playing' state
  useEffect(() => {
    if (gameState !== 'playing' && gameState !== 'paused') return;
    if (!canvasMountRef.current) return;

    if (!gameEngineRef.current) {
      const callbacks = {
        onStatsUpdate: (newStats: PlayerStats) => {
          setStats({ ...newStats });
          const dKills = Math.max(0, newStats.kills - recordedKillsRef.current);
          const dHs = Math.max(0, newStats.headshots - recordedHeadshotsRef.current);
          if (dKills > 0 || dHs > 0) {
            recordedKillsRef.current += dKills;
            recordedHeadshotsRef.current += dHs;
            setEventState(
              recordMatchEventProgress({
                matchesPlayed: 0,
                eliminations: dKills,
                headshots: dHs,
                won: false,
              })
            );
          }
        },
        onHealthUpdate: (h: number) => setHealth(h),
        onAmmoUpdate: (a: number, m: number, r: boolean, progress?: number) => {
          setAmmo(a);
          setMagSize(m);
          setIsReloading(r);
          setReloadProgress(progress ?? (r ? 0 : 1));
        },
        onWeaponChange: (w: WeaponType) => setActiveWeapon(w),
        onKillFeed: (entry: KillFeedEntry) => {
          setKillFeed((prev) => [...prev.slice(-6), entry]);
        },
        onHitMarker: (hit: HitMarkerState) => setHitMarker(hit),
        onMatchEnd: (victory: boolean, finalStats: PlayerStats) => {
          const dKills = Math.max(0, finalStats.kills - recordedKillsRef.current);
          const dHs = Math.max(0, finalStats.headshots - recordedHeadshotsRef.current);
          recordedKillsRef.current += dKills;
          recordedHeadshotsRef.current += dHs;
          setEventState(
            recordMatchEventProgress({
              matchesPlayed: 1,
              eliminations: dKills,
              headshots: dHs,
              won: victory,
            })
          );
          setMatchVictory(victory);
          setStats({ ...finalStats });
          setIsAds(false);
          setIsCrouching(false);
          setIsDead(false);
          setGameState('gameover');
          if (gameEngineRef.current) {
            gameEngineRef.current.exitPointerLock();
          }
        },
        onDamageIndicatorsUpdate: (indicators: DamageIndicator[]) => {
          setDamageIndicators(indicators);
        },
        onDeathStateUpdate: (
          dead: boolean,
          countdown: number,
          killerName: string,
          killerColor: CharacterColor,
          weapon?: WeaponType
        ) => {
          setIsDead(dead);
          setRespawnCountdown(countdown);
          if (dead) {
            setKillerInfo({ name: killerName, color: killerColor, weapon });
          } else {
            setKillerInfo(null);
          }
        },
        onSectorDominationUpdate: (nextSectorState: SectorDominationState) => {
          setSectorState(nextSectorState);
          if (
            nextSectorState.phase === 'round_end' &&
            recordedSectorRoundRef.current !== nextSectorState.roundNumber
          ) {
            recordedSectorRoundRef.current = nextSectorState.roundNumber;
            setEventState(
              recordMatchEventProgress({
                matchesPlayed: 1,
                eliminations: 0,
                headshots: 0,
                won: nextSectorState.roundWinner === nextSectorState.playerTeam,
              })
            );
          }
        },
        onCTFUpdate: (nextCtfState: CTFState) => {
          setCtfState(nextCtfState);
        },
        onTeamScoreUpdate: (nextTeamScore: TeamScoreState) => {
          setTeamScoreState(nextTeamScore);
        },
        onAutoAimLock: (locked: boolean) => {
          setAutoAimLocked(locked);
        },
        onMinimapUpdate: (snapshot: MinimapSnapshot) => {
          setMinimapSnapshot(snapshot);
        },
        onCrouchChange: (crouching: boolean) => {
          setIsCrouching(crouching);
        },
      };

      const engine = new GameEngine(
        canvasMountRef.current,
        callbacks,
        settings,
        selectedMap,
        selectedMode,
        playerColor,
        dominationTeam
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
  }, [gameState, selectedMap, selectedMode, playerColor, dominationTeam, settings]);

  // Cleanup engine on return to menu or unmount
  useEffect(() => {
    if (gameState === 'menu') {
      if (gameEngineRef.current) {
        gameEngineRef.current.destroy();
        gameEngineRef.current = null;
      }
    }
  }, [gameState]);

  useEffect(() => {
    return () => {
      if (gameEngineRef.current) {
        gameEngineRef.current.destroy();
        gameEngineRef.current = null;
      }
    };
  }, []);

  // Request pointer lock helper with fallback if browser/iframe blocks Pointer Lock
  const handleRequestPointerLock = useCallback(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.requestPointerLock();
    }
    window.setTimeout(() => {
      if (document.pointerLockElement === null) {
        setAllowUnlockedPlay(true);
      }
    }, 150);
  }, []);

  // [Bug #4] Pause Handlers memanggil setPaused pada GameEngine
  const handlePause = () => {
    if (gameState === 'playing') {
      setGameState('paused');
      setIsAds(false);
      setAllowUnlockedPlay(false);
      if (gameEngineRef.current) {
        gameEngineRef.current.setPaused(true);
        gameEngineRef.current.exitPointerLock();
      }
    }
  };

  const handleResume = () => {
    setGameState('playing');
    if (gameEngineRef.current) {
      gameEngineRef.current.setPaused(false);
      if (!isMobile) {
        handleRequestPointerLock();
      }
    }
  };

  // [Bug #2] Restart match menyinkronkan stats, ADS, hitmarker, dan state pause dengan engine
  const handleRestartMatch = () => {
    setKillFeed([]);
    setDamageIndicators([]);
    setIsAds(false);
    setIsDead(false);
    setRespawnCountdown(0);
    setKillerInfo(null);
    setReloadProgress(0);
    setAutoAimLocked(false);
    setHitMarker({ active: false, isHeadshot: false, time: 0 });
    setStats(createEmptyStats());
    recordedKillsRef.current = 0;
    recordedHeadshotsRef.current = 0;
    recordedSectorRoundRef.current = 0;
    if (gameEngineRef.current) {
      gameEngineRef.current.setPaused(false);
      gameEngineRef.current.startMatch();
    }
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
    setIsAds(false);
    setIsDead(false);
    setGameState('menu');
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0a0c14] select-none touch-none">
      {/* Full-Screen Landscape Enforcer Overlay when held vertically in portrait */}
      {isPortrait && !bypassPortraitLock && (
        <div className="fixed inset-0 z-[100] bg-[#070913]/98 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center select-none text-white">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/20 border-2 border-amber-300/40 flex items-center justify-center mb-4 shadow-lg shadow-amber-500/10">
            <span className="text-3xl animate-bounce">📱</span>
          </div>

          <div className="text-xs font-black uppercase tracking-wider text-[#facc15] mb-1">
            CHROMA STRIKE 3D
          </div>
          <h2 className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight mb-2">
            PUTAR HP KE LANDSCAPE
          </h2>
          <p className="text-xs sm:text-sm text-sky-200 max-w-xs mb-6 leading-relaxed">
            Game ini didesain khusus untuk layar penuh <b>Landscape</b> (miring) agar kontrol analog &amp; bidikan FPS nyaman maksimal.
          </p>

          <button
            onClick={() => {
              triggerLandscapeLock();
              if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
              }
            }}
            className="w-full max-w-xs py-3.5 px-6 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-2 border-[#fef9c3] text-slate-900 font-black text-sm tracking-wider uppercase shadow-[0_5px_0_#b45309] active:translate-y-1 transition-all cursor-pointer mb-3"
          >
            KUNCI &amp; PUTAR KE LANDSCAPE 🔄
          </button>

          <button
            onClick={() => setBypassPortraitLock(true)}
            className="text-[11px] font-bold text-slate-400 hover:text-white underline cursor-pointer"
          >
            Tetap Lanjutkan (Bypass)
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
          initialMode={selectedMode}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          eventState={eventState}
          onUpdateEventState={setEventState}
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
            reloadProgress={reloadProgress}
            activeWeapon={activeWeapon}
            playerColor={playerColor}
            killFeed={killFeed}
            hitMarker={hitMarker}
            damageIndicators={damageIndicators}
            stats={stats}
            onSelectWeapon={(w) => gameEngineRef.current?.switchWeapon(w)}
            onPause={handlePause}
            isPointerLocked={isPointerLocked}
            allowUnlockedPlay={allowUnlockedPlay}
            onRequestPointerLock={handleRequestPointerLock}
            isMobile={isMobile}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            isDead={isDead}
            respawnCountdown={respawnCountdown}
            killerInfo={killerInfo}
            gameMode={selectedMode}
            mapId={selectedMap}
            sectorState={sectorState}
            ctfState={ctfState}
            teamScoreState={teamScoreState}
            autoAimLocked={autoAimLocked}
            minimapSnapshot={minimapSnapshot}
            isCrouching={isCrouching}
            onNextRound={() => {
              gameEngineRef.current?.startNextSectorRound();
              if (!isMobile) {
                handleRequestPointerLock();
              }
            }}
            onMainMenu={handleQuitToMenu}
          />

          {/* Mobile Virtual Controls */}
          {isMobile && gameState === 'playing' && sectorState?.phase !== 'round_end' && (
            <MobileControls
              onMoveChange={(vec) => {
                if (gameEngineRef.current) gameEngineRef.current.mobileMove = vec;
              }}
              onLookChange={(delta) => {
                gameEngineRef.current?.addMobileLook(delta.x, delta.y);
              }}
              onFireChange={(firing) => {
                gameEngineRef.current?.setMobileFiring(firing);
              }}
              onJump={() => {
                gameEngineRef.current?.triggerJump();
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
              onToggleCrouch={() => {
                const next = !isCrouching;
                setIsCrouching(next);
                gameEngineRef.current?.setCrouching(next);
              }}
              activeWeapon={activeWeapon}
              isAds={isAds}
              isCrouching={isCrouching}
              isReloading={isReloading}
              isDead={isDead}
              customControls={settings.customControls}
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
