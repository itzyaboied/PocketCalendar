import { useRef, useState } from 'react';
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';

/** Pointer travel before a press becomes a drag, so taps and clicks still work. */
const DRAG_THRESHOLD = 6;
/** A flick faster than this (px/ms) decides the direction regardless of distance. */
const FLICK_SPEED = 0.35;

const INTERACTIVE =
  'input, textarea, select, button, a, label, [contenteditable], [role="menu"]';

interface DragState {
  pointerId: number;
  origin: 'grip' | 'panel';
  startX: number;
  startY: number;
  startProgress: number;
  width: number;
  moved: boolean;
  progress: number;
  lastX: number;
  lastTime: number;
  speed: number;
}

interface EditorDrawerProps {
  open: boolean;
  panelId: string;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * A side drawer pulled in from the right edge: drag left to open, right to
 * close. The grip also responds to click, Enter/Space, and arrow keys.
 */
export function EditorDrawer({
  open,
  panelId,
  onOpenChange,
  children,
}: EditorDrawerProps) {
  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const drag = useRef<DragState | null>(null);
  // Browsers may or may not fire a click after a drag; ignore one if they do.
  const lastDragEnd = useRef(-Infinity);
  const panel = useRef<HTMLDivElement>(null);
  const progress = dragProgress ?? (open ? 1 : 0);

  function begin(
    event: ReactPointerEvent<HTMLElement>,
    origin: DragState['origin'],
  ) {
    if (event.button !== 0 || drag.current) return;
    if (origin === 'panel') {
      if (!open) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(INTERACTIVE)) return;
    }
    drag.current = {
      pointerId: event.pointerId,
      origin,
      startX: event.clientX,
      startY: event.clientY,
      startProgress: open ? 1 : 0,
      // The panel width varies (narrow screens overlay), so measure it.
      width: panel.current?.getBoundingClientRect().width || 270,
      moved: false,
      progress: open ? 1 : 0,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      speed: 0,
    };
    // The grip is narrow; a fast drag would leave it before the first move.
    if (origin === 'grip')
      event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: ReactPointerEvent<HTMLElement>) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = state.startX - event.clientX;
    if (!state.moved) {
      const dy = Math.abs(event.clientY - state.startY);
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      // Mostly-vertical movement is a scroll or text selection, not a swipe.
      if (dy > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      state.moved = true;
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      window.getSelection()?.removeAllRanges();
    }
    event.preventDefault();
    const elapsed = event.timeStamp - state.lastTime;
    if (elapsed > 0) state.speed = (state.lastX - event.clientX) / elapsed;
    state.lastX = event.clientX;
    state.lastTime = event.timeStamp;
    state.progress = clamp(state.startProgress + dx / state.width);
    setDragProgress(state.progress);
  }

  function end(event: ReactPointerEvent<HTMLElement>, cancelled = false) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!state.moved) return;
    lastDragEnd.current = event.timeStamp;
    setDragProgress(null);
    if (cancelled) return;
    const next =
      Math.abs(state.speed) > FLICK_SPEED
        ? state.speed > 0
        : state.progress > 0.5;
    if (next !== open) onOpenChange(next);
  }

  function handleKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowLeft' && !open) {
      event.preventDefault();
      onOpenChange(true);
    } else if (event.key === 'ArrowRight' && open) {
      event.preventDefault();
      onOpenChange(false);
    }
  }

  return (
    <div
      className="editor-drawer"
      data-open={open}
      data-dragging={dragProgress !== null || undefined}
      style={{ '--drawer-progress': progress } as CSSProperties}
    >
      <button
        type="button"
        className="editor-drawer-grip"
        aria-label="Event panel"
        aria-controls={panelId}
        aria-expanded={open}
        aria-keyshortcuts="ArrowLeft ArrowRight"
        title={
          open
            ? 'Drag right to close the event panel'
            : 'Drag left to open the event panel'
        }
        onPointerDown={(event) => begin(event, 'grip')}
        onPointerMove={move}
        onPointerUp={(event) => end(event)}
        onPointerCancel={(event) => end(event, true)}
        onKeyDown={handleKeys}
        onClick={(event) => {
          if (event.timeStamp - lastDragEnd.current < 400) return;
          onOpenChange(!open);
        }}
      >
        <span className="editor-drawer-handle" aria-hidden="true" />
      </button>
      <div
        className="editor-drawer-clip"
        onPointerDown={(event) => begin(event, 'panel')}
        onPointerMove={move}
        onPointerUp={(event) => end(event)}
        onPointerCancel={(event) => end(event, true)}
      >
        <div className="editor-drawer-panel" ref={panel} inert={!open}>
          {children}
        </div>
      </div>
    </div>
  );
}
