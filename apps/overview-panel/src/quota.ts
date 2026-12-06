/**
 * Spark plan quota headroom (D-002). Exact usage needs the Cloud Monitoring API; we estimate from our own
 * counts, which is accurate enough to warn early. Limits verified 2026-12-04 (docs/context/requirements.md).
 */
export const SPARK = {
  hostingTransferBytesPerDay: 360 * 1024 * 1024,
  hostingStorageBytes: 10 * 1024 ** 3,
  firestoreReadsPerDay: 50_000,
  firestoreWritesPerDay: 20_000,
  firestoreDeletesPerDay: 20_000,
  firestoreStorageBytes: 1024 ** 3,
} as const;

export interface QuotaInput {
  /** Peak daily pageviews in the window considered. */
  peakPageviews: number;
  /** Peak daily unique visits in the same window. */
  peakVisits: number;
  /** Peak daily analytics events of all types. */
  peakEvents: number;
  avgHtmlBytes: number;
  /** Total bytes of the scripts/styles/images a first-time visitor downloads. */
  assetBytes: number;
  /** Text docs read per pageview: page + global. */
  readsPerView?: number;
}

export interface QuotaItem {
  name: string;
  used: number;
  limit: number;
  share: number;
}

export function estimateQuota(q: QuotaInput): QuotaItem[] {
  const transfer = q.peakPageviews * q.avgHtmlBytes + q.peakVisits * q.assetBytes;
  const reads = q.peakPageviews * (q.readsPerView ?? 2);
  const writes = q.peakEvents;
  const item = (name: string, used: number, limit: number) => ({ name, used: Math.round(used), limit, share: used / limit });
  return [
    item('Hosting transfer / day', transfer, SPARK.hostingTransferBytesPerDay),
    item('Firestore reads / day', reads, SPARK.firestoreReadsPerDay),
    item('Firestore writes / day', writes, SPARK.firestoreWritesPerDay),
  ];
}
