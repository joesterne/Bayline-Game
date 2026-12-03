import React from 'react';
import { CONSUMABLES, formatMoney, WEAPONS } from '../game/economy';
import { ConsumableId, EconomyState, WeaponId } from '../game/types';

interface InventoryModalProps {
  economy: EconomyState;
  onEquipWeapon: (id: WeaponId) => void;
  onUseConsumable: (id: ConsumableId) => void;
  onFenceSecret: (secretId: string) => void;
  onLeakSecret: (secretId: string) => void;
  onOpenArmory: () => void;
  onOpenCharacter: () => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  economy,
  onEquipWeapon,
  onUseConsumable,
  onFenceSecret,
  onLeakSecret,
  onOpenArmory,
  onOpenCharacter,
  onClose,
}) => {
  const { inventory, vitals } = economy;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Inventory Management"
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
        style={{
          backgroundColor: '#0e141f',
          border: '1px solid rgba(255,255,255,0.16)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.75)',
        }}
      >
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-baseline gap-4">
            <h2 className="font-display text-3xl font-bold tracking-wide text-white uppercase">
              Field Inventory
            </h2>
            <div className="flex items-center gap-3 text-xs font-mono-num text-slate-300">
              <span>HP {Math.round(vitals.hp)}/{vitals.maxHp}</span>
              <span aria-hidden="true">·</span>
              <span>Stamina {Math.round(vitals.stamina)}/{vitals.maxStamina}</span>
              <span aria-hidden="true">·</span>
              <span>Armor {Math.round(vitals.armor)}/{vitals.maxArmor}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenCharacter}
              className="px-3.5 py-2 text-xs font-semibold text-sky-300 border border-sky-400/35 hover:bg-sky-400/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              Customize Outfit [C]
            </button>
            <button
              type="button"
              onClick={onOpenArmory}
              className="px-3.5 py-2 text-xs font-semibold text-amber-300 border border-amber-400/35 hover:bg-amber-400/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              Buy Gear & Supplies
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              Close [Esc]
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Weapons Arsenal */}
          <section className="lg:col-span-6 flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-bold text-slate-200">Weapons Loadout</h3>
              <span className="text-xs text-slate-400">Keys 1–5 switch in-world</span>
            </div>
            <div className="flex flex-col gap-2">
              {(['fists', 'taser', 'pistol', 'carbine', 'emp'] as WeaponId[]).map((wId) => {
                const def = WEAPONS[wId];
                const owned = inventory.ownedWeapons.includes(wId);
                const equipped = inventory.equippedWeapon === wId;
                const ammo = inventory.ammo[wId] ?? 0;

                return (
                  <div
                    key={wId}
                    className="p-3.5 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: equipped ? 'rgba(224, 90, 51, 0.14)' : '#141c2b',
                      border: equipped
                        ? '1px solid rgba(224, 90, 51, 0.65)'
                        : '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs text-slate-400">[{def.keyBind}]</span>
                        <span className="text-sm font-semibold text-white truncate">{def.name}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {def.role} · DMG {def.damage}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {owned && def.isRanged && (
                        <span className="font-mono-num text-xs text-amber-300">
                          {ammo}/{def.maxAmmo}
                        </span>
                      )}
                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => onEquipWeapon(wId)}
                          className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            equipped
                              ? 'bg-[#e05a33] text-white'
                              : 'bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer'
                          }`}
                        >
                          {equipped ? 'Equipped' : 'Equip'}
                        </button>
                      ) : (
                        <span className="text-xs font-mono-num text-slate-500">
                          Locked ({formatMoney(def.price)})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Column: Recovery Supplies & Stolen Corporate Secrets */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            {/* Consumables */}
            <section className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-bold text-slate-200">Health & Stamina Supplies</h3>
                <span className="text-xs text-slate-400">Instant recovery</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(Object.keys(CONSUMABLES) as ConsumableId[]).map((cId) => {
                  const def = CONSUMABLES[cId];
                  const qty = inventory.consumables[cId] ?? 0;
                  return (
                    <div
                      key={cId}
                      className="p-3 flex flex-col justify-between gap-2.5"
                      style={{
                        backgroundColor: '#141c2b',
                        border: '1px solid rgba(255,255,255,0.08)',
                      }}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{def.name}</span>
                          <span className="font-mono-num text-xs font-bold text-slate-300">x{qty}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{def.role}</p>
                      </div>
                      <button
                        type="button"
                        disabled={qty <= 0}
                        onClick={() => onUseConsumable(cId)}
                        className={`w-full py-1.5 text-xs font-semibold transition-colors ${
                          qty > 0
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                            : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {qty > 0 ? `Use ${def.name}` : 'Empty'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Stolen Workplace Secrets */}
            <section className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-200 whitespace-nowrap">
                  Encrypted Corporate Secrets ({inventory.secrets.length})
                </h3>
                <span className="text-xs text-slate-400 whitespace-nowrap">Fence or leak to move stocks</span>
              </div>

              {inventory.secrets.length === 0 ? (
                <div
                  className="p-4 text-xs text-slate-400 leading-relaxed"
                  style={{
                    backgroundColor: '#141c2b',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  No stolen IP drives in your pack. Approach AetherAI, Quantis Cloud, Helios Bio, or Bayline Robotics in San Francisco and press <strong className="text-slate-200">E</strong> to infiltrate their servers.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {inventory.secrets.map((sec) => (
                    <div
                      key={sec.id}
                      className="p-3.5 flex flex-col gap-2.5"
                      style={{
                        backgroundColor: '#132033',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                      }}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-bold text-white">{sec.title}</span>
                        <span className="font-mono-num text-xs text-sky-300">
                          {sec.companyName} ({sec.ticker})
                        </span>
                      </div>
                      <div className="text-xs text-slate-300">
                        {sec.classification} · Dark Market Value{' '}
                        <span className="font-mono-num text-emerald-400 font-semibold">
                          {formatMoney(sec.fenceValue)}
                        </span>{' '}
                        · Leak Impact{' '}
                        <span className="font-mono-num text-rose-400 font-semibold">
                          {Math.round(sec.stockImpactPct * 100)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onFenceSecret(sec.id)}
                          className="flex-1 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                        >
                          Fence ({formatMoney(sec.fenceValue)})
                        </button>
                        <button
                          type="button"
                          onClick={() => onLeakSecret(sec.id)}
                          className="flex-1 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer"
                        >
                          Leak & Crash {sec.ticker}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
