import { useCallback, useEffect, useRef, useState } from 'react';
import { SanggarHud } from './components/SanggarHud';
import type { CameraPresetId, LightingMode, ProjectedLabel } from './scene/constants';
import { SanggarScene } from './scene/SanggarScene';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SanggarScene | null>(null);
  const blokNLabelRef = useRef<HTMLDivElement | null>(null);
  const dewanLabelRef = useRef<HTMLDivElement | null>(null);

  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('bird');
  const [autoRotate, setAutoRotate] = useState(false);
  const [lightingMode, setLightingMode] = useState<LightingMode>('day');
  const [showLabels, setShowLabels] = useState(true);
  const [selectedGazeboId, setSelectedGazeboId] = useState<number | null>(null);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateLabelsDom = useCallback((labels: ProjectedLabel[]) => {
    const map: Record<'blokN' | 'dewan', HTMLDivElement | null> = {
      blokN: blokNLabelRef.current,
      dewan: dewanLabelRef.current,
    };
    if (labels.length === 0) {
      if (map.blokN) map.blokN.style.visibility = 'hidden';
      if (map.dewan) map.dewan.style.visibility = 'hidden';
      return;
    }
    for (const lbl of labels) {
      const el = map[lbl.id];
      if (!el) continue;
      if (!lbl.visible) {
        el.style.visibility = 'hidden';
        continue;
      }
      el.style.visibility = 'visible';
      el.style.transform = `translate3d(${lbl.x.toFixed(1)}px, ${lbl.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let instance: SanggarScene | null = null;
    try {
      instance = new SanggarScene(container, {
        onSelectGazebo: (id) => setSelectedGazeboId(id),
        onUserCancelAutoRotate: () => setAutoRotate(false),
        onLabelsUpdate: updateLabelsDom,
        onContextLost: (lost) => setContextLost(lost),
        onError: (msg) => setErrorMsg(msg),
      });
      sceneRef.current = instance;
    } catch {
      setErrorMsg('Maaf, peranti ini tidak dapat memaparkan adegan 3D WebGL.');
    }

    return () => {
      sceneRef.current = null;
      instance?.dispose();
    };
  }, [updateLabelsDom]);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    setAutoRotate(false);
    setActiveCamera(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => {
      const next = !prev;
      sceneRef.current?.setAutoRotate(next);
      return next;
    });
  }, []);

  const handleToggleLighting = useCallback(() => {
    setLightingMode((prev) => {
      const next: LightingMode = prev === 'day' ? 'evening' : 'day';
      sceneRef.current?.setLightingMode(next);
      return next;
    });
  }, []);

  const handleToggleLabels = useCallback(() => {
    setShowLabels((prev) => {
      const next = !prev;
      sceneRef.current?.setShowLabels(next);
      return next;
    });
  }, []);

  const handleEnterSelectedGazebo = useCallback((id: number) => {
    setAutoRotate(false);
    setActiveCamera('inside');
    sceneRef.current?.enterGazebo(id);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedGazeboId(null);
    sceneRef.current?.setSelectedGazebo(null);
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#cce2f4]">
      {/* Dedicated isolated WebGL mount node */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {errorMsg && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/90 p-6 text-center text-white">
          <div className="max-w-sm rounded-xl bg-slate-800 p-6 ring-1 ring-white/10">
            <h2 className="text-base font-semibold">Paparan 3D Tidak Tersedia</h2>
            <p className="mt-2 text-sm text-slate-300">{errorMsg}</p>
          </div>
        </div>
      )}

      {contextLost && !errorMsg && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-6 text-center text-white">
          <div className="max-w-sm rounded-xl bg-slate-900 p-5 ring-1 ring-white/15">
            <p className="text-sm font-medium">
              Konteks grafik terganggu sebentar. Memulihkan paparan 3D...
            </p>
          </div>
        </div>
      )}

      <SanggarHud
        activeCamera={activeCamera}
        autoRotate={autoRotate}
        lightingMode={lightingMode}
        showLabels={showLabels}
        selectedGazeboId={selectedGazeboId}
        controlsOpen={controlsOpen}
        onSelectCamera={handleSelectCamera}
        onToggleAutoRotate={handleToggleAutoRotate}
        onToggleLighting={handleToggleLighting}
        onToggleLabels={handleToggleLabels}
        onEnterSelectedGazebo={handleEnterSelectedGazebo}
        onClearSelection={handleClearSelection}
        onToggleControls={() => setControlsOpen((o) => !o)}
        labelRefs={{ blokN: blokNLabelRef, dewan: dewanLabelRef }}
      />
    </main>
  );
}
