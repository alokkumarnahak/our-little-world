import React from 'react';
import { Sun, Moon, Sunrise, Sunset, CloudFog, CloudSun, Volume2, VolumeX, Eye } from 'lucide-react';
import { useWorldStore } from '../../store/worldStore';
import { TimeOfDay, CameraMode } from '../../types';
import { natureAudio } from '../../utils/natureAudio';

export const AtmosphereControls: React.FC = () => {
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);
  const setTimeOfDay = useWorldStore((state) => state.setTimeOfDay);

  const weather = useWorldStore((state) => state.settings.weather);
  const setWeather = useWorldStore((state) => state.setWeather);

  const cameraMode = useWorldStore((state) => state.settings.cameraMode);
  const setCameraMode = useWorldStore((state) => state.setCameraMode);

  const audioEnabled = useWorldStore((state) => state.settings.audioEnabled);
  const setAudioEnabled = useWorldStore((state) => state.setAudioEnabled);

  const handleAudioToggle = () => {
    if (!audioEnabled) {
      natureAudio.start();
      setAudioEnabled(true);
    } else {
      natureAudio.stop();
      setAudioEnabled(false);
    }
  };

  const times: { id: TimeOfDay; label: string; icon: React.ReactNode }[] = [
    { id: 'dawn', label: 'Dawn', icon: <Sunrise className="w-3.5 h-3.5" /> },
    { id: 'morning', label: 'Morning', icon: <CloudSun className="w-3.5 h-3.5" /> },
    { id: 'noon', label: 'Noon', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'golden_hour', label: 'Golden Hour', icon: <Sun className="w-3.5 h-3.5 text-amber-400" /> },
    { id: 'sunset', label: 'Sunset', icon: <Sunset className="w-3.5 h-3.5 text-rose-400" /> },
    { id: 'night', label: 'Night', icon: <Moon className="w-3.5 h-3.5 text-indigo-300" /> },
  ];

  const cameraModes: { id: CameraMode; label: string }[] = [
    { id: 'explore_walk', label: 'Ground Walk' },
    { id: 'first_person', label: 'First Person' },
    { id: 'cinematic_glide', label: 'Cinematic Orbit' },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Time of Day Row */}
      <div>
        <div className="text-[11px] uppercase tracking-widest text-[#a8b8aa] mb-1.5 font-medium flex items-center gap-1.5">
          <Sun className="w-3 h-3 text-amber-400" /> Atmospheric Lighting
        </div>
        <div className="grid grid-cols-3 gap-1.5 bg-[#0f1c14]/40 p-1 rounded-xl backdrop-blur-md border border-white/5">
          {times.map((t) => {
            const active = timeOfDay === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTimeOfDay(t.id)}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-all duration-300 ${
                  active
                    ? 'bg-emerald-950/80 text-amber-200 border border-amber-300/20 shadow-sm'
                    : 'text-[#c0cdc2]/75 hover:text-white hover:bg-white/5'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Weather Row & Camera Mode */}
      <div className="grid grid-cols-2 gap-2">
        {/* Weather */}
        <div>
          <div className="text-[11px] uppercase tracking-widest text-[#a8b8aa] mb-1.5 font-medium flex items-center gap-1.5">
            <CloudFog className="w-3 h-3 text-cyan-300" /> Weather
          </div>
          <div className="flex bg-[#0f1c14]/40 p-1 rounded-xl backdrop-blur-md border border-white/5">
            <button
              onClick={() => setWeather('clear')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                weather === 'clear'
                  ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-400/20'
                  : 'text-[#c0cdc2]/75 hover:text-white'
              }`}
            >
              Clear
            </button>
            <button
              onClick={() => setWeather('misty')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                weather === 'misty'
                  ? 'bg-emerald-950/80 text-cyan-200 border border-cyan-400/20'
                  : 'text-[#c0cdc2]/75 hover:text-white'
              }`}
            >
              Misty
            </button>
          </div>
        </div>

        {/* Ambient Sound */}
        <div>
          <div className="text-[11px] uppercase tracking-widest text-[#a8b8aa] mb-1.5 font-medium flex items-center gap-1.5">
            <Volume2 className="w-3 h-3 text-emerald-300" /> Ambience
          </div>
          <button
            onClick={handleAudioToggle}
            className={`w-full py-1.5 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition-all backdrop-blur-md border ${
              audioEnabled
                ? 'bg-emerald-900/40 text-emerald-300 border-emerald-500/30 shadow-sm'
                : 'bg-[#0f1c14]/40 text-[#a0ada2] border-white/5 hover:bg-white/5'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{audioEnabled ? 'Gentle Breeze & Birds' : 'Audio Muted'}</span>
          </button>
        </div>
      </div>

      {/* Camera Selection */}
      <div>
        <div className="text-[11px] uppercase tracking-widest text-[#a8b8aa] mb-1.5 font-medium flex items-center gap-1.5">
          <Eye className="w-3 h-3 text-emerald-400" /> Perspective (Key 'C')
        </div>
        <div className="grid grid-cols-3 gap-1 bg-[#0f1c14]/40 p-1 rounded-xl backdrop-blur-md border border-white/5">
          {cameraModes.map((m) => (
            <button
              key={m.id}
              onClick={() => setCameraMode(m.id)}
              className={`py-1.5 px-1 rounded-lg text-xs font-medium text-center transition-all ${
                cameraMode === m.id
                  ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-400/20 shadow-sm'
                  : 'text-[#c0cdc2]/75 hover:text-white hover:bg-white/5'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
