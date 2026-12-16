import { describe, expect, it } from 'vitest';
import { parseSched, joinSched, schedLabel, schedKey, effectiveDate, isOtherDay, dayLabel } from './schedule';

const T = '2026-12-16'; // miércoles

describe('schedule', () => {
  it('parsea fecha + hora y formatos viejos', () => {
    expect(parseSched('2026-12-17 21:30')).toEqual({ date: '2026-12-17', time: '21:30' });
    expect(parseSched('2026-12-17')).toEqual({ date: '2026-12-17', time: '' });
    expect(parseSched('21:30')).toEqual({ date: null, time: '21:30' });
    expect(parseSched('')).toEqual({ date: null, time: '' });
    expect(parseSched(null)).toEqual({ date: null, time: '' });
    expect(joinSched('2026-12-17', '21:30')).toBe('2026-12-17 21:30');
    expect(joinSched('', '21:30')).toBe('21:30');
  });
  it('etiqueta: hoy solo la hora, otro día con el día', () => {
    expect(dayLabel('2026-12-17')).toBe('Jueves 17');
    expect(schedLabel('2026-12-16 21:30', T)).toBe('21:30 hs');
    expect(schedLabel('21:30', T)).toBe('21:30 hs');
    expect(schedLabel('2026-12-17 21:30', T)).toBe('Jueves 17 · 21:30 hs');
    expect(schedLabel('2026-12-18', T)).toBe('Viernes 18');
    expect(schedLabel('', T)).toBe('');
    expect(schedLabel('a continuación', T)).toBe('a continuación');
  });
  it('ordena por fecha y hora; viejos y atrasados cuentan como hoy', () => {
    expect(effectiveDate('21:30', T)).toBe(T);
    expect(effectiveDate('2026-12-10 10:00', T)).toBe(T);
    expect(isOtherDay('2026-12-17 10:00', T)).toBe(true);
    expect(isOtherDay('10:00', T)).toBe(false);
    const list = ['2026-12-18 09:00', '', '2026-12-17 21:00', '21:30', '9:00', '2026-12-17 10:00'];
    expect([...list].sort((a, b) => schedKey(a, T).localeCompare(schedKey(b, T))))
      .toEqual(['9:00', '21:30', '', '2026-12-17 10:00', '2026-12-17 21:00', '2026-12-18 09:00']);
  });
});
