import React from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Home,
  Moon,
  RotateCw,
  Sun,
  X,
} from 'lucide-react';
import type { CameraPresetId, LightingMode } from '../scene/constants';

interface SanggarHudProps {
  activeCamera: CameraPresetId;
  autoRotate: boolean;
  lightingMode: LightingMode;
  showLabels: boolean;
  selectedGazeboId: number | null;
  controlsOpen: boolean;
  onSelectCamera: (preset: CameraPresetId) => void;
  onToggleAutoRotate: () => void;
  onToggleLighting: () => void;
  onToggleLabels: () => void;
  onEnterSelectedGazebo: (id: number) => void;
  onClearSelection: () => void;
  onToggleControls: () => void;
  labelRefs: {
    blokN: React.RefObject<HTMLDivElement | null>;
    dewan: React.RefObject<HTMLDivElement | null>;
  };
}

const CAMERA_BUTTONS: { id: CameraPresetId; label: string }[] = [
  { id: 'top', label: 'Pandangan Atas' },
  { id: 'bird', label: 'Bird Eye' },
  { id: 'blokN', label: 'Dari Blok N' },
  { id: 'dewan', label: 'Dari Dewan' },
  { id: 'inside', label: 'Dalam Gazebo' },
];

export const SanggarHud: React.FC<SanggarHudProps> = ({
  activeCamera,
  autoRotate,
  lightingMode,
  showLabels,
  selectedGazeboId,
  controlsOpen,
  onSelectCamera,
  onToggleAutoRotate,
  onToggleLighting,
  onToggleLabels,
  onEnterSelectedGazebo,
  onClearSelection,
  onToggleControls,
  labelRefs,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Projected 3D-to-2D building labels */}
      <div
        ref={labelRefs.blokN}
        className={`pointer-events-none fixed left-0 top-0 rounded-md bg-slate-900/80 px-2.5 py-1 text-xs font-semibold tracking-wide text-white shadow-sm ring-1 ring-white/15 transition-opacity duration-150 ${
          showLabels ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ willChange: 'transform', visibility: 'hidden' }}
      >
        Blok N
      </div>
      <div
        ref={labelRefs.dewan}
        className={`pointer-events-none fixed left-0 top-0 rounded-md bg-slate-900/80 px-2.5 py-1 text-xs font-semibold tracking-wide text-white shadow-sm ring-1 ring-white/15 transition-opacity duration-150 ${
          showLabels ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ willChange: 'transform', visibility: 'hidden' }}
      >
        Dewan Sri Kandi
      </div>

      {/* Top row: Minimal title, concept note & credits */}
      <div className="flex items-start justify-between p-3 sm:p-5">
        <div className="pointer-events-auto max-w-[300px] sm:max-w-md rounded-xl bg-slate-950/76 px-3.5 py-2.5 text-white shadow-md ring-1 ring-white/12">
          <h1 className="text-sm font-semibold leading-snug tracking-tight sm:text-base">
            Sanggar Ilmu – IPGK Perempuan Melayu Melaka
          </h1>
          <p className="mt-0.5 text-[11px] font-medium text-slate-300 sm:text-xs">
            Gambaran konsep – ukuran anggaran
          </p>
          <div className="mt-2 border-t border-white/12 pt-1.5 text-[10px] leading-relaxed text-slate-200 sm:text-[11px]">
            <p className="font-semibold text-amber-300/95">Hasil Ilham:</p>
            <p>Dr. Ghazali Bin Ismail, Timbalan Pengarah, IPGK PM</p>
            <p>Dr. Mohd. Fitri Bin Lias</p>
            <p>Ciklah Digital</p>
          </div>
        </div>

        {/* Selected gazebo card (top-right, appears only when user taps a gazebo) */}
        {selectedGazeboId !== null && (
          <div className="pointer-events-auto ml-3 flex flex-col gap-2 rounded-xl bg-slate-950/86 px-3.5 py-2.5 text-white shadow-lg ring-1 ring-amber-400/50">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Home className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-sm font-semibold tabular-nums whitespace-nowrap">
                  Gazebo {selectedGazeboId}
                </span>
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="Tutup pilihan gazebo"
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onEnterSelectedGazebo(selectedGazeboId)}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
            >
              Masuk Gazebo
            </button>
          </div>
        )}
      </div>

      {/* Bottom collapsible unified control dock */}
      <div className="flex flex-col items-center px-2 pb-3 sm:px-4 sm:pb-5">
        <button
          type="button"
          onClick={onToggleControls}
          className="pointer-events-auto mb-1.5 flex h-8 items-center gap-1.5 rounded-lg bg-slate-950/78 px-3 text-xs font-medium text-slate-100 shadow-sm ring-1 ring-white/12 transition-colors hover:bg-slate-900"
          aria-expanded={controlsOpen}
        >
          {controlsOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Sembunyi Kawalan</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Tunjuk Kawalan</span>
            </>
          )}
        </button>

        <div
          className={`pointer-events-auto w-full max-w-[940px] rounded-xl bg-slate-950/84 p-2 text-white shadow-xl ring-1 ring-white/12 transition-all duration-200 ${
            controlsOpen
              ? 'translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-4 opacity-0 hidden'
          }`}
        >
          <div className="dock-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:justify-center sm:overflow-visible sm:pb-0">
            {/* Camera preset buttons */}
            {CAMERA_BUTTONS.map((btn) => {
              const isActive = activeCamera === btn.id && !autoRotate;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onSelectCamera(btn.id)}
                  className={`min-h-[40px] shrink-0 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-white/8 text-slate-100 hover:bg-white/16'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}

            {/* Auto-rotate toggle */}
            <button
              type="button"
              onClick={onToggleAutoRotate}
              aria-pressed={autoRotate}
              className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                autoRotate
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-white/8 text-slate-100 hover:bg-white/16'
              }`}
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Pusing Automatik</span>
            </button>

            <div className="mx-1 hidden h-6 w-px bg-white/15 sm:block" aria-hidden="true" />

            {/* Day / Evening lighting toggle */}
            <button
              type="button"
              onClick={onToggleLighting}
              className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-white/12 px-3 text-xs font-medium text-slate-100 transition-colors hover:bg-white/20 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              {lightingMode === 'day' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  <span>Siang</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-orange-300" />
                  <span>Petang</span>
                </>
              )}
            </button>

            {/* Show / Hide building labels toggle */}
            <button
              type="button"
              onClick={onToggleLabels}
              aria-pressed={showLabels}
              className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-white/12 px-3 text-xs font-medium text-slate-100 transition-colors hover:bg-white/20 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <Building2 className="h-3.5 w-3.5 text-slate-300" />
              {showLabels ? (
                <>
                  <span>Label</span>
                  <Eye className="h-3.5 w-3.5 text-slate-300" />
                </>
              ) : (
                <>
                  <span>Label</span>
                  <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                </>
              )}
            </button>
          </div>
          <p className="mt-1.5 hidden text-center text-[11px] text-slate-300 sm:block">
            Seret untuk pusing · Skrol atau cubit untuk zum · Dua jari untuk geser · Ketik gazebo untuk nombor
          </p>
        </div>
      </div>
    </div>
  );
};
