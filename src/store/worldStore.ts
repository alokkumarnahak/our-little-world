import { create } from 'zustand';
import { WorldState, TimeOfDay, WeatherType, CameraMode, PlayerTransform } from '../types';

export const useWorldStore = create<WorldState>((set) => ({
  settings: {
    timeOfDay: 'golden_hour',
    weather: 'clear',
    sunIntensity: 1.2,
    fogDensity: 0.0055,
    waterQuality: 'high',
    foliageDensity: 1.0,
    cameraMode: 'explore_walk',
    audioEnabled: false,
    audioVolume: 0.65,
  },
  localPlayer: {
    position: [0, 4.0, 15],
    rotation: [0, 0, 0],
    isMoving: false,
    isRunning: false,
  },
  remotePlayer: null,
  isInWorld: true,
  showControlsHelp: true,
  isSettingsOpen: false,

  setTimeOfDay: (timeOfDay: TimeOfDay) =>
    set((state) => ({
      settings: { ...state.settings, timeOfDay },
    })),

  setWeather: (weather: WeatherType) =>
    set((state) => ({
      settings: { ...state.settings, weather },
    })),

  setCameraMode: (cameraMode: CameraMode) =>
    set((state) => ({
      settings: { ...state.settings, cameraMode },
    })),

  setAudioEnabled: (audioEnabled: boolean) =>
    set((state) => ({
      settings: { ...state.settings, audioEnabled },
    })),

  toggleControlsHelp: () =>
    set((state) => ({ showControlsHelp: !state.showControlsHelp })),

  toggleSettings: () =>
    set((state) => ({ isSettingsOpen: !state.isSettingsOpen })),

  updateLocalPlayer: (transform: Partial<PlayerTransform>) =>
    set((state) => ({
      localPlayer: { ...state.localPlayer, ...transform },
    })),
}));
