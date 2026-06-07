import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';

export type ClockState = {
  deathDate: string | null;
  daysRemaining: number;
  totalDonations: number;
  totalDays: number;
};

export type Countdown = { d: number; h: number; m: number; s: number; dead: boolean };

function computeCountdown(deathDate: string | null): Countdown {
  if (!deathDate) return { d: 0, h: 0, m: 0, s: 0, dead: false };
  const ms = new Date(deathDate).getTime() - Date.now();
  if (ms <= 0) return { d: 0, h: 0, m: 0, s: 0, dead: true };
  const s = Math.floor(ms / 1000);
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
    dead: false,
  };
}

// Drives the death clock: (1) initial fetch, (2) realtime subscription to the
// `death-clock` channel so donations from anyone tick the number up live,
// (3) a 1s local timer so the display counts down without polling.
// See docs/agents/realtime.md.
export function useDeathClock() {
  const [clock, setClock] = useState<ClockState>({
    deathDate: null,
    daysRemaining: 0,
    totalDonations: 0,
    totalDays: 0,
  });
  const [countdown, setCountdown] = useState<Countdown>({ d: 0, h: 0, m: 0, s: 0, dead: false });
  // Flips true briefly when a donation extends the clock, for the tick-up highlight.
  const [justExtended, setJustExtended] = useState(false);
  const deathDateRef = useRef<string | null>(null);

  // Initial state.
  useEffect(() => {
    let active = true;
    api
      .get('/donations/clock')
      .then(({ data }) => {
        if (!active) return;
        deathDateRef.current = data.deathDate;
        setClock(data);
        setCountdown(computeCountdown(data.deathDate));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Realtime: someone donated -> death date jumps up for everyone.
  useEffect(() => {
    const channel = supabase
      .channel('death-clock')
      .on('broadcast', { event: 'death_extended' }, ({ payload }) => {
        const newDate = payload?.deathDate as string;
        if (!newDate) return;
        deathDateRef.current = newDate;
        setClock((c) => ({
          ...c,
          deathDate: newDate,
          totalDays: c.totalDays + (payload.daysAdded ?? 0),
        }));
        setCountdown(computeCountdown(newDate));
        setJustExtended(true);
        setTimeout(() => setJustExtended(false), 1500);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Local 1s tick.
  useEffect(() => {
    const id = setInterval(() => setCountdown(computeCountdown(deathDateRef.current)), 1000);
    return () => clearInterval(id);
  }, []);

  return { clock, countdown, justExtended };
}
