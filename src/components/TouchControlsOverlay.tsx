import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WEAPONS } from '../game/economy';
import { computeJoystickVector, resolveTouchControlMode } from '../game/touchControls';
import { EconomyState, HudSnapshot, WeaponId } from '../game/types';

export type TouchActionType =
  | 'sprint'
  | 'fire'
  | 'brake'
  | 'gas'
  | 'reverse'
  | 'steerLeft'
  | 'steerRight'
  | 'ascend'
  | 'descend';

interface TouchControlsOverlayProps {
  economy: EconomyState;
  hud: HudSnapshot;
  panelBg: string;
  panelBorder: string;
  onTouchMove: (x: number, y: number, autoSprint: boolean) => void;
  onTouchAction: (action: TouchActionType, active: boolean) => void;
  onTouchJumpStart: () => void;
  onTouchJumpEnd: () => void;
  onTouchInteract: () => void;
  onCycleWeapon: () => void;
}

interface VirtualJoystickProps {
  accentHex: string;
  sprintAccentHex?: string;
  label: string;
  panelBg: string;
  panelBorder: string;
  onMove: (x: number, y: number, autoSprint: boolean) => void;
}

const JOYSTICK_SIZE = 128;
const JOYSTICK_MAX_RADIUS = 42;

const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  accentHex,
  sprintAccentHex = '#f59e0b',
  label,
  panelBg,
  panelBorder,
  onMove,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean; autoSprint: boolean }>({
    x: 0,
    y: 0,
    active: false,
    autoSprint: false,
  });

  const resetStick = useCallback(() => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false, autoSprint: false });
    onMove(0, 0, false);
  }, [onMove]);

  useEffect(() => {
    return () => {
      onMove(0, 0, false);
    };
  }, [onMove]);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const dx = clientX - centerRef.current.x;
      const dy = clientY - centerRef.current.y;
      const vec = computeJoystickVector(dx, dy, JOYSTICK_MAX_RADIUS);
      setKnob({
        x: vec.knobX,
        y: vec.knobY,
        active: true,
        autoSprint: vec.autoSprint,
      });
      onMove(vec.x, vec.y, vec.autoSprint);
    },
    [onMove],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerIdRef.current = e.pointerId;
    centerRef.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic pointer capture release errors
    }
    resetStick();
  };

  const ringColor = knob.autoSprint ? sprintAccentHex : knob.active ? accentHex : panelBorder;

  return (
    <div
      ref={padRef}
      role="slider"
      tabIndex={-1}
      aria-label={label}
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round((knob.y / JOYSTICK_MAX_RADIUS) * -100)}
      data-testid="touch-joystick"
      data-active={knob.active ? '1' : '0'}
      data-sprint={knob.autoSprint ? '1' : '0'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={resetStick}
      className="relative flex items-center justify-center rounded-full touch-none select-none pointer-events-auto cursor-grab active:cursor-grabbing"
      style={{
        width: `${JOYSTICK_SIZE}px`,
        height: `${JOYSTICK_SIZE}px`,
        backgroundColor: panelBg,
        border: `2px solid ${ringColor}`,
        boxShadow: knob.active
          ? `0 0 0 3px ${knob.autoSprint ? 'rgba(245, 158, 11, 0.2)' : 'rgba(224, 90, 51, 0.18)'}, 0 10px 26px rgba(0, 0, 0, 0.55)`
          : '0 8px 22px rgba(0, 0, 0, 0.5)',
      }}
    >
      {/* Precision Tactical Compass Guide SVG */}
      <svg
        width={JOYSTICK_SIZE}
        height={JOYSTICK_SIZE}
        viewBox="0 0 128 128"
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="64"
          cy="64"
          r="46"
          fill="none"
          stroke={knob.autoSprint ? sprintAccentHex : 'rgba(148, 163, 184, 0.22)'}
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <line x1="64" y1="8" x2="64" y2="18" stroke={knob.active ? accentHex : 'rgba(226,232,240,0.45)'} strokeWidth="2" />
        <line x1="64" y1="110" x2="64" y2="120" stroke="rgba(148,163,184,0.32)" strokeWidth="1.5" />
        <line x1="8" y1="64" x2="18" y2="64" stroke="rgba(148,163,184,0.32)" strokeWidth="1.5" />
        <line x1="110" y1="64" x2="120" y2="64" stroke="rgba(148,163,184,0.32)" strokeWidth="1.5" />
      </svg>

      {/* Movable Tactile Thumb Puck */}
      <div
        className="w-[50px] h-[50px] rounded-full flex items-center justify-center pointer-events-none transition-colors duration-100"
        style={{
          transform: `translate3d(${knob.x.toFixed(1)}px, ${knob.y.toFixed(1)}px, 0)`,
          backgroundColor: knob.active ? accentHex : 'rgba(30, 41, 59, 0.94)',
          border: `2px solid ${knob.autoSprint ? '#fef08a' : knob.active ? '#ffffff' : 'rgba(226, 232, 240, 0.55)'}`,
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div
          className="w-3.5 h-3.5 rounded-full"
          style={{
            backgroundColor: knob.active ? '#ffffff' : 'rgba(226, 232, 240, 0.45)',
          }}
        />
      </div>

      {knob.autoSprint && (
        <span
          className="absolute -top-5 left-1/2 -translate-x-1/2 font-mono-num text-[10px] font-bold tracking-widest uppercase text-amber-300 hud-text-shadow pointer-events-none"
          aria-hidden="true"
        >
          SPRINT
        </span>
      )}
    </div>
  );
};

interface HoldTouchButtonProps {
  testId: string;
  ariaLabel: string;
  className?: string;
  style?: React.CSSProperties;
  activeStyle?: React.CSSProperties;
  onHoldChange: (active: boolean) => void;
  children: React.ReactNode;
}

const HoldTouchButton: React.FC<HoldTouchButtonProps> = ({
  testId,
  ariaLabel,
  className = '',
  style,
  activeStyle,
  onHoldChange,
  children,
}) => {
  const pointerIdRef = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);

  const release = useCallback(() => {
    if (pointerIdRef.current === null && !pressed) return;
    pointerIdRef.current = null;
    setPressed(false);
    onHoldChange(false);
  }, [onHoldChange, pressed]);

  useEffect(() => {
    return () => {
      if (pointerIdRef.current !== null) {
        onHoldChange(false);
      }
    };
  }, [onHoldChange]);

  return (
    <button
      type="button"
      tabIndex={-1}
      data-testid={testId}
      data-pressed={pressed ? '1' : '0'}
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.blur();
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic events
        }
        setPressed(true);
        onHoldChange(true);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
        release();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        release();
      }}
      onLostPointerCapture={release}
      className={`touch-none select-none pointer-events-auto flex flex-col items-center justify-center transition-transform duration-100 cursor-pointer ${
        pressed ? 'scale-95' : 'scale-100'
      } ${className}`}
      style={{
        ...style,
        ...(pressed ? activeStyle : undefined),
      }}
    >
      {children}
    </button>
  );
};

