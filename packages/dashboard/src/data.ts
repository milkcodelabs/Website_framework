import type { AnalyticsSource, DailyRollup } from '@wf/core';
import { daysBetween, rollupDay, utcDay } from '@wf/core';

/**
 * Loads one rollup per day for the last `days` days (including today).
 * Past days use stored rollups; days without one (today, or before the overview panel ran) are
 * aggregated from raw events in the browser.
 */
export async function loadDailyRollups(src: AnalyticsSource, days: number, now = new Date()): Promise<DailyRollup[]> {
  const to = utcDay(now);
  const fromDate = new Date(now);
  fromDate.setUTCDate(fromDate.getUTCDate() - (days - 1));
  const all = daysBetween(utcDay(fromDate), to);
  const stored = new Map((await src.getRollups(all[0]!, to)).map((r) => [r.day, r]));
  return Promise.all(
    all.map(async (d) => stored.get(d) ?? rollupDay(d, await src.getEvents(d))),
  );
}
