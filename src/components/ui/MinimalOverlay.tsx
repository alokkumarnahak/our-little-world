import React, { useState } from 'react';
import { Sliders, HelpCircle, X, Compass, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { AtmosphereControls } from './AtmosphereControls';
import { useWorldStore } from '../../store/worldStore';

export const MinimalOverlay: React.FC = () => {
  const [showAtmosphere, setShowAtmosphere] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  
  const localPlayer = useWorldStore((state) => state.localPlayer);
  const cameraMode = useWorldStore((state) => state.settings.cameraMode);
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);

  const posX = localPlayer.position[0].toFixed(1);
  const posZ = localPlayer.position[2].toFixed(1);
  const altY = localPlayer.position[1].toFixed(1);

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-10 flex flex-col justify-between p-5 md:p-8">
      {/* Top Header: Title & Subtitle */}
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto bg-[#09140f]/60 backdrop-blur-xl border border-white/10 rounded-2xl px-5 py-3.5 shadow-2xl shadow-black/40">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <h1 className="font-serif text-lg md:text-xl font-medium tracking-wider text-[#e6f2e8]">
              OUR LITTLE WORLD
            </h1>
          </div>
          <p className="text-xs text-[#9eb5a2] font-light tracking-wide mt-0.5">
            The Green Valley Sanctuary · Phase 1
          </p>
        </div>

        {/* Top Right Controls & Atmospheric Pill */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Coordinates & Altitude Indicator */}
          <div className="hidden sm:flex items-center gap-2 bg-[#09140f]/60 backdrop-blur-xl border border-white/10 rounded-xl px-3.5 py-2 text-[11px] font-mono text-[#a5c2ab]">
            <Compass className="w-3.5 h-3.5 text-emerald-400" />
            <span>X: {posX} · Z: {posZ}</span>
            <span className="text-white/20">|</span>
            <span>Alt: {altY}m</span>
          </div>

          {/* Atmosphere Button */}
          <button
            onClick={() => setShowAtmosphere(!showAtmosphere)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium backdrop-blur-xl border transition-all duration-300 shadow-lg ${
              showAtmosphere
                ? 'bg-emerald-950/90 text-amber-200 border-amber-300/30'
                : 'bg-[#09140f]/60 text-[#c8d9cc] border-white/10 hover:bg-[#12241b]/80'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="capitalize">{timeOfDay.replace('_', ' ')}</span>
            {showAtmosphere ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {/* Help Button */}
          <button
            onClick={() => setShowHelp(!showHelp)}
            className={`p-2 rounded-xl backdrop-blur-xl border transition-all shadow-lg ${
              showHelp
                ? 'bg-emerald-950/90 text-emerald-200 border-emerald-400/30'
                : 'bg-[#09140f]/60 text-[#c8d9cc] border-white/10 hover:bg-[#12241b]/80'
            }`}
            title="Navigation Guide"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Floating Atmosphere Panel */}
      {showAtmosphere && (
        <div className="pointer-events-auto self-end mt-3 w-80 bg-[#09140f]/85 backdrop-blur-2xl border border-white/10 rounded-2xl p-4 shadow-2xl shadow-black/60 transition-all">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/5">
            <span className="font-serif text-xs font-semibold tracking-wider text-[#d2e2d5] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> ATMOSPHERE & LIGHTING
            </span>
            <button
              onClick={() => setShowAtmosphere(false)}
              className="text-white/40 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <AtmosphereControls />
        </div>
      )}

      {/* Floating Help Modal */}
      {showHelp && (
        <div className="pointer-events-auto self-center max-w-sm w-full bg-[#09140f]/90 backdrop-blur-2xl border border-white/15 rounded-2xl p-5 shadow-2xl shadow-black/70 my-auto">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
            <h3 className="font-serif text-sm font-semibold tracking-wide text-[#e1eee3]">
              Exploring The Valley
            </h3>
            <button onClick={() => setShowHelp(false)} className="text-white/40 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2.5 text-xs text-[#b0c4b4]">
            <div className="flex items-center justify-between">
              <span className="font-mono bg-white/10 px-2 py-0.5 rounded text-white">W A S D</span>
              <span>Glide & walk through terrain</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono bg-white/10 px-2 py-0.5 rounded text-white">Shift</span>
              <span>Smooth sprint</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono bg-white/10 px-2 py-0.5 rounded text-white">Mouse Drag</span>
              <span>Look & orbit view</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono bg-white/10 px-2 py-0.5 rounded text-white">Mouse Scroll</span>
              <span>Zoom distance</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono bg-white/10 px-2 py-0.5 rounded text-white">Key 'C'</span>
              <span>Switch perspective</span>
            </div>
          </div>
          <p className="text-[11px] text-[#789680] mt-4 pt-3 border-t border-white/5 italic">
            "A peaceful sanctuary with no missions, quests, or scores. Just explore and spend time together."
          </p>
        </div>
      )}

      {/* Bottom Bar: Minimal Navigation Guidance */}
      <div className="flex items-end justify-between">
        <div className="pointer-events-auto bg-[#09140f]/60 backdrop-blur-xl border border-white/10 rounded-xl px-4 py-2 text-xs text-[#a9c0ae] flex items-center gap-3">
          <span className="font-medium text-white/90">W/A/S/D</span> Walk
          <span className="text-white/20">·</span>
          <span className="font-medium text-white/90">Shift</span> Run
          <span className="text-white/20">·</span>
          <span className="font-medium text-white/90">C</span> Switch Camera ({cameraMode === 'explore_walk' ? 'Third Person' : cameraMode === 'first_person' ? 'First Person' : 'Cinematic'})
          <span className="text-white/20">·</span>
          <span className="font-medium text-white/90">Mouse</span> Orbit & Look
        </div>

        {/* Peaceful quote */}
        <div className="hidden lg:block text-right text-xs text-[#8ca391] font-light tracking-wide italic">
          "Nature does not hurry, yet everything is accomplished."
        </div>
      </div>
    </div>
  );
};
