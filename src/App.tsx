import { WorldCanvas } from './world/WorldCanvas';
import { MinimalistSanctuaryUI } from './ui/MinimalistSanctuaryUI';

export function App() {
  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#07110b]">
      {/* 3D Earth Natural Sanctuary */}
      <WorldCanvas />

      {/* Minimalist, Unobtrusive Relaxation Interface */}
      <MinimalistSanctuaryUI />
    </main>
  );
}

export default App;
