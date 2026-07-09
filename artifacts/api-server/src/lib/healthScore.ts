export interface HealthScoreInputs {
  stockoutRatio: number; // 0..1 share of medicines at/below reorder point
  doctorAbsenceRate: number; // 0..1 share of rostered staff not checked in
  bedOverloadRatio: number; // 0..1 share of beds occupied (over safe threshold)
  diagnosticGapRatio: number; // 0..1 share of diagnostics unavailable
  footfallSurgeUnstaffed: number; // 0..1 surge-vs-staffing pressure
}

export interface HealthScoreResult {
  healthScore: number;
  reasonEn: string;
  reasonHi: string;
}

// Composite facility health score (0-100). Deterministic, rule-based --
// deliberately not a black-box ML model, so the reasoning stays auditable.
export function computeHealthScore(
  inputs: HealthScoreInputs,
): HealthScoreResult {
  const {
    stockoutRatio,
    doctorAbsenceRate,
    bedOverloadRatio,
    diagnosticGapRatio,
    footfallSurgeUnstaffed,
  } = inputs;

  const raw =
    100 -
    25 * stockoutRatio -
    20 * doctorAbsenceRate -
    20 * bedOverloadRatio -
    20 * diagnosticGapRatio -
    15 * footfallSurgeUnstaffed;

  const healthScore = Math.max(0, Math.min(100, Math.round(raw)));

  const contributors: { weight: number; en: string; hi: string }[] = [
    {
      weight: 25 * stockoutRatio,
      en: `${Math.round(stockoutRatio * 100)}% of medicines are at or below reorder point`,
      hi: `${Math.round(stockoutRatio * 100)}% दवाइयाँ पुनः-आदेश स्तर पर या उससे नीचे हैं`,
    },
    {
      weight: 20 * doctorAbsenceRate,
      en: `${Math.round(doctorAbsenceRate * 100)}% of rostered staff have not checked in`,
      hi: `${Math.round(doctorAbsenceRate * 100)}% रोस्टर्ड स्टाफ ने चेक-इन नहीं किया`,
    },
    {
      weight: 20 * bedOverloadRatio,
      en: `bed occupancy is at ${Math.round(bedOverloadRatio * 100)}%`,
      hi: `बेड अधिभोग ${Math.round(bedOverloadRatio * 100)}% है`,
    },
    {
      weight: 20 * diagnosticGapRatio,
      en: `${Math.round(diagnosticGapRatio * 100)}% of diagnostic tests are unavailable`,
      hi: `${Math.round(diagnosticGapRatio * 100)}% डायग्नोस्टिक जाँचें अनुपलब्ध हैं`,
    },
    {
      weight: 15 * footfallSurgeUnstaffed,
      en: `patient footfall is surging relative to available staff`,
      hi: `उपलब्ध स्टाफ की तुलना में मरीजों की संख्या बढ़ रही है`,
    },
  ];

  const topContributors = contributors
    .filter((c) => c.weight > 1)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2);

  if (topContributors.length === 0) {
    return {
      healthScore,
      reasonEn: "All monitored indicators are within healthy range today.",
      reasonHi: "आज सभी निगरानी किए गए संकेतक स्वस्थ सीमा में हैं।",
    };
  }

  return {
    healthScore,
    reasonEn: `Score reduced because ${topContributors.map((c) => c.en).join(" and ")}.`,
    reasonHi: `स्कोर कम है क्योंकि ${topContributors.map((c) => c.hi).join(" और ")}।`,
  };
}
