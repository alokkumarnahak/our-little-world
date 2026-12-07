import React, { useEffect, useRef, useState } from 'react';
import { Footprints } from 'lucide-react';
import { useSanctuaryStore } from '../store/sanctuaryStore';

const MAX_RADIUS = 36;

export const MobileJoystick: React.FC = () => {
  const setMobileMoveInput = useSanctuaryStore((s) => s.setMobileMoveInput);
  const [isMobileView, setIsMobileView] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [isActive, setIsActive] = useState(false);
  const [sprintLocked, setSprintLocked] = useState(false);

  const padRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const sprintRef = useRef(false);

  useEffect(() => {
    const checkMobile = () => {
      const hasTouch =
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches;
      setIsMobileView(hasTouch || window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    sprintRef.current = sprintLocked;
  }, [sprintLocked]);

  useEffect(() => {
    return () => {
      setMobileMoveInput({ x: 0, y: 0, run: false });
    };
  }, [setMobileMoveInput]);

  if (!isMobileView) return null;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }

    setKnobOffset({ x: dx, y: dy });

    const normX = dx / MAX_RADIUS;
    const normY = -dy / MAX_RADIUS; // up on screen = forward (+1)
    const mag = Math.min(1, dist / MAX_RADIUS);
    setMobileMoveInput({
      x: normX,
      y: normY,
      run: sprintRef.current || mag > 0.92,
    });
  };

  const resetStick = () => {
    activePointerId.current = null;
    setIsActive(false);
    setKnobOffset({ x: 0, y: 0 });
    setMobileMoveInput({ x: 0, y: 0, run: sprintRef.current });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsActive(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetStick();
  };

  return (
    <div
      data-testid="mobile-joystick-container"
      className="pointer-events-auto flex items-end gap-3 select-none"
    >
      {/* Circular Virtual Thumbstick Pad */}
      <div
        ref={padRef}
        data-testid="mobile-joystick-pad"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'none' }}
        className={`relative w-28 h-28 rounded-full backdrop-blur-xl border transition-colors flex items-center justify-center shadow-2xl ${
          isActive
            ? 'bg-[#07110b]/75 border-emerald-400/50'
            : 'bg-[#07110b]/55 border-white/15'
        }`}
        aria-label="Mobile movement joystick"
      >
        {/* Subtle Directional Ticks */}
        <span className="absolute top-2 text-[9px] text-white/35 font-medium pointer-events-none">▲</span>
        <span className="absolute bottom-2 text-[9px] text-white/35 font-medium pointer-events-none">▼</span>
        <span className="absolute left-2.5 text-[9px] text-white/35 font-medium pointer-events-none">◀</span>
        <span className="absolute right-2.5 text-[9px] text-white/35 font-medium pointer-events-none">▶</span>

        {/* Inner Ring */}
        <div className="w-16 h-16 rounded-full border border-white/10 pointer-events-none" />

        {/* Movable Thumb Knob */}
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className={`absolute w-11 h-11 rounded-full border shadow-lg pointer-events-none transition-shadow ${
            isActive
              ? 'bg-emerald-400/35 border-emerald-300/80 shadow-emerald-500/25'
              : 'bg-white/20 border-white/35'
          }`}
        />
      </div>

      {/* Run / Walk Toggle */}
      <button
        type="button"
        onClick={() => setSprintLocked((prev) => !prev)}
        className={`mb-2 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium backdrop-blur-xl border transition-all shadow-lg ${
          sprintLocked
            ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-200'
            : 'bg-[#07110b]/55 border-white/15 text-[#b5c7ba]'
        }`}
        title="Toggle Sprint"
      >
        <Footprints className="w-3.5 h-3.5" />
        <span>{sprintLocked ? 'Running' : 'Walk'}</span>
      </button>
    </div>
  );
};
