/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { BayPhoneModal } from './components/BayPhoneModal';
import { CampusModal } from './components/CampusModal';
import { CharacterModal } from './components/CharacterModal';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { NpcChatModal } from './components/NpcChatModal';
import { GameOverModal, PauseModal } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { applyAchievementUnlocks } from './game/achievements';
import { gameAudio } from './game/audio';
import { DEFAULT_PHOTO_MODE } from './game/combatFeedback';
import {
  advanceToNextDayMissions,
  buyConsumable,
  buyOrSelectVehicle,
  buyProperty,
  buyWeaponOrAmmo,
  calculateNetWorth,
  claimDailyMissionReward,
  collectRent,
  completeWorkShift,
  createInitialEconomyState,
  equipWeapon,
  fenceStolenSecret,
  leakStolenSecret,
  markNewsRead,
  restAtSafeHouse,
  stealCorporateSecret,
  switchEmployer,
  trackDailyMission,
  tradeStock,
  useConsumable,
} from './game/economy';
import {
  appendNpcMessage,
  buildNpcSystemInstruction,
  clearNpcHistory,
  selectNpcChatModel,
  trimChatHistoryForApi,
} from './game/npcAi';
import {
  applyNpcDialogueChoice,
  evaluateFreeformDialogueImpact,
  getNpcReputationRecord,
} from './game/npcReputation';
import { SanFranciscoEngine } from './game/SanFranciscoEngine';
import { getDistrictName, PLAYER_SPAWN } from './game/sfMap';
import { executeFastTravel } from './game/fastTravel';
import {
  applyOutfitUnlocks,
  buyOrEquipOutfit,
  setPlayerHairColor,
  setPlayerHeadgear,
  setPlayerSkinTone,
} from './game/wardrobe';
import {
  buyDroneBatteryPack,
  buyDroneOpticsUpgrade,
  DEFAULT_DRONE_MODE_HUD,
  rechargeDroneBattery,
} from './game/reconDrone';
import {
  detectDefaultTouchUiEnabled,
  readStoredTouchPreference,
  TouchUiPreference,
  writeStoredTouchPreference,
} from './game/touchControls';
import { TouchActionType } from './components/TouchControlsOverlay';
import {
  ActiveOverlay,
  CompanyId,
  ConsumableId,
  EconomyState,
  GamePhase,
  HairColorId,
  HeadgearId,
  HudSnapshot,
  NpcChatMessage,
  NpcChatTarget,
  NpcDialogueChoice,
  NpcSpeedMode,
  OutfitId,
  PhoneAppTab,
  PhotoModeSettings,
  SkinToneId,
  VehicleModelId,
  WeaponId,
} from './game/types';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SanFranciscoEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>(() => (shouldAutostart() ? 'playing' : 'title'));
  const [overlay, setOverlay] = useState<ActiveOverlay>('none');
  const [titleCustomizeOpen, setTitleCustomizeOpen] = useState(false);
  const [phoneTab, setPhoneTab] = useState<PhoneAppTab>('missions');
  const [activeCampus, setActiveCampus] = useState<CompanyId>('aether');
  const [muted, setMuted] = useState(false);
  const [touchPreference, setTouchPreference] = useState<TouchUiPreference>(() => readStoredTouchPreference());
  const [touchUiEnabled, setTouchUiEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return detectDefaultTouchUiEnabled({
      hasCoarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      viewportWidth: window.innerWidth,
      preference: readStoredTouchPreference(),
    });
  });
  const [npcChatTarget, setNpcChatTarget] = useState<NpcChatTarget | null>(null);
  const [npcThreads, setNpcThreads] = useState<Record<string, NpcChatMessage[]>>({});
  const [npcSpeedMode, setNpcSpeedMode] = useState<NpcSpeedMode>('standard');
  const [npcSending, setNpcSending] = useState(false);
  const [npcError, setNpcError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const [economy, setEconomy] = useState<EconomyState>(() => createInitialEconomyState());
  const economyRef = useRef<EconomyState>(economy);
  economyRef.current = economy;

  const [gameOverSnapshot, setGameOverSnapshot] = useState({
    netWorth: 0,
    secretsStolen: 0,
    shiftsCompleted: 0,
    guardsNeutralized: 0,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    playerX: PLAYER_SPAWN.x,
    playerZ: PLAYER_SPAWN.z,
    playerYaw: PLAYER_SPAWN.yaw,
    district: getDistrictName(PLAYER_SPAWN.x, PLAYER_SPAWN.z),
    weather: 'clear',
    inVehicle: false,
    vehicleName: '',
    speedMph: 0,
    isSprinting: false,
    isDrifting: false,
    speedLinesIntensity: 0,
    activePoliceCount: 0,
    prompt: null,
    activeDialogue: null,
    hitMarker: null,
    damageNumbers: [],
    photoMode: { ...DEFAULT_PHOTO_MODE },
    droneMode: { ...DEFAULT_DRONE_MODE_HUD },
    droneGuardMarkers: [],
    droneLaserMarkers: [],
    minimapActors: [],
    nearbyNpcs: [],
  });

  const hudRef = useRef(hud);
  hudRef.current = hud;
  const npcThreadsRef = useRef(npcThreads);
  npcThreadsRef.current = npcThreads;

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase;
    engineRef.current?.setPhase(phase);
  }, [phase]);

  useEffect(() => {
    engineRef.current?.setOverlayOpen(overlay !== 'none');
  }, [overlay]);

  useEffect(() => {
    engineRef.current?.syncPlayerAppearance(economy.appearance);
  }, [economy.appearance]);

  const prevUnlockedCountRef = useRef(economy.unlockedAchievements.length);
  const prevOwnedOutfitsCountRef = useRef(economy.ownedOutfits.length);
  useEffect(() => {
    const count = economy.unlockedAchievements.length;
    const outfitCount = economy.ownedOutfits.length;
    if (count > prevUnlockedCountRef.current || outfitCount > prevOwnedOutfitsCountRef.current) {
      gameAudio.playCash();
    }
    prevUnlockedCountRef.current = count;
    prevOwnedOutfitsCountRef.current = outfitCount;
  }, [economy.unlockedAchievements.length, economy.ownedOutfits.length]);

  const updateEconomy = useCallback((updater: (prev: EconomyState) => EconomyState) => {
    const rawNext = updater(economyRef.current);
    const { state: withAchievements } = applyAchievementUnlocks(rawNext);
    const { state: withOutfits } = applyOutfitUnlocks(withAchievements);
    economyRef.current = withOutfits;
    setEconomy(withOutfits);
  }, []);

  useEffect(() => {
    const syncTouchUi = () => {
      setTouchUiEnabled(
        detectDefaultTouchUiEnabled({
          hasCoarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
          maxTouchPoints: navigator.maxTouchPoints ?? 0,
          viewportWidth: window.innerWidth,
          preference: touchPreference,
        }),
      );
    };
    syncTouchUi();
    window.addEventListener('resize', syncTouchUi);
    return () => window.removeEventListener('resize', syncTouchUi);
  }, [touchPreference]);

  const handleToggleTouchUi = useCallback(() => {
    setTouchUiEnabled((prev) => {
      const next = !prev;
      const nextPref: TouchUiPreference = next ? 'on' : 'off';
      setTouchPreference(nextPref);
      writeStoredTouchPreference(nextPref);
      if (!next) {
        engineRef.current?.clearTouchInput();
      }
      gameAudio.playUiClick();
      return next;
    });
  }, []);

  const handleTouchMove = useCallback((x: number, y: number, autoSprint: boolean) => {
    engineRef.current?.setTouchMove(x, y, autoSprint);
  }, []);

  const handleTouchAction = useCallback((action: TouchActionType, active: boolean) => {
    engineRef.current?.setTouchAction(action, active);
  }, []);

  const handleTouchJumpStart = useCallback(() => {
    engineRef.current?.triggerTouchJump();
  }, []);

  const handleTouchJumpEnd = useCallback(() => {
    engineRef.current?.releaseTouchJump();
  }, []);

  const handleTouchInteract = useCallback(() => {
    engineRef.current?.triggerTouchInteract();
  }, []);

  const handleCycleWeapon = useCallback(() => {
    const owned = economyRef.current.inventory.ownedWeapons;
    if (owned.length <= 1) return;
    const currIdx = owned.indexOf(economyRef.current.inventory.equippedWeapon);
    const nextWeapon = owned[(currIdx + 1) % owned.length];
    updateEconomy((prev) => equipWeapon(prev, nextWeapon));
    engineRef.current?.syncEquippedWeaponMesh(nextWeapon);
    gameAudio.playUiClick();
  }, [updateEconomy]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gameAudio.setMuted(next);
      return next;
    });
  }, []);

  // Keyboard shortcut [M] for mute
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && phaseRef.current === 'playing' && overlayRef.current === 'none') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleToggleMute]);

  // Mount isolated Three.js engine once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new SanFranciscoEngine(container, {
      getEconomy: () => economyRef.current,
      updateEconomy,
      onHudUpdate: (snap) => setHud(snap),
      onOpenCampus: (companyId) => {
        setActiveCampus(companyId);
        setOverlay('campus');
      },
      onRestAtProperty: () => {
        updateEconomy((prev) => restAtSafeHouse(prev).state);
      },
      onToggleInventory: () => {
        setOverlay((curr) => (curr === 'inventory' ? 'none' : 'inventory'));
        gameAudio.playUiClick();
      },
      onToggleCharacter: () => {
        setOverlay((curr) => (curr === 'character' ? 'none' : 'character'));
        gameAudio.playUiClick();
      },
      onTogglePhone: () => {
        setOverlay((curr) => (curr === 'phone' ? 'none' : 'phone'));
        gameAudio.playUiClick();
      },
      onOpenNpcChat: (target) => {
        setNpcChatTarget(target);
        setNpcError(null);
        setLastFailedPrompt(null);
        setOverlay('npc_chat');
      },
      onTogglePause: () => {
        if (overlayRef.current !== 'none') {
          setOverlay('none');
          return;
        }
        setPhase((curr) => (curr === 'playing' ? 'paused' : curr === 'paused' ? 'playing' : curr));
      },
      onPlayerDefeated: () => {
        const snap = economyRef.current;
        setGameOverSnapshot({
          netWorth: calculateNetWorth(snap),
          secretsStolen: snap.secretsStolenTotal,
          shiftsCompleted: snap.career.shiftsCompleted,
          guardsNeutralized: snap.guardsNeutralized,
        });
        setOverlay('none');
        setPhase('gameover');
      },
    }, phaseRef.current);

    engineRef.current = engine;
    engine.setPhase(phaseRef.current);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [updateEconomy]);

  // ---- Action Handlers ----

  const handleStartPlay = useCallback(() => {
    document.body.dataset.state = 'playing';
    setTitleCustomizeOpen(false);
    setOverlay('none');
    setPhase('playing');
    engineRef.current?.setPhase('playing');
    engineRef.current?.syncPlayerAppearance(economyRef.current.appearance);
    gameAudio.playUiClick();
  }, []);

  const handleRestart = useCallback(() => {
    const fresh = createInitialEconomyState();
    prevUnlockedCountRef.current = 0;
    prevOwnedOutfitsCountRef.current = fresh.ownedOutfits.length;
    economyRef.current = fresh;
    setEconomy(fresh);
    setNpcThreads({});
    setNpcChatTarget(null);
    setNpcError(null);
    setLastFailedPrompt(null);
    setTitleCustomizeOpen(false);
    setOverlay('none');
    engineRef.current?.resetRun();
    engineRef.current?.syncEquippedWeaponMesh(fresh.inventory.equippedWeapon);
    engineRef.current?.syncPlayerAppearance(fresh.appearance);
    document.body.dataset.state = 'playing';
    setPhase('playing');
    engineRef.current?.setPhase('playing');
    gameAudio.playUiClick();
  }, []);

  const handleOpenNpcChatModal = useCallback(() => {
    const targets = engineRef.current?.getLocalNpcTargets(5) ?? hudRef.current.nearbyNpcs;
    const chosen: NpcChatTarget = targets[0] ?? {
      id: 'ped_0',
      speaker: 'FiDi Analyst',
      role: 'civilian',
      district: hudRef.current.district,
      distance: 12,
    };
    setNpcChatTarget(chosen);
    setNpcError(null);
    setLastFailedPrompt(null);
    setOverlay('npc_chat');
    gameAudio.playUiClick();
  }, []);

  const dispatchNpcChatTurn = useCallback(
    async (
      target: NpcChatTarget,
      promptText: string,
      options: {
        isRetry: boolean;
        reputationDelta: number;
        cashCost: number;
        grantsSecret: boolean;
        choiceTone?: NpcDialogueChoice['tone'];
      },
    ) => {
      if (npcSending) return;
      const currentThread = npcThreadsRef.current[target.id] ?? [];
      const historyForApi = trimChatHistoryForApi(currentThread);

      let latestEconomy = economyRef.current;
      let appliedDelta = 0;
      let divulgedSecretTitle: string | undefined;

      if (!options.isRetry) {
        const preview = applyNpcDialogueChoice(economyRef.current, target, {
          reputationDelta: options.reputationDelta,
          cashCost: options.cashCost,
          grantsSecret: options.grantsSecret,
        });
        if (!preview.ok) {
          setNpcError(preview.error ?? 'Unable to complete that dialogue option.');
          return;
        }
        latestEconomy = preview.state;
        appliedDelta = preview.appliedDelta;
        divulgedSecretTitle = preview.divulgedSecret?.title;
        updateEconomy((prev) =>
          applyNpcDialogueChoice(prev, target, {
            reputationDelta: options.reputationDelta,
            cashCost: options.cashCost,
            grantsSecret: options.grantsSecret,
          }).state,
        );
        if (preview.divulgedSecret || options.cashCost > 0) {
          gameAudio.playCash();
        } else {
          gameAudio.playUiClick();
        }

        const userMsg: NpcChatMessage = {
          id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'user',
          text: promptText,
          choiceTone: options.choiceTone,
          reputationDelta: appliedDelta,
          divulgedSecretTitle,
          createdAt: Date.now(),
        };
        setNpcThreads((prev) => appendNpcMessage(prev, target.id, userMsg));
      }

      setNpcSending(true);
      setNpcError(null);
      setLastFailedPrompt(null);

      try {
        const systemInstruction = buildNpcSystemInstruction(target, {
          weather: hudRef.current.weather,
          economy: latestEconomy,
          justDivulgedSecretTitle: divulgedSecretTitle,
        });
        const response = await fetch('/api/npc-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            npcId: target.id,
            npcName: target.speaker,
            systemInstruction,
            message: promptText,
            speedMode: npcSpeedMode,
            history: historyForApi,
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          reply?: string;
          model?: string;
          error?: string;
        };

        if (!response.ok || !payload.reply) {
          throw new Error(
            payload.error || `Request failed with status ${response.status}`,
          );
        }

        const modelMsg: NpcChatMessage = {
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'model',
          text: payload.reply,
          model: payload.model ?? selectNpcChatModel(npcSpeedMode).model,
          createdAt: Date.now(),
        };
        setNpcThreads((prev) => appendNpcMessage(prev, target.id, modelMsg));
        gameAudio.playDialogueChirp(target.role === 'guard' ? 'warning' : 'ambient');
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to reach local NPC comms right now.';
        setNpcError(msg);
        setLastFailedPrompt(promptText);
      } finally {
        setNpcSending(false);
      }
    },
    [npcSending, npcSpeedMode, updateEconomy],
  );

  const handleSendNpcMessage = useCallback(
    async (text: string, isRetry = false) => {
      if (!npcChatTarget || npcSending) return;
      const trimmed = text.trim();
      if (!trimmed) return;

      const record = getNpcReputationRecord(
        economyRef.current,
        npcChatTarget.id,
        npcChatTarget.speaker,
        npcChatTarget.role,
      );
      const impact = evaluateFreeformDialogueImpact(trimmed, record);
      await dispatchNpcChatTurn(npcChatTarget, trimmed, {
        isRetry,
        reputationDelta: impact.reputationDelta,
        cashCost: 0,
        grantsSecret: impact.grantsSecret,
        choiceTone: impact.tone,
      });
    },
    [dispatchNpcChatTurn, npcChatTarget, npcSending],
  );

  const handleSelectDialogueChoice = useCallback(
    async (choice: NpcDialogueChoice) => {
      if (!npcChatTarget || npcSending || choice.locked) return;
      await dispatchNpcChatTurn(npcChatTarget, choice.promptText, {
        isRetry: false,
        reputationDelta: choice.reputationDelta,
        cashCost: choice.cashCost,
        grantsSecret: Boolean(choice.grantsSecret),
        choiceTone: choice.tone,
      });
    },
    [dispatchNpcChatTurn, npcChatTarget, npcSending],
  );

  const handleClearNpcThread = useCallback((npcId: string) => {
    setNpcThreads((prev) => clearNpcHistory(prev, npcId));
    setNpcError(null);
    setLastFailedPrompt(null);
  }, []);

  const handleEquipWeapon = useCallback(
    (weaponId: WeaponId) => {
      updateEconomy((prev) => equipWeapon(prev, weaponId));
      engineRef.current?.syncEquippedWeaponMesh(weaponId);
      gameAudio.playUiClick();
    },
    [updateEconomy],
  );

  const handleUseConsumable = useCallback(
    (id: ConsumableId) => {
      updateEconomy((prev) => {
        const res = useConsumable(prev, id);
        if (res.used) gameAudio.playCash();
        return res.state;
      });
    },
    [updateEconomy],
  );

  const handleFenceSecret = useCallback(
    (secretId: string) => {
      updateEconomy((prev) => {
        const res = fenceStolenSecret(prev, secretId);
        if (res.ok) gameAudio.playCash();
        return res.state;
      });
    },
    [updateEconomy],
  );

  const handleLeakSecret = useCallback(
    (secretId: string) => {
      updateEconomy((prev) => {
        const res = leakStolenSecret(prev, secretId);
        if (res.ok) gameAudio.playCash();
        return res.state;
      });
    },
    [updateEconomy],
  );

  const handleTrackMission = useCallback(
    (missionId: string) => {
      updateEconomy((prev) => trackDailyMission(prev, missionId));
      gameAudio.playUiClick();
    },
    [updateEconomy],
  );

  const handleClaimMission = useCallback(
    (missionId: string) => {
      updateEconomy((prev) => {
        const res = claimDailyMissionReward(prev, missionId);
        if (res.ok) gameAudio.playCash();
        return res.state;
      });
    },
    [updateEconomy],
  );

  const handleAdvanceDayMissions = useCallback(() => {
    updateEconomy((prev) => advanceToNextDayMissions(prev));
    gameAudio.playUiClick();
  }, [updateEconomy]);

  const handleMarkNewsRead = useCallback(() => {
    updateEconomy((prev) => markNewsRead(prev));
  }, [updateEconomy]);

  const handleFastTravel = useCallback(
    (destinationId: string) => {
      const currHud = hudRef.current;
      const preview = executeFastTravel(
        economyRef.current,
        destinationId,
        currHud.playerX,
        currHud.playerZ,
      );
      if (!preview.ok || !preview.destination) return;
      const dest = preview.destination;
      updateEconomy(
        (prev) => executeFastTravel(prev, destinationId, currHud.playerX, currHud.playerZ).state,
      );
      engineRef.current?.fastTravelTo(dest.x, dest.z, dest.yaw);
      gameAudio.playCash();
      setOverlay('none');
    },
    [updateEconomy],
  );

  const handleSwitchEmployer = useCallback(
    (companyId: CompanyId) => {
      updateEconomy((prev) => switchEmployer(prev, companyId));
      gameAudio.playUiClick();
    },
    [updateEconomy],
  );

  const handleCompleteShift = useCallback(
    (companyId: CompanyId, perfMult: number) => {
      updateEconomy((prev) => completeWorkShift(prev, companyId, perfMult).state);
      gameAudio.playCash();
    },
    [updateEconomy],
  );

  const handleStealSecret = useCallback(
    (companyId: CompanyId) => {
      updateEconomy((prev) => stealCorporateSecret(prev, companyId).state);
      engineRef.current?.triggerCampusAlert(companyId);
    },
    [updateEconomy],
  );

  const handleTradeStock = useCallback(
    (ticker: string, action: 'buy' | 'sell', qty: number) => {
      updateEconomy((prev) => {
        const res = tradeStock(prev, ticker, action, qty);
        if (res.ok) gameAudio.playCash();
        return res.state;
      });
    },
    [updateEconomy],
  );

  const handleBuyProperty = useCallback(
    (propertyId: string) => {
      updateEconomy((prev) => {
        const res = buyProperty(prev, propertyId);
        if (res.ok) gameAudio.playCash();
        return res.state;
      });
    },
    [updateEconomy],
  );

  const handleCollectRent = useCallback(() => {
    updateEconomy((prev) => {
      const res = collectRent(prev);
      if (res.collected > 0) gameAudio.playCash();
      return res.state;
    });
  }, [updateEconomy]);

  const handleRestSafeHouse = useCallback(() => {
    updateEconomy((prev) => {
      const res = restAtSafeHouse(prev);
      if (res.ok) gameAudio.playCash();
      return res.state;
    });
  }, [updateEconomy]);

  const handleBuyOrSummonVehicle = useCallback(
    (vehicleId: VehicleModelId) => {
      let ok = false;
      updateEconomy((prev) => {
        const res = buyOrSelectVehicle(prev, vehicleId);
        ok = res.ok;
        return res.state;
      });
      if (ok) {
        gameAudio.playCash();
        engineRef.current?.summonOwnedVehicle(vehicleId);
      }
    },
    [updateEconomy],
  );

  const handleBuyWeaponOrAmmo = useCallback(
    (weaponId: WeaponId) => {
      updateEconomy((prev) => {
        const res = buyWeaponOrAmmo(prev, weaponId);
        if (res.ok) {
          gameAudio.playCash();
          engineRef.current?.syncEquippedWeaponMesh(res.state.inventory.equippedWeapon);
        }
        return res.state;
      });
    },
    [updateEconomy],
  );

  const handleBuyConsumable = useCallback(
    (consumableId: ConsumableId) => {
      updateEconomy((prev) => {
        const res = buyConsumable(prev, consumableId);
        if (res.ok) gameAudio.playCash();
        return res.state;
      });
    },
    [updateEconomy],
  );

  const handleSelectSkinTone = useCallback(
    (skinToneId: SkinToneId) => {
      updateEconomy((prev) => setPlayerSkinTone(prev, skinToneId));
      gameAudio.playUiClick();
    },
    [updateEconomy],
  );

  const handleSelectHairColor = useCallback(
    (hairColorId: HairColorId) => {
      updateEconomy((prev) => setPlayerHairColor(prev, hairColorId));
      gameAudio.playUiClick();
    },
    [updateEconomy],
  );

  const handleSelectHeadgear = useCallback(
    (headgearId: HeadgearId) => {
      updateEconomy((prev) => setPlayerHeadgear(prev, headgearId));
      gameAudio.playUiClick();
    },
    [updateEconomy],
  );

  const handleSelectOrBuyOutfit = useCallback(
    (outfitId: OutfitId) => {
      const currentWeather = engineRef.current?.getWeather() ?? hudRef.current.weather;
      const wasOwned = economyRef.current.ownedOutfits.includes(outfitId);
      let didSucceed = false;
      updateEconomy((prev) => {
        const res = buyOrEquipOutfit(prev, outfitId, currentWeather);
        didSucceed = res.ok;
        return res.state;
      });
      if (didSucceed) {
        if (wasOwned) {
          gameAudio.playUiClick();
        } else {
          gameAudio.playCash();
        }
      }
    },
    [updateEconomy],
  );

  const handleDeployReconDrone = useCallback(() => {
    const res = engineRef.current?.deployReconDrone();
    if (res?.ok) {
      setOverlay('none');
    }
  }, []);

  const handleRecallReconDrone = useCallback(() => {
    engineRef.current?.recallReconDrone();
  }, []);

  const handlePulseDroneScan = useCallback(() => {
    engineRef.current?.triggerDronePulseScan();
  }, []);

  const handleFlyDroneToCampus = useCallback((companyId: CompanyId) => {
    engineRef.current?.flyDroneToCampus(companyId);
  }, []);

  const handleToggleDroneThermal = useCallback(() => {
    engineRef.current?.toggleDroneThermalMode();
  }, []);

  const handleRechargeDrone = useCallback(() => {
    updateEconomy((prev) => {
      const res = rechargeDroneBattery(prev);
      if (res.ok) gameAudio.playUiClick();
      return res.state;
    });
  }, [updateEconomy]);

  const handleBuyDroneBattery = useCallback(() => {
    updateEconomy((prev) => {
      const res = buyDroneBatteryPack(prev);
      if (res.ok) gameAudio.playCash();
      return res.state;
    });
  }, [updateEconomy]);

  const handleBuyDroneOptics = useCallback(() => {
    updateEconomy((prev) => {
      const res = buyDroneOpticsUpgrade(prev);
      if (res.ok) gameAudio.playCash();
      return res.state;
    });
  }, [updateEconomy]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0f17]">
      {/* Isolated WebGL Canvas Container — React HUD updates never unmount this */}
      <div
        ref={canvasMountRef}
        data-testid="sf-webgl-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {phase === 'title' && (
        <TitleScreen
          onStart={handleStartPlay}
          disabledKeys={titleCustomizeOpen}
          onCustomize={() => {
            gameAudio.playUiClick();
            setTitleCustomizeOpen(true);
          }}
        />
      )}

      {phase === 'title' && titleCustomizeOpen && (
        <CharacterModal
          economy={economy}
          weather={hud.weather}
          onSelectSkinTone={handleSelectSkinTone}
          onSelectHairColor={handleSelectHairColor}
          onSelectHeadgear={handleSelectHeadgear}
          onSelectOrBuyOutfit={handleSelectOrBuyOutfit}
          onClose={() => setTitleCustomizeOpen(false)}
        />
      )}

      {phase === 'playing' && (
        <GameHud
          economy={economy}
          hud={hud}
          muted={muted}
          touchUiEnabled={touchUiEnabled}
          onToggleTouchUi={handleToggleTouchUi}
          onTouchMove={handleTouchMove}
          onTouchAction={handleTouchAction}
          onTouchJumpStart={handleTouchJumpStart}
          onTouchJumpEnd={handleTouchJumpEnd}
          onTouchInteract={handleTouchInteract}
          onCycleWeapon={handleCycleWeapon}
          onEquipWeapon={handleEquipWeapon}
          onOpenInventory={() => {
            gameAudio.playUiClick();
            setOverlay('inventory');
          }}
          onOpenCharacter={() => {
            gameAudio.playUiClick();
            setOverlay('character');
          }}
          onOpenPhone={() => {
            gameAudio.playUiClick();
            setOverlay('phone');
          }}
          onOpenNpcChat={handleOpenNpcChatModal}
          onCycleWeather={() => {
            const next = engineRef.current?.cycleWeather();
            if (next) {
              setHud((prev) => ({ ...prev, weather: next }));
            }
          }}
          onTogglePhotoMode={() => {
            engineRef.current?.togglePhotoMode();
          }}
          onUpdatePhotoMode={(patch: Partial<PhotoModeSettings>) => {
            engineRef.current?.updatePhotoMode(patch);
          }}
          onCapturePhoto={() => {
            const dataUrl = engineRef.current?.capturePhotoDataUrl();
            if (!dataUrl) return;
            const link = document.createElement('a');
            link.href = dataUrl;
            link.download = `bayline-sf-${Date.now()}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            gameAudio.playCash();
            updateEconomy((prev) => ({
              ...prev,
              notifications: [
                ...prev.notifications.slice(-3),
                {
                  id: Date.now(),
                  text: 'Photo captured & saved as PNG',
                  tone: 'neutral',
                  createdAt: Date.now(),
                },
              ],
            }));
          }}
          onRecallDrone={handleRecallReconDrone}
          onPulseDroneScan={handlePulseDroneScan}
          onFlyDroneToCampus={handleFlyDroneToCampus}
          onToggleDroneThermal={handleToggleDroneThermal}
          onToggleMute={handleToggleMute}
          onPause={() => setPhase('paused')}
        />
      )}

      {phase === 'playing' && overlay === 'inventory' && (
        <InventoryModal
          economy={economy}
          onEquipWeapon={handleEquipWeapon}
          onUseConsumable={handleUseConsumable}
          onFenceSecret={handleFenceSecret}
          onLeakSecret={handleLeakSecret}
          onDeployDrone={handleDeployReconDrone}
          onRechargeDrone={handleRechargeDrone}
          onOpenArmory={() => {
            setPhoneTab('armory');
            setOverlay('phone');
          }}
          onOpenCharacter={() => {
            gameAudio.playUiClick();
            setOverlay('character');
          }}
          onClose={() => setOverlay('none')}
        />
      )}

      {phase === 'playing' && overlay === 'character' && (
        <CharacterModal
          economy={economy}
          weather={hud.weather}
          onSelectSkinTone={handleSelectSkinTone}
          onSelectHairColor={handleSelectHairColor}
          onSelectHeadgear={handleSelectHeadgear}
          onSelectOrBuyOutfit={handleSelectOrBuyOutfit}
          onClose={() => setOverlay('none')}
        />
      )}

      {phase === 'playing' && overlay === 'phone' && (
        <BayPhoneModal
          economy={economy}
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          district={hud.district}
          activeTab={phoneTab}
          onSelectTab={setPhoneTab}
          onMarkNewsRead={handleMarkNewsRead}
          onFastTravel={handleFastTravel}
          onTrackMission={handleTrackMission}
          onClaimMission={handleClaimMission}
          onAdvanceDayMissions={handleAdvanceDayMissions}
          onSwitchEmployer={handleSwitchEmployer}
          onRemoteWork={(cId) => handleCompleteShift(cId, 0.7)}
          onTradeStock={handleTradeStock}
          onBuyProperty={handleBuyProperty}
          onCollectRent={handleCollectRent}
          onRestSafeHouse={handleRestSafeHouse}
          onBuyOrSummonVehicle={handleBuyOrSummonVehicle}
          onBuyWeaponOrAmmo={handleBuyWeaponOrAmmo}
          onBuyConsumable={handleBuyConsumable}
          onBuyDroneBattery={handleBuyDroneBattery}
          onBuyDroneOptics={handleBuyDroneOptics}
          onClose={() => setOverlay('none')}
        />
      )}

      {phase === 'playing' && overlay === 'campus' && (
        <CampusModal
          companyId={activeCampus}
          economy={economy}
          onCompleteShift={handleCompleteShift}
          onStealSecret={handleStealSecret}
          onClose={() => setOverlay('none')}
        />
      )}

      {phase === 'playing' && overlay === 'npc_chat' && npcChatTarget && (
        <NpcChatModal
          target={npcChatTarget}
          nearbyNpcs={hud.nearbyNpcs}
          threads={npcThreads}
          speedMode={npcSpeedMode}
          economy={economy}
          weather={hud.weather}
          isSending={npcSending}
          error={npcError}
          onSelectTarget={(nextTarget) => {
            setNpcChatTarget(nextTarget);
            setNpcError(null);
            setLastFailedPrompt(null);
          }}
          onChangeSpeedMode={setNpcSpeedMode}
          onSelectDialogueChoice={(choice) => {
            void handleSelectDialogueChoice(choice);
          }}
          onSendMessage={(text) => {
            void handleSendNpcMessage(text, false);
          }}
          onRetryLast={() => {
            if (lastFailedPrompt) {
              void handleSendNpcMessage(lastFailedPrompt, true);
            }
          }}
          onClearThread={handleClearNpcThread}
          onClose={() => setOverlay('none')}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          economy={economy}
          onResume={() => setPhase('playing')}
          onRestart={handleRestart}
          onTitle={() => {
            setOverlay('none');
            setPhase('title');
          }}
        />
      )}

      {phase === 'gameover' && (
        <GameOverModal
          snapshot={gameOverSnapshot}
          onRetry={handleRestart}
          onTitle={() => {
            handleRestart();
            setPhase('title');
          }}
        />
      )}
    </main>
  );
}
