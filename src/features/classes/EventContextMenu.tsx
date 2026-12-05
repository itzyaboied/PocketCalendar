import { useId, useLayoutEffect, useRef } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { CalendarEvent } from '../../domain/types';
import { useLabels } from '../../hooks/useLabels';

export type ClassEventAction =
  | 'change-class'
  | 'move-date'
  | 'postpone-week'
  | 'duplicate'
  | 'show-in-calendar'
  | 'copy-details'
  | 'make-all-day'
  | 'edit'
  | 'delete';

interface EventContextMenuProps {
  event: CalendarEvent;
  anchor: { x: number; y: number };
  returnFocus: HTMLElement | null;
  disabled: boolean;
  onAction: (action: ClassEventAction) => void;
  onClose: () => void;
}

const supportsFocusGroup =
  typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype;
const supportsPopover =
  typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;

export function EventContextMenu({
  event,
  anchor,
  returnFocus,
  disabled,
  onAction,
  onClose,
}: EventContextMenuProps) {
  const labels = useLabels();
  const id = useId();
  const anchorName = `--event-menu-${id.replace(/[^a-z0-9-]/gi, '')}`;
  const menu = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const actions: { id: ClassEventAction; label: string }[] = [
    { id: 'change-class', label: `${labels.changeClass}…` },
    { id: 'move-date', label: 'Move to date…' },
    { id: 'postpone-week', label: 'Postpone 1 week' },
    ...(event.time
      ? [{ id: 'make-all-day' as const, label: 'Make all-day' }]
      : []),
    { id: 'duplicate', label: 'Duplicate event' },
    { id: 'show-in-calendar', label: 'Show in calendar' },
    { id: 'copy-details', label: 'Copy details' },
    { id: 'edit', label: 'Edit event…' },
    { id: 'delete', label: 'Delete event' },
  ];

  function close(restoreFocus: boolean) {
    if (closing.current) return;
    closing.current = true;
    // Restore before invoking an action: its dialog owns focus after this.
    if (restoreFocus && returnFocus?.isConnected) {
      returnFocus.focus({ preventScroll: true });
    }
    const element = menu.current;
    if (element && supportsPopover && element.matches(':popover-open')) {
      element.hidePopover();
    }
    onClose();
  }

  function focusItem(button: HTMLButtonElement) {
    if (!supportsFocusGroup) {
      menu.current
        ?.querySelectorAll<HTMLButtonElement>('button')
        .forEach((item) => {
          item.tabIndex = item === button ? 0 : -1;
        });
    }
    button.focus({ preventScroll: true });
  }

  function handleKeys(keyEvent: KeyboardEvent<HTMLDivElement>) {
    if (keyEvent.key === 'Escape') {
      keyEvent.preventDefault();
      keyEvent.stopPropagation();
      close(true);
      return;
    }
    if (keyEvent.key === 'Tab') {
      // Leave the composite menu in one step, continuing from its trigger.
      close(true);
      return;
    }
    if (supportsFocusGroup) return;
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(keyEvent.key)) return;
    const items = [
      ...(menu.current?.querySelectorAll<HTMLButtonElement>(
        'button:not(:disabled)',
      ) ?? []),
    ];
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      keyEvent.key === 'Home'
        ? 0
        : keyEvent.key === 'End'
          ? items.length - 1
          : (Math.max(current, 0) +
              (keyEvent.key === 'ArrowUp' ? -1 : 1) +
              items.length) %
            items.length;
    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    const target = items[next];
    if (target) focusItem(target);
  }

  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    let disposed = false;
    closing.current = false;

    function positionMenu() {
      if (!element) return;
      const gutter = 8;
      const bounds = element.getBoundingClientRect();
      const right = window.innerWidth - gutter;
      const bottom = window.innerHeight - gutter;
      const left = Math.max(
        gutter,
        Math.min(
          anchor.x + bounds.width <= right ? anchor.x : anchor.x - bounds.width,
          right - bounds.width,
        ),
      );
      const top = Math.max(
        gutter,
        Math.min(
          anchor.y + bounds.height <= bottom
            ? anchor.y
            : anchor.y - bounds.height,
          bottom - bounds.height,
        ),
      );
      element.style.setProperty('--event-menu-left', `${left}px`);
      element.style.setProperty('--event-menu-top', `${top}px`);
      // Older Chrome lacks position-area. Native anchors can also run out of
      // room on both sides of a context point; clamp that case rather than clip.
      const supportsAnchor =
        typeof CSS !== 'undefined' &&
        CSS.supports('position-area', 'block-end');
      element.toggleAttribute(
        'data-clamped',
        !supportsAnchor ||
          bounds.left < gutter ||
          bounds.top < gutter ||
          bounds.right > right ||
          bounds.bottom > bottom,
      );
    }

    function enterMenu() {
      positionMenu();
      const first = element?.querySelector<HTMLButtonElement>(
        'button:not(:disabled)',
      );
      if (first) {
        first.tabIndex = 0;
        first.focus({ preventScroll: true });
      }
    }

    function handleToggle(toggleEvent: ToggleEvent) {
      if (disposed) return;
      if (toggleEvent.newState === 'open') enterMenu();
      else if (!closing.current) {
        closing.current = true;
        onClose();
      }
    }

    function outsidePointer(pointerEvent: PointerEvent) {
      if (
        pointerEvent.target instanceof Node &&
        !element?.contains(pointerEvent.target) &&
        !returnFocus?.contains(pointerEvent.target)
      ) {
        closing.current = true;
        if (supportsPopover && element?.matches(':popover-open'))
          element.hidePopover();
        onClose();
      }
    }

    function outsideFocus(focusEvent: FocusEvent) {
      if (
        focusEvent.target instanceof Node &&
        !element?.contains(focusEvent.target) &&
        !returnFocus?.contains(focusEvent.target)
      ) {
        closing.current = true;
        if (supportsPopover && element?.matches(':popover-open'))
          element.hidePopover();
        onClose();
      }
    }

    function outsideScroll(scrollEvent: Event) {
      if (
        scrollEvent.target instanceof Node &&
        !element?.contains(scrollEvent.target)
      ) {
        closing.current = true;
        if (supportsPopover && element?.matches(':popover-open'))
          element.hidePopover();
        onClose();
      }
    }

    element.addEventListener('toggle', handleToggle);
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    if (supportsPopover) {
      element.showPopover(returnFocus ? { source: returnFocus } : undefined);
      positionMenu();
    } else {
      // The extension targets Chrome 125+, but this fixed-position fallback
      // keeps previews and older embedded browsers usable without remote code.
      enterMenu();
    }
    document.addEventListener('pointerdown', outsidePointer, true);
    document.addEventListener('focusin', outsideFocus);
    document.addEventListener('scroll', outsideScroll, true);
    window.addEventListener('resize', positionMenu);

    return () => {
      disposed = true;
      element.removeEventListener('toggle', handleToggle);
      document.removeEventListener('pointerdown', outsidePointer, true);
      document.removeEventListener('focusin', outsideFocus);
      document.removeEventListener('scroll', outsideScroll, true);
      window.removeEventListener('resize', positionMenu);
      if (supportsPopover && element.matches(':popover-open'))
        element.hidePopover();
    };
  }, [anchor.x, anchor.y, returnFocus, event.id, onClose]);

  return createPortal(
    <>
      <span
        className="event-menu-anchor"
        aria-hidden="true"
        style={{ anchorName, left: anchor.x, top: anchor.y }}
      />
      <div
        ref={menu}
        className="event-context-popover"
        popover={supportsPopover ? 'auto' : undefined}
        style={{ '--event-menu-anchor': anchorName } as CSSProperties}
      >
        <div
          className="event-context-menu"
          {...{ focusgroup: 'menu nomemory' }}
          role="menu"
          aria-label={`Actions for ${event.title}`}
          onKeyDown={handleKeys}
        >
          {actions.map((action, index) => (
            <button
              key={action.id}
              type="button"
              role="menuitem"
              tabIndex={supportsFocusGroup ? undefined : index === 0 ? 0 : -1}
              disabled={disabled}
              className={
                action.id === 'delete' ? 'event-menu-delete' : undefined
              }
              onPointerMove={(pointerEvent) => {
                if (!disabled) focusItem(pointerEvent.currentTarget);
              }}
              onClick={() => {
                if (disabled) return;
                close(true);
                onAction(action.id);
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </>,
    document.body,
  );
}
