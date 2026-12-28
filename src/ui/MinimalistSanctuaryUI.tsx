import React, { useState, useEffect } from 'react';
import { Volume2, VolumeX, Sun, Sunset, Sunrise, Moon, UserPlus, Eye, X, Check, Copy, Heart, MapPin, Map, Gauge } from 'lucide-react';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { TimeOfDay, CameraPerspective, QualityPreset } from '../types';
import { sanctuaryAudio } from '../audio/SanctuaryAudio';
import { RESTING_SPOTS } from '../sanctuary/RestingSpots';
import { SanctuaryMap } from './SanctuaryMap';
import { MobileJoystick } from './MobileJoystick';

export const MinimalistSanctuaryUI: React.FC = () => {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showSpotsModal, setShowSpotsModal] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [companionName, setCompanionName] = useState('Companion');

  const inviteGuest = useSanctuaryStore((state) => state.inviteGuest);
  const disconnectGuest = useSanctuaryStore((state) => state.disconnectGuest);
  const guest = useSanctuaryStore((state) => state.guest);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('join')) {
      inviteGuest('Companion');
    }
  }, [inviteGuest]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        setShowInviteModal(false);
        setShowSpotsModal(false);
        setShowMapModal((prev) => !prev);
      } else if (e.code === 'Escape') {
        setShowMapModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeRestingSpot = useSanctuaryStore((state) => state.activeRestingSpot);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const setTimeOfDay = useSanctuaryStore((state) => state.setTimeOfDay);

  const cameraMode = useSanctuaryStore((state) => state.cameraMode);
  const setCameraMode = useSanctuaryStore((state) => state.setCameraMode);

  const qualityPreset = useSanctuaryStore((state) => state.qualityPreset);
  const setQualityPreset = useSanctuaryStore((state) => state.setQualityPreset);

  const isAudioPlaying = useSanctuaryStore((state) => state.isAudioPlaying);
  const setAudioPlaying = useSanctuaryStore((state) => state.setAudioPlaying);

  const inviteCode = useSanctuaryStore((state) => state.inviteCode);
  const isInvitedGuestConnected = useSanctuaryStore((state) => state.isInvitedGuestConnected);

  const handleAudioToggle = () => {
    if (!isAudioPlaying) {
      sanctuaryAudio.start();
      sanctuaryAudio.setNight(timeOfDay === 'night' || timeOfDay === 'sunset');
      setAudioPlaying(true);
    } else {
      sanctuaryAudio.stop();
      setAudioPlaying(false);
    }
  };

  const handleTimeChange = (t: TimeOfDay) => {
    setTimeOfDay(t);
    sanctuaryAudio.setNight(t === 'night' || t === 'sunset');
  };

  const handleCopyInvite = () => {
    const inviteUrl = `${window.location.origin}/?join=${inviteCode}`;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const timePresets: { id: TimeOfDay; label: string; icon: React.ReactNode }[] = [
    { id: 'dawn', label: 'Dawn', icon: <Sunrise className="w-3.5 h-3.5" /> },
    { id: 'morning', label: 'Day', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'golden_hour', label: 'Golden Hour', icon: <Sun className="w-3.5 h-3.5 text-amber-400" /> },
    { id: 'sunset', label: 'Sunset', icon: <Sunset className="w-3.5 h-3.5 text-rose-400" /> },
    { id: 'night', label: 'Night', icon: <Moon className="w-3.5 h-3.5 text-indigo-300" /> },
  ];

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-10 flex flex-col justify-between p-5 md:p-8">
      {/* Top Header */}
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto bg-[#07110b]/60 backdrop-blur-xl border border-white/10 rounded-2xl px-5 py-3.5 shadow-2xl">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <h1 className="font-serif text-lg font-medium tracking-wider text-[#e6f2e8]">
              OUR LITTLE WORLD
            </h1>
          </div>
          <p className="text-xs text-[#9eb5a2] font-light tracking-wide mt-0.5">
            Personal Earth Sanctuary · Private Retreat
          </p>
        </div>

        {/* Top Right Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Audio Ambience Toggle */}
          <button
            onClick={handleAudioToggle}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium backdrop-blur-xl border transition-all ${
              isAudioPlaying
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-400/30 shadow-lg'
                : 'bg-[#07110b]/60 text-[#b5c7ba] border-white/10 hover:bg-white/5'
            }`}
          >
            {isAudioPlaying ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
            <span className="hidden sm:inline">{isAudioPlaying ? 'Breeze & Stream' : 'Muted'}</span>
          </button>

          {/* Time of Day Cycle */}
          <div className="flex bg-[#07110b]/60 p-1 rounded-xl backdrop-blur-xl border border-white/10">
            {timePresets.map((t) => (
              <button
                key={t.id}
                onClick={() => handleTimeChange(t.id)}
                className={`p-1.5 rounded-lg text-xs transition-all ${
                  timeOfDay === t.id
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-white/40 hover:text-white/80'
                }`}
                title={t.label}
              >
                {t.icon}
              </button>
            ))}
          </div>

          {/* Places to Relax for Two */}
          <button
            onClick={() => {
              setShowInviteModal(false);
              setShowMapModal(false);
              setShowSpotsModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium backdrop-blur-xl border border-rose-400/20 bg-rose-950/40 text-rose-200 hover:bg-rose-900/60 transition-all shadow-md"
            title="Romantic spots to relax with your partner"
          >
            <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400/30" />
            <span className="hidden sm:inline">Rest Spots</span>
          </button>

          {/* Interactive World Map (Key 'M') */}
          <button
            onClick={() => {
              setShowInviteModal(false);
              setShowSpotsModal(false);
              setShowMapModal((prev) => !prev);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium backdrop-blur-xl border transition-all shadow-md ${
              showMapModal
                ? 'bg-emerald-950/80 text-emerald-200 border-emerald-400/35'
                : 'bg-[#07110b]/60 text-[#b5c7ba] border-white/10 hover:bg-white/5'
            }`}
            title="World Map (Key 'M')"
          >
            <Map className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Map</span>
          </button>

          {/* Perspective Toggle (Key 'C') */}
          <button
            onClick={() => {
              const modes: CameraPerspective[] = ['third_person', 'first_person', 'panoramic'];
              const next = modes[(modes.indexOf(cameraMode) + 1) % modes.length];
              setCameraMode(next);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium backdrop-blur-xl border bg-[#07110b]/60 text-[#b5c7ba] border-white/10 hover:bg-white/5"
            title="Switch View (Key 'C')"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-400" />
            <span className="capitalize hidden md:inline">
              {cameraMode === 'first_person' ? 'First Person' : cameraMode === 'third_person' ? 'Third Person' : 'Panoramic'}
            </span>
          </button>

          {/* Graphics Quality Preset (Auto / High / Low) */}
          <button
            onClick={() => {
              const presets: QualityPreset[] = ['auto', 'high', 'low'];
              const next = presets[(presets.indexOf(qualityPreset) + 1) % presets.length];
              setQualityPreset(next);
            }}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium backdrop-blur-xl border bg-[#07110b]/60 text-[#b5c7ba] border-white/10 hover:bg-white/5"
            title="Graphics Quality (Auto / High / Low)"
          >
            <Gauge className="w-3.5 h-3.5 text-amber-300" />
            <span className="capitalize hidden lg:inline">{qualityPreset}</span>
          </button>

          {/* Invite Guest Button */}
          <button
            onClick={() => {
              setShowSpotsModal(false);
              setShowMapModal(false);
              setShowInviteModal(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium backdrop-blur-xl border border-emerald-500/30 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900/80 transition-all shadow-lg"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isInvitedGuestConnected && guest ? guest.name : 'Invite'}</span>
            {isInvitedGuestConnected && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
          </button>
        </div>
      </div>

      {/* Private Invite Modal */}
      {showMapModal && <SanctuaryMap onClose={() => setShowMapModal(false)} />}

      {showInviteModal && (
        <div className="pointer-events-auto self-center max-w-md w-full bg-[#07110b]/92 backdrop-blur-2xl border border-white/15 rounded-2xl p-6 shadow-2xl my-auto">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#e1eee3]">
                Invite Someone to Your Sanctuary
              </h3>
              <p className="text-xs text-[#8da592] mt-0.5">
                Share this private invitation so they can enter and walk with you.
              </p>
            </div>
            <button onClick={() => setShowInviteModal(false)} className="text-white/40 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#a8baa9] font-medium block mb-1.5">
                Private Sanctuary Code
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={inviteCode}
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm font-mono text-emerald-300 focus:outline-none"
                />
                <button
                  onClick={handleCopyInvite}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-medium transition-all shadow-md"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5 text-white" />}
                  <span>{copied ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#a8baa9] font-medium block mb-1.5">
                Companion Name
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={companionName}
                  onChange={(e) => setCompanionName(e.target.value)}
                  placeholder="Companion name..."
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-[#e6f2e8] focus:outline-none focus:border-emerald-400/50"
                />
                {!isInvitedGuestConnected ? (
                  <button
                    onClick={() => {
                      inviteGuest(companionName);
                      setShowInviteModal(false);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-medium transition-all shadow-md"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    <span>Join Sanctuary</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      disconnectGuest();
                      setShowInviteModal(false);
                    }}
                    className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white/90 rounded-xl text-xs font-medium transition-all"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>

            <p className="text-xs text-[#8ca391] leading-relaxed italic border-t border-white/5 pt-3">
              "A quiet natural world with no tasks or scoring. Just two people walking, sitting beside the water, and enjoying the mountains together."
            </p>
          </div>
        </div>
      )}

      {/* Romantic Resting Spots Modal */}
      {showSpotsModal && (
        <div
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto self-center max-w-md w-full max-h-[74vh] flex flex-col overflow-hidden bg-[#07110b]/94 backdrop-blur-2xl border border-rose-400/20 rounded-2xl p-6 shadow-2xl my-auto animate-fade-in"
        >
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-400 fill-rose-400/30" />
              <h3 className="font-serif text-base font-semibold text-[#f0e6e8]">
                Intimate Places to Relax
              </h3>
            </div>
            <button onClick={() => setShowSpotsModal(false)} className="text-white/40 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-[#9eb5a2] mb-3 shrink-0">
            Select a quiet place in the valley to sit, watch the reflections, and spend unhurried time together.
          </p>

          <div
            className="space-y-2.5 flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1.5"
            style={{ touchAction: 'pan-y' }}
          >
            {RESTING_SPOTS.map((spot) => (
              <button
                key={spot.id}
                onClick={() => {
                  setActiveRestingSpot(spot);
                  setShowSpotsModal(false);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                  activeRestingSpot?.id === spot.id
                    ? 'bg-rose-950/60 border-rose-400/50 shadow-md'
                    : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20'
                }`}
              >
                <MapPin className="w-4 h-4 text-amber-300 mt-0.5 shrink-0" />
                <div>
                  <h4 className="text-xs font-semibold text-[#f2ede4]">{spot.name}</h4>
                  <p className="text-[11px] text-[#a5b8ab] mt-0.5 leading-relaxed">{spot.description}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active Resting Spot Notification */}
      {activeRestingSpot && (
        <div className="pointer-events-auto self-center mt-auto mb-3 bg-[#07110b]/85 backdrop-blur-2xl border border-amber-400/30 rounded-2xl px-5 py-3 shadow-2xl flex items-center gap-4 text-xs text-[#e1ece3] animate-fade-in">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-400 fill-rose-400/40" />
            <span className="font-serif font-medium text-amber-200">{activeRestingSpot.name}</span>
          </div>
          <span className="text-white/20">|</span>
          <span className="text-[#a5c2ab] hidden sm:inline">Resting side-by-side</span>
          <button
            onClick={() => setActiveRestingSpot(null)}
            className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-medium transition-all"
          >
            Stand Up
          </button>
        </div>
      )}

      {/* Bottom Bar: Mobile Touch Cursor & Desktop Navigation Guide */}
      <div className="flex items-end justify-between">
        <div className="flex items-end gap-3">
          {!showMapModal && !showSpotsModal && !showInviteModal && <MobileJoystick />}
          <div className="hidden md:flex pointer-events-auto bg-[#07110b]/60 backdrop-blur-xl border border-white/10 rounded-xl px-4 py-2 text-xs text-[#a9c0ae] items-center gap-3">
            <span className="font-medium text-white/90">W/A/S/D</span> Walk
            <span className="text-white/20">·</span>
            <span className="font-medium text-white/90">Shift</span> Run
            <span className="text-white/20">·</span>
            <span className="font-medium text-white/90">C</span> Perspective
            <span className="text-white/20">·</span>
            <span className="font-medium text-white/90">Mouse</span> Look Around
          </div>
        </div>

        <div className="hidden lg:block text-right text-xs text-[#8ca391] font-light tracking-wide italic">
          "Nature does not hurry, yet everything is accomplished."
        </div>
      </div>
    </div>
  );
};
