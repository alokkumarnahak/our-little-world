import { WorldCanvas } from './components/3d/WorldCanvas';
import { MinimalOverlay } from './components/ui/MinimalOverlay';

export function App() {
  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0a140e]">
      {/* 3D World Scene */}
      <WorldCanvas />

      {/* Nature-inspired Minimalist Glass Interface */}
      <MinimalOverlay />
    </main>
  );
}

export default App;
