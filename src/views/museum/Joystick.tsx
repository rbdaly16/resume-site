import { useRef, useState, type PointerEvent } from "react";

/** An on-screen thumbstick for touch screens. Writes -1…1 into `joy` while held. */
export function Joystick({ joy }: { joy: { x: number; y: number } }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const R = 44;

  const move = (e: PointerEvent) => {
    const rect = base.current!.getBoundingClientRect();
    let x = e.clientX - (rect.left + rect.width / 2);
    let y = e.clientY - (rect.top + rect.height / 2);
    const d = Math.hypot(x, y);
    if (d > R) [x, y] = [(x / d) * R, (y / d) * R];
    setKnob({ x, y });
    joy.x = x / R;
    joy.y = y / R;
  };
  const end = () => {
    setKnob({ x: 0, y: 0 });
    joy.x = 0;
    joy.y = 0;
  };

  return (
    <div
      ref={base}
      className="joystick"
      role="presentation"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => e.buttons && move(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
