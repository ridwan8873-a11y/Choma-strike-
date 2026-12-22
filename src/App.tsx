/**
 * Chroma Strike 3D - Minimalist 3D FPS
 * Inspired by the visual philosophy of Flats FPS:
 * Solid color graphics, zero photographic textures, simple geometric architecture,
 * distinctive weapon colors, and smooth 60 FPS combat.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { GameOverModal } from './components/GameOverModal';
import { BRHUD } from './components/BRHUD';
import { BRInventoryModal } from './components/BRInventoryModal';
import { BRResultModal } from './components/BRResultModal';
import { HUD } from './components/HUD';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import { PauseMenu } from './components/PauseMenu';
import { GameEngine } from './game/GameEngine';
import { mergeCustomControls } from './game/controlsConfig';
import {
  buildDefaultGameSettings,
  clampSettingsForDevice,
} from './game/hardwareProfile';
import {
  EventState,
  loadEventState,
  recordMatchEventProgress,
} from './game/eventSystem';
import {
  startBRMatchSession,
  submitBRMatchResult,
} from './game/battleRoyaleRank';
import {
  BattleRoyaleState,
  BotDifficulty,
  BRMatchResult,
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

const DEFAULT_SETTINGS: GameSettings = buildDefaultGameSettings();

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
  const [selectedMode, setSelectedMode] = useState<GameMode>('ffa');
  const [playerColor, setPlayerColor] = useState<CharacterColor>('red');
  const [dominationTeam, setDominationTeam] = useState<DominationTeam>('invaders');

  // Settings
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem('chroma_strike_settings');
      if (!saved) return DEFAULT_SETTINGS;
      const parsed = JSON.parse(saved) as Partial<GameSettings>;
      return clampSettingsForDevice({
        ...DEFAULT_SETTINGS,
        ...parsed,
        customControls: mergeCustomControls(parsed.customControls),
      });
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [isMuted, setIsMuted] = useState<boolean>(() => Boolean(settings.isMuted));
  const [liveFps, setLiveFps] = useState<number>(60);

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
  const [brState, setBrState] = useState<BattleRoyaleState | null>(null);
  const [brResult, setBrResult] = useState<BRMatchResult | null>(null);
  const [brInventoryOpen, setBrInventoryOpen] = useState<boolean>(false);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('normal');
  const brSessionRef = useRef<{ matchId: string; sessionToken: string } | null>(null);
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

  // Sync audio channels on mount & whenever settings/mute changes
  useEffect(() => {
    soundEngine.setAudioSettings({
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
      weaponVolume: settings.weaponVolume,
      uiVolume: settings.uiVolume,
      isMuted,
    });
  }, [
    settings.masterVolume,
    settings.musicVolume,
    settings.sfxVolume,
    settings.weaponVolume,
    settings.uiVolume,
    isMuted,
  ]);

  // Save settings to localStorage
  const handleUpdateSettings = (newSettings: GameSettings) => {
    const safeSettings = clampSettingsForDevice(newSettings);
    setSettings(safeSettings);
    if (safeSettings.isMuted !== undefined) {
      setIsMuted(safeSettings.isMuted);
    }
    soundEngine.setAudioSettings({
      masterVolume: safeSettings.masterVolume,
      musicVolume: safeSettings.musicVolume,
      sfxVolume: safeSettings.sfxVolume,
      weaponVolume: safeSettings.weaponVolume,
      uiVolume: safeSettings.uiVolume,
      isMuted: safeSettings.isMuted ?? isMuted,
    });
    try {
      localStorage.setItem('chroma_strike_settings', JSON.stringify(safeSettings));
    } catch {
      // Ignored
    }
    if (gameEngineRef.current) {
      gameEngineRef.current.setSettings(safeSettings);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    const nextSettings = { ...settings, isMuted: nextMuted };
    setSettings(nextSettings);
    try {
      localStorage.setItem('chroma_strike_settings', JSON.stringify(nextSettings));
    } catch {
      // Ignored
    }
    soundEngine.setAudioSettings({
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
      weaponVolume: settings.weaponVolume,
      uiVolume: settings.uiVolume,
      isMuted: nextMuted,
    });
  };

  // Launch Match
  const handleStartGame = (
    mapId: string,
    mode: GameMode,
    color: CharacterColor,
    team: DominationTeam = 'invaders',
    difficulty: BotDifficulty = 'normal'
  ) => {
    soundEngine.init();
    const resolvedMap = mode === 'battle_royale' ? 'chroma_island' : mapId;
    setSelectedMap(resolvedMap);
    setSelectedMode(mode);
    setDominationTeam(team);
    setBotDifficulty(difficulty);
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
    setBrState(null);
    setBrResult(null);
    setBrInventoryOpen(false);
    brSessionRef.current = null;
    if (mode === 'battle_royale') {
      startBRMatchSession({
        botDifficulty: difficulty,
        realPlayerCount: 1,
        botCount: 9,
      }).then((sess) => {
        if (sess) brSessionRef.current = sess;
      });
    }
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
        onBattleRoyaleUpdate: (nextBrState: BattleRoyaleState) => {
          setBrState(nextBrState);
        },
        onBRInventoryToggle: () => {
          setBrInventoryOpen((prev) => !prev);
        },
        onBattleRoyaleEnd: (info: {
          victory: boolean;
          placement: number;
          totalPlayers: number;
          realPlayerCount: number;
          botCount: number;
          eliminations: number;
          damageDealt: number;
          survivalTime: number;
          killerName: string | null;
          botDifficulty: BotDifficulty;
        }) => {
          setBrInventoryOpen(false);
          const sess = brSessionRef.current;
          submitBRMatchResult({
            matchId: sess?.matchId || `offline_${Date.now()}`,
            sessionToken: sess?.sessionToken || '',
            placement: info.placement,
            eliminations: info.eliminations,
            damageDealt: info.damageDealt,
            survivalTime: info.survivalTime,
            killerName: info.killerName,
            botDifficulty: info.botDifficulty,
            realPlayerCount: info.realPlayerCount,
            botCount: info.botCount,
          }).then(({ result }) => {
            setBrResult(result);
          });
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
        onAdsChange: (ads: boolean) => {
          setIsAds(ads);
        },
        onFpsUpdate: (fps: number) => {
          setLiveFps(fps);
        },
      };

      const engine = new GameEngine(
        canvasMountRef.current,
        callbacks,
        settings,
        selectedMap,
        selectedMode,
        playerColor,
        dominationTeam,
        botDifficulty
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
  }, [gameState, selectedMap, selectedMode, playerColor, dominationTeam, botDifficulty, settings]);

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
    setBrResult(null);
    setBrInventoryOpen(false);
    setStats(createEmptyStats());
    recordedKillsRef.current = 0;
    recordedHeadshotsRef.current = 0;
    recordedSectorRoundRef.current = 0;
    if (selectedMode === 'battle_royale') {
      brSessionRef.current = null;
      startBRMatchSession({
        botDifficulty,
        realPlayerCount: 1,
        botCount: 9,
      }).then((sess) => {
        if (sess) brSessionRef.current = sess;
      });
    }
    if (gameEngineRef.current) {
      gameEngineRef.current.setPaused(false);
      gameEngineRef.current.startMatch();
    }
    setGameState('playing');
    if (!isMobile && selectedMode !== 'battle_royale' && gameEngineRef.current) {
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
    <main className="fixed inset-0 w-full h-[100dvh] overflow-hidden bg-[#0a0c14] select-none touch-none">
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
            isAds={isAds}
            hasLegendaryAwp={eventState.equippedLegendaryAwp}
            showHitMarker={settings.showHitMarker}
            showKillFeed={settings.showKillFeed}
            showFps={settings.showFps}
            fps={liveFps}
            language={settings.language}
            brDropPhase={selectedMode === 'battle_royale' ? brState?.dropPhase ?? 'plane' : 'grounded'}
            onNextRound={() => {
              gameEngineRef.current?.startNextSectorRound();
              if (!isMobile) {
                handleRequestPointerLock();
              }
            }}
            onMainMenu={handleQuitToMenu}
          />

          {/* Battle Royale HUD Overlay */}
          {selectedMode === 'battle_royale' && brState && (
            <BRHUD
              brState={brState}
              isMobile={isMobile}
              onPickup={() => gameEngineRef.current?.pickupNearbyLoot()}
              onThrowGrenade={() => gameEngineRef.current?.throwGrenade()}
              onUseMedkit={() => gameEngineRef.current?.useMedkit()}
              onApplyArmor={() => gameEngineRef.current?.applyArmorPlate()}
              onOpenInventory={() => {
                setBrInventoryOpen(true);
                gameEngineRef.current?.exitPointerLock();
              }}
              onJumpFromPlane={() => gameEngineRef.current?.jumpFromPlane()}
              onDeployParachute={() => gameEngineRef.current?.deployParachute()}
            />
          )}

          {/* Battle Royale Backpack Inventory Modal */}
          {selectedMode === 'battle_royale' && brInventoryOpen && brState && (
            <BRInventoryModal
              brState={brState}
              onClose={() => {
                setBrInventoryOpen(false);
                if (!isMobile) handleRequestPointerLock();
              }}
              onEquipWeapon={(slotIdx) => gameEngineRef.current?.equipBRWeaponSlot(slotIdx)}
              onDropWeapon={(slotIdx) => gameEngineRef.current?.dropBRWeaponSlot(slotIdx)}
              onUseMedkit={() => gameEngineRef.current?.useMedkit()}
              onUseArmor={() => gameEngineRef.current?.applyArmorPlate()}
              onThrowGrenade={() => {
                gameEngineRef.current?.throwGrenade();
                setBrInventoryOpen(false);
              }}
            />
          )}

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
                if (selectedMode === 'sniper_duel') return;
                if (selectedMode === 'battle_royale') {
                  const total = brState?.backpack.weapons.length ?? 0;
                  if (total > 1) {
                    const nextIdx = ((brState?.backpack.activeWeaponIndex ?? 0) + 1) % total;
                    gameEngineRef.current?.equipBRWeaponSlot(nextIdx);
                  }
                  return;
                }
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
              brDropPhase={selectedMode === 'battle_royale' ? brState?.dropPhase ?? 'plane' : 'grounded'}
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
      {gameState === 'gameover' && selectedMode === 'battle_royale' && brResult ? (
        <BRResultModal
          result={brResult}
          onPlayAgain={handleRestartMatch}
          onReturnLobby={handleQuitToMenu}
        />
      ) : gameState === 'gameover' ? (
        <GameOverModal
          victory={matchVictory}
          stats={stats}
          onPlayAgain={handleRestartMatch}
          onMainMenu={handleQuitToMenu}
        />
      ) : null}
    </main>
  );
}