function shortInteractVerb(promptType?: string): string {
  switch (promptType) {
    case 'vehicle':
      return 'DRIVE';
    case 'campus':
      return 'ENTER';
    case 'property':
      return 'REST';
    case 'npc':
      return 'TALK';
    default:
      return 'USE';
  }
}

export const TouchControlsOverlay: React.FC<TouchControlsOverlayProps> = ({
  economy,
  hud,
  panelBg,
  panelBorder,
  onTouchMove,
  onTouchAction,
  onTouchJumpStart,
  onTouchJumpEnd,
  onTouchInteract,
  onCycleWeapon,
}) => {
  const mode = resolveTouchControlMode({
    inVehicle: hud.inVehicle,
    droneActive: hud.droneMode.active,
    photoActive: hud.photoMode.active,
  });

  const [sprintLocked, setSprintLocked] = useState(false);

  // Clear sprint lock if leaving on-foot mode
  useEffect(() => {
    if (mode !== 'on_foot' && sprintLocked) {
      setSprintLocked(false);
      onTouchAction('sprint', false);
    }
  }, [mode, sprintLocked, onTouchAction]);

  const handleToggleSprintLock = () => {
    const next = !sprintLocked;
    setSprintLocked(next);
    onTouchAction('sprint', next);
  };

  if (mode === 'photo' && hud.photoMode.hideHud) {
    return null;
  }

  const equippedId: WeaponId = economy.inventory.equippedWeapon;
  const equipped = WEAPONS[equippedId];
  const ammoCount = economy.inventory.ammo[equippedId] ?? 0;
  const hasPrompt = Boolean(hud.prompt);

  const surfaceBase: React.CSSProperties = {
    backgroundColor: panelBg,
    border: `1.5px solid ${panelBorder}`,
    boxShadow: '0 8px 20px rgba(0, 0, 0, 0.52)',
  };

  if (mode === 'driving') {
    return (
      <div
        data-testid="touch-controls-overlay"
        data-touch-mode="driving"
        className="fixed inset-0 z-20 pointer-events-none select-none"
      >
        {/* Bottom-Left: Twin Tactical Steering Paddles */}
        <div className="fixed bottom-4 left-4 sm:bottom-5 sm:left-6 flex items-center gap-2.5">
          <HoldTouchButton
            testId="touch-btn-steer-left"
            ariaLabel="Steer Left"
            onHoldChange={(active) => onTouchAction('steerLeft', active)}
            className="w-[68px] h-[64px] text-slate-100"
            style={surfaceBase}
            activeStyle={{
              backgroundColor: 'rgba(224, 90, 51, 0.92)',
              borderColor: '#fdba74',
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span className="font-mono-num text-[10px] font-bold tracking-wider">LEFT</span>
          </HoldTouchButton>

          <HoldTouchButton
            testId="touch-btn-steer-right"
            ariaLabel="Steer Right"
            onHoldChange={(active) => onTouchAction('steerRight', active)}
            className="w-[68px] h-[64px] text-slate-100"
            style={surfaceBase}
            activeStyle={{
              backgroundColor: 'rgba(224, 90, 51, 0.92)',
              borderColor: '#fdba74',
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
            <span className="font-mono-num text-[10px] font-bold tracking-wider">RIGHT</span>
          </HoldTouchButton>
        </div>

        {/* Bottom-Right: Driving Pedals (Gas, Reverse, Drift Handbrake, Exit) */}
        <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-6 flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              data-testid="touch-btn-exit-vehicle"
              aria-label="Exit Vehicle"
              onClick={(e) => {
                e.currentTarget.blur();
                onTouchInteract();
              }}
              className="h-[46px] px-3.5 touch-none pointer-events-auto flex items-center gap-1.5 text-xs font-mono-num font-bold text-slate-100 active:scale-95 transition-transform cursor-pointer"
              style={surfaceBase}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>EXIT</span>
            </button>

            <HoldTouchButton
              testId="touch-btn-drift"
              ariaLabel="Handbrake and Drift"
              onHoldChange={(active) => onTouchAction('brake', active)}
              className="h-[46px] px-4 text-amber-300"
              style={{
                backgroundColor: 'rgba(30, 20, 8, 0.9)',
                border: '1.5px solid rgba(251, 191, 36, 0.65)',
                boxShadow: '0 8px 20px rgba(0, 0, 0, 0.5)',
              }}
              activeStyle={{
                backgroundColor: '#f59e0b',
                color: '#0b0f17',
                borderColor: '#fef08a',
              }}
            >
              <span className="font-mono-num text-xs font-extrabold tracking-wider">DRIFT</span>
            </HoldTouchButton>
          </div>

          <div className="flex items-end gap-2.5">
            <HoldTouchButton
              testId="touch-btn-reverse"
              ariaLabel="Reverse"
              onHoldChange={(active) => onTouchAction('reverse', active)}
              className="w-[62px] h-[68px] text-rose-200"
              style={{
                backgroundColor: 'rgba(38, 14, 18, 0.9)',
                border: '1.5px solid rgba(248, 113, 113, 0.55)',
                boxShadow: '0 8px 20px rgba(0, 0, 0, 0.5)',
              }}
              activeStyle={{
                backgroundColor: '#ef4444',
                color: '#ffffff',
                borderColor: '#fecaca',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
              <span className="font-mono-num text-[10px] font-bold tracking-wider">REV</span>
            </HoldTouchButton>

            <HoldTouchButton
              testId="touch-btn-gas"
              ariaLabel="Accelerate"
              onHoldChange={(active) => onTouchAction('gas', active)}
              className="w-[78px] h-[78px] text-emerald-100"
              style={{
                backgroundColor: 'rgba(12, 48, 28, 0.92)',
                border: '2px solid rgba(74, 222, 128, 0.78)',
                boxShadow: '0 10px 24px rgba(0, 0, 0, 0.55)',
              }}
              activeStyle={{
                backgroundColor: '#22c55e',
                color: '#052e16',
                borderColor: '#bbf7d0',
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
                <polyline points="18 15 12 9 6 15" />
              </svg>
              <span className="font-display text-base font-extrabold tracking-wider uppercase leading-none mt-0.5">
                GAS
              </span>
            </HoldTouchButton>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'drone' || mode === 'photo') {
    const isThermal = mode === 'drone' && hud.droneMode.thermalMode;
    const accentHex = mode === 'photo' ? '#fbbf24' : isThermal ? '#fb923c' : '#22d3ee';
    const bottomClass = mode === 'photo' ? 'bottom-[152px] sm:bottom-[138px]' : 'bottom-[122px] sm:bottom-[104px]';

    return (
      <div
        data-testid="touch-controls-overlay"
        data-touch-mode={mode}
        className="fixed inset-0 z-20 pointer-events-none select-none"
      >
        {/* Left: Flight Joystick */}
        <div className={`fixed ${bottomClass} left-4 sm:left-6`}>
          <VirtualJoystick
            accentHex={accentHex}
            sprintAccentHex={accentHex}
            label={mode === 'drone' ? 'Drone Flight Joystick' : 'Photo Camera Flight Joystick'}
            panelBg="rgba(8, 15, 26, 0.86)"
            panelBorder={mode === 'photo' ? 'rgba(251, 191, 36, 0.45)' : isThermal ? 'rgba(251, 146, 60, 0.55)' : 'rgba(34, 211, 238, 0.48)'}
            onMove={onTouchMove}
          />
        </div>

        {/* Right: Elevation Controls (Ascend / Descend) */}
        <div className={`fixed ${bottomClass} right-4 sm:right-6 flex flex-col gap-2`}>
          <HoldTouchButton
            testId="touch-btn-ascend"
            ariaLabel="Ascend Altitude"
            onHoldChange={(active) => onTouchAction('ascend', active)}
            className="w-[62px] h-[54px] text-white"
            style={{
              backgroundColor: 'rgba(8, 15, 26, 0.9)',
              border: `1.5px solid ${accentHex}`,
              boxShadow: '0 8px 20px rgba(0,0,0,0.55)',
            }}
            activeStyle={{
              backgroundColor: accentHex,
              color: '#081018',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <polyline points="18 15 12 9 6 15" />
            </svg>
            <span className="font-mono-num text-[10px] font-bold tracking-wider">ALT +</span>
          </HoldTouchButton>

          <HoldTouchButton
            testId="touch-btn-descend"
            ariaLabel="Descend Altitude"
            onHoldChange={(active) => onTouchAction('descend', active)}
            className="w-[62px] h-[54px] text-slate-100"
            style={{
              backgroundColor: 'rgba(8, 15, 26, 0.9)',
              border: '1.5px solid rgba(148, 163, 184, 0.45)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.55)',
            }}
            activeStyle={{
              backgroundColor: accentHex,
              color: '#081018',
              borderColor: accentHex,
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
            <span className="font-mono-num text-[10px] font-bold tracking-wider">ALT -</span>
          </HoldTouchButton>
        </div>
      </div>
    );
  }

  // Default: ON-FOOT TACTICAL TOUCH LAYOUT
  return (
    <div
      data-testid="touch-controls-overlay"
      data-touch-mode="on_foot"
      className="fixed inset-0 z-20 pointer-events-none select-none"
    >
      {/* Bottom-Left: Virtual Analog Stick + Sprint Lock Toggle */}
      <div className="fixed bottom-4 left-4 sm:bottom-5 sm:left-6 flex items-end gap-2.5">
        <VirtualJoystick
          accentHex="#e05a33"
          sprintAccentHex="#f59e0b"
          label="Movement Joystick"
          panelBg={panelBg}
          panelBorder={panelBorder}
          onMove={onTouchMove}
        />

        <button
          type="button"
          tabIndex={-1}
          data-testid="touch-btn-sprint"
          aria-label={sprintLocked ? 'Disable Sprint Lock' : 'Enable Sprint Lock'}
          aria-pressed={sprintLocked}
          onClick={(e) => {
            e.currentTarget.blur();
            handleToggleSprintLock();
          }}
          className="w-[48px] h-[48px] touch-none pointer-events-auto flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer"
          style={
            sprintLocked
              ? {
                  backgroundColor: 'rgba(245, 158, 11, 0.92)',
                  border: '1.5px solid #fef08a',
                  color: '#0b0f17',
                  boxShadow: '0 6px 18px rgba(0,0,0,0.5)',
                }
              : {
                  ...surfaceBase,
                  color: '#e2e8f0',
                }
          }
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          <span className="font-mono-num text-[9px] font-bold tracking-wider leading-none mt-0.5">RUN</span>
        </button>
      </div>

      {/* Bottom-Right: Ergonomic Right-Thumb Combat & Action Arc */}
      <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-6 flex flex-col items-end gap-2">
        {/* Upper Secondary Arc: Contextual Interact + Jump */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-btn-interact"
            data-has-prompt={hasPrompt ? '1' : '0'}
            aria-label={hud.prompt ? hud.prompt.label : 'Interact'}
            onClick={(e) => {
              e.currentTarget.blur();
              onTouchInteract();
            }}
            className="min-w-[54px] h-[48px] px-2.5 touch-none pointer-events-auto flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer"
            style={
              hasPrompt
                ? {
                    backgroundColor: 'rgba(224, 90, 51, 0.95)',
                    border: '1.5px solid #fed7aa',
                    color: '#ffffff',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.55)',
                  }
                : {
                    ...surfaceBase,
                    color: '#cbd5e1',
                  }
            }
          >
            <span className="font-mono-num text-[11px] font-extrabold leading-none">
              {hud.prompt ? hud.prompt.key : 'E'}
            </span>
            <span className="font-mono-num text-[9px] font-bold tracking-wider leading-none mt-0.5">
              {shortInteractVerb(hud.prompt?.type)}
            </span>
          </button>

          <HoldTouchButton
            testId="touch-btn-jump"
            ariaLabel="Jump"
            onHoldChange={(active) => {
              if (active) {
                onTouchJumpStart();
              } else {
                onTouchJumpEnd();
              }
            }}
            className="w-[54px] h-[54px] text-slate-100"
            style={surfaceBase}
            activeStyle={{
              backgroundColor: '#38bdf8',
              color: '#081018',
              borderColor: '#bae6fd',
            }}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <polyline points="17 11 12 6 7 11" />
              <line x1="12" y1="6" x2="12" y2="18" />
            </svg>
            <span className="font-mono-num text-[9px] font-bold tracking-wider leading-none mt-0.5">JUMP</span>
          </HoldTouchButton>
        </div>

        {/* Lower Primary Arc: Cycle Weapon + Primary Fire/Attack Trigger */}
        <div className="flex items-end gap-2.5">
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-btn-weapon"
            aria-label={`Switch Weapon (Current: ${equipped.name})`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeapon();
            }}
            className="w-[54px] h-[54px] touch-none pointer-events-auto flex flex-col items-center justify-center text-slate-100 active:scale-95 transition-transform cursor-pointer"
            style={surfaceBase}
          >
            <span className="font-mono-num text-xs font-extrabold text-amber-300 leading-none">
              #{equipped.keyBind}
            </span>
            <span className="font-mono-num text-[9px] font-bold tracking-wider text-slate-300 leading-none mt-1">
              SWAP
            </span>
          </button>

          <HoldTouchButton
            testId="touch-btn-fire"
            ariaLabel={equipped.isRanged ? `Fire ${equipped.name}` : `Attack with ${equipped.name}`}
            onHoldChange={(active) => onTouchAction('fire', active)}
            className="w-[74px] h-[74px] rounded-full text-white"
            style={{
              backgroundColor: 'rgba(224, 90, 51, 0.94)',
              border: '2px solid rgba(254, 215, 170, 0.85)',
              boxShadow: '0 10px 26px rgba(0, 0, 0, 0.6)',
            }}
            activeStyle={{
              backgroundColor: '#f97316',
              borderColor: '#ffffff',
            }}
          >
            {equipped.isRanged ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="12" cy="12" r="7" />
                <line x1="12" y1="2" x2="12" y2="6" />
                <line x1="12" y1="18" x2="12" y2="22" />
                <line x1="2" y1="12" x2="6" y2="12" />
                <line x1="18" y1="12" x2="22" y2="12" />
              </svg>
            ) : (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M18 11V6a2 2 0 0 0-4 0v4" />
                <path d="M14 10V5a2 2 0 0 0-4 0v5" />
                <path d="M10 10.5V6a2 2 0 0 0-4 0v8a6 6 0 0 0 12 0v-3" />
              </svg>
            )}
            <span className="font-mono-num text-[10px] font-extrabold tracking-wider leading-none mt-1">
              {equipped.isRanged ? `${ammoCount}` : 'HIT'}
            </span>
          </HoldTouchButton>
        </div>
      </div>
    </div>
  );
};
