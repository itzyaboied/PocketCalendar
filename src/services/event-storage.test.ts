import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CalendarEvent } from '../domain/types';
import { eventStorage } from './event-storage';

const exam: CalendarEvent = {
  id: 'existing-id',
  title: 'Exam',
  date: '2026-11-03',
  time: '',
  course: 'Biology',
};
const classes = [{ name: 'Biology', color: '#147a67' }];

afterEach(() => vi.unstubAllGlobals());

describe('Chrome event and class persistence', () => {
  it('writes imported events and class colors together in one Chrome storage operation', async () => {
    const set = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('chrome', { storage: { local: { set } } });

    await eventStorage.save([exam], classes);

    expect(set).toHaveBeenCalledExactlyOnceWith({ events: [exam], classes });
  });

  it('keeps class metadata outside ordinary event writes', async () => {
    const set = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('chrome', { storage: { local: { set } } });

    await eventStorage.save([exam]);

    expect(set).toHaveBeenCalledExactlyOnceWith({ events: [exam] });
  });

  it('rejects invalid stored class data at the adapter boundary', async () => {
    const get = vi.fn().mockResolvedValue({
      classes: [{ name: 'Biology', color: 'invalid' }],
    });
    vi.stubGlobal('chrome', { storage: { local: { get } } });

    await expect(eventStorage.loadClasses?.()).rejects.toThrow('class color');
    expect(get).toHaveBeenCalledExactlyOnceWith('classes');
  });
});
