import React, { useRef, useState } from 'react';
import type { Vec2 } from '../types/game';

interface VirtualJoystickProps {
  onVectorChange: (vec: Vec2) => void;
  sensitivity: number;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onVectorChange,
  sensitivity,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const anchorRef = useRef<Vec2 | null>(null);

  const [anchorPos, setAnchorPos] = useState<Vec2 | null>(null);
  const [knobPos, setKnobPos] = useState<Vec2>({ x: 0, y: 0 });

  const maxRadius = 46;

  const updateFromClient = (clientX: number, clientY: number) => {
    const anchor = anchorRef.current;
    if (!anchor) return;

    const dx = clientX - anchor.x;
    const dy = clientY - anchor.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 4) {
      setKnobPos({ x: 0, y: 0 });
      onVectorChange({ x: 0, y: 0 });
      return;
    }

    const clampedDist = Math.min(maxRadius, dist);
    const nx = dx / dist;
    const ny = dy / dist;
    setKnobPos({ x: nx * clampedDist, y: ny * clampedDist });

    const normMag = Math.min(1, (clampedDist / maxRadius) * sensitivity);
    onVectorChange({ x: nx * normMag, y: ny * normMag });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;

    const rect = zoneRef.current?.getBoundingClientRect();
    const localX = rect ? e.clientX - rect.left : e.clientX;
    const localY = rect ? e.clientY - rect.top : e.clientY;

    pointerIdRef.current = e.pointerId;
    anchorRef.current = { x: e.clientX, y: e.clientY };
    setAnchorPos({ x: localX, y: localY });
    setKnobPos({ x: 0, y: 0 });
    onVectorChange({ x: 0, y: 0 });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    pointerIdRef.current = null;
    anchorRef.current = null;
    setAnchorPos(null);
    setKnobPos({ x: 0, y: 0 });
    onVectorChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={zoneRef}
      className="joystick-touch-zone"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      aria-label="Touch Movement Area"
    >
      {!anchorPos && (
        <div className="joystick-hint">TOUCH &amp; DRAG ANYWHERE BELOW TO MOVE</div>
      )}

      {anchorPos && (
        <div
          className="virtual-joystick active"
          style={{
            left: `${anchorPos.x}px`,
            top: `${anchorPos.y}px`,
          }}
        >
          <div className="joystick-ring" />
          <div
            className="joystick-knob"
            style={{
              transform: `translate3d(${knobPos.x}px, ${knobPos.y}px, 0)`,
            }}
          />
        </div>
      )}
    </div>
  );
};
