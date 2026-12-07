import { create } from 'zustand';
import { SanctuaryStore, TimeOfDay, WeatherType, CameraPerspective, RestingSpot } from '../types';

export const useSanctuaryStore = create<SanctuaryStore>((set) => ({
  timeOfDay: 'golden_hour',
  weather: 'clear',
  cameraMode: 'third_person',
  isAudioPlaying: false,
  activeRestingSpot: null,
  playerPosition: [0, 4.2, 18],
  playerYaw: 0,
  inviteCode: 'SANCTUARY-7749',
  isInvitedGuestConnected: false,
  guest: null,

  setTimeOfDay: (timeOfDay: TimeOfDay) => set({ timeOfDay }),
  setWeather: (weather: WeatherType) => set({ weather }),
  setCameraMode: (cameraMode: CameraPerspective) => set({ cameraMode }),
  setAudioPlaying: (isAudioPlaying: boolean) => set({ isAudioPlaying }),
  setActiveRestingSpot: (activeRestingSpot: RestingSpot | null) => set({ activeRestingSpot }),
  setPlayerTransform: (playerPosition: [number, number, number], playerYaw: number) =>
    set({ playerPosition, playerYaw }),

  generateInviteCode: () => {
    const code = 'WORLD-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    set({ inviteCode: code });
    return code;
  },
}));
