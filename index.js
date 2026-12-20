#!/usr/bin/env node
'use strict';

const crypto = require('node:crypto');

const SERVER_INFO = {
  name: 'voidpulse-mcp',
  version: '1.0.0',
};
const PROTOCOL_VERSION = '2024-11-05';

// ============================================================================
// 1. Astronomical & Chronobiology Engine (True Solar Time + 24 Solar Terms)
// ============================================================================

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

const SOLAR_TERMS = [
  { deg: 0, zh: '春分', en: 'Chunfen (Vernal Equinox)', pacing: 'Equilibrium Reset: balance outward execution with recovery; audit quarterly commitments at the 50/50 day-night hinge.' },
  { deg: 15, zh: '清明', en: 'Qingming (Pure Brightness)', pacing: 'Clarity Sprint: prune stale workflows and clear operational backlog while ambient light expands.' },
  { deg: 30, zh: '谷雨', en: 'Guyu (Grain Rain)', pacing: 'Deep Seeding: invest in foundational tooling, documentation, and habits that compound over the next two quarters.' },
  { deg: 45, zh: '立夏', en: 'Lixia (Start of Summer)', pacing: 'Thermal Ramp-Up: shift toward higher-throughput delivery while guarding sleep onset against longer daylight.' },
  { deg: 60, zh: '小满', en: 'Xiaoman (Grain Buds)', pacing: 'Xiaoman 80% Capacity Rule (小满未满): cap active commitments at 80% capacity and preserve a 20% cognitive buffer before peak summer load.' },
  { deg: 75, zh: '芒种', en: 'Mangzhong (Grain in Ear)', pacing: 'Focused Harvest & Pivot: ship in-flight milestones cleanly before mid-year inflection; avoid starting unvetted side quests.' },
  { deg: 90, zh: '夏至', en: 'Xiazhi (Summer Solstice)', pacing: 'Solstice Inflection: peak daylight marks the start of yin-recovery; introduce structured midday decompression.' },
  { deg: 105, zh: '小暑', en: 'Xiaoshu (Minor Heat)', pacing: 'Thermal Pacing: front-load deep analytical work into early True Solar morning hours; keep afternoons light.' },
  { deg: 120, zh: '大暑', en: 'Dashu (Major Heat)', pacing: 'Load Shedding: defer non-critical friction, hydrate circadian anchors, and protect recovery bandwidth.' },
  { deg: 135, zh: '立秋', en: 'Liqiu (Start of Autumn)', pacing: 'Consolidation Phase: transition from expansion to refinement, tightening scope and measuring unit ROI.' },
  { deg: 150, zh: '处暑', en: 'Chushu (End of Heat)', pacing: 'Cooling Transition: normalize evening wind-down routines as diurnal temperature variance widens.' },
  { deg: 165, zh: '白露', en: 'Bailu (White Dew)', pacing: 'Boundary Hygiene: reinforce sleep regularity and eliminate late-night blue-light and decision fatigue.' },
  { deg: 180, zh: '秋分', en: 'Qiufen (Autumnal Equinox)', pacing: 'Equilibrium Audit: benchmark year-to-date output and trim low-leverage commitments ahead of Q4.' },
  { deg: 195, zh: '寒露', en: 'Hanlu (Cold Dew)', pacing: 'Deep Work Compression: channel sharper autumn focus into high-rigor architecture and synthesis.' },
  { deg: 210, zh: '霜降', en: 'Shuangjiang (Frost Descent)', pacing: 'Reserve Building: lock in stable systems and insulate critical routines against winter energy dip.' },
  { deg: 225, zh: '立冬', en: 'Lidong (Start of Winter)', pacing: 'Storage Mode: prioritize high-margin deliberate work over noisy outward expansion; increase sleep budget by 30 min.' },
  { deg: 240, zh: '小雪', en: 'Xiaoxue (Minor Snow)', pacing: 'Quiet Synthesis: favor reading, post-mortems, and internal system design over high-variance launches.' },
  { deg: 255, zh: '大雪', en: 'Daxue (Major Snow)', pacing: 'Core Conservation: protect baseline metabolic and cognitive reserves; batch external meetings.' },
  { deg: 270, zh: '冬至', en: 'Dongzhi (Winter Solstice)', pacing: 'Nadir & Renewal: honor the longest night with minimum-viable obligations while drafting next-cycle architecture.' },
  { deg: 285, zh: '小寒', en: 'Xiaohan (Minor Cold)', pacing: 'Coiled Potential: keep execution steady and incremental while stress-testing annual plans quietly.' },
  { deg: 300, zh: '大寒', en: 'Dahan (Major Cold)', pacing: 'Pre-Spring Staging: finalize annual teardown, clear technical debt, and prepare Q1 launch readiness.' },
  { deg: 315, zh: '立春', en: 'Lichun (Start of Spring)', pacing: 'Cycle Ignition: initiate pilot experiments with small feedback loops rather than premature over-commitment.' },
  { deg: 330, zh: '雨水', en: 'Yushui (Rain Water)', pacing: 'Adaptive Flow: unblock cross-team dependencies and keep schedules modular for fast iteration.' },
  { deg: 345, zh: '惊蛰', en: 'Jingzhe (Awakening of Insects)', pacing: 'Momentum Unlock: step up cadence decisively while maintaining morning sunlight alignment.' },
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function parseDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD.');
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error(`Invalid calendar date: ${dateStr}`);
  }
  return { y, m, d };
}

function parseTime(timeStr) {
  if (typeof timeStr !== 'string' || !/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr)) {
    throw new Error('Invalid time format. Expected HH:MM.');
  }
  const parts = timeStr.split(':').map(Number);
  const hh = parts[0];
  const mm = parts[1];
  const ss = parts[2] || 0;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) {
    throw new Error(`Out-of-range time: ${timeStr}`);
  }
  return { hh, mm, ss };
}

function dayOfYear(y, m, d) {
  const start = Date.UTC(y, 0, 1);
  const curr = Date.UTC(y, m - 1, d);
  return Math.floor((curr - start) / 86400000) + 1;
}

function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function toJulianDayUTC(utcMs) {
  return utcMs / 86400000 + 2440587.5;
}

function fromJulianDayUTC(jd) {
  return new Date(Math.round((jd - 2440587.5) * 86400000));
}

function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

/**
 * NOAA / Astronomical Almanac apparent solar ecliptic longitude (deg, accurate ~0.01°).
 */
function solarEclipticLongitude(jd) {
  const n = jd - 2451545.0;
  const L = normalizeDeg(280.460 + 0.9856474 * n);
  const g = normalizeDeg(357.528 + 0.9856003 * n) * RAD;
  const lambda = L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g);
  return normalizeDeg(lambda);
}

/**
 * Find UTC Date when solar ecliptic longitude equals targetDeg near approxJd.
 */
function solveSolarTermJd(approxJd, targetDeg) {
  let jd = approxJd;
  for (let i = 0; i < 12; i++) {
    const lon = solarEclipticLongitude(jd);
    let diff = targetDeg - lon;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) < 1e-6) break;
    jd += diff / 0.9856;
  }
  return jd;
}

/**
 * Compute NOAA harmonic Equation of Time in minutes (accurate within < 0.5 min).
 */
function computeEquationOfTimeMinutes(y, m, d, hh, mm, ss) {
  const doy = dayOfYear(y, m, d);
  const daysInYear = isLeapYear(y) ? 366 : 365;
  const hourDecimal = hh + mm / 60 + ss / 3600;
  const gamma = ((2 * Math.PI) / daysInYear) * (doy - 1 + (hourDecimal - 12) / 24);
  return (
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma))
  );
}

function getSolarTermSnapshot(utcMs) {
  const jd = toJulianDayUTC(utcMs);
  const lon = solarEclipticLongitude(jd);
  const idx = Math.floor(lon / 15) % 24;
  const nextIdx = (idx + 1) % 24;
  const currentTerm = SOLAR_TERMS[idx];
  const nextTerm = SOLAR_TERMS[nextIdx];

  const degIntoCurrent = lon - currentTerm.deg;
  const degToNext = (nextTerm.deg - lon + 360) % 360;

  const currentJd = solveSolarTermJd(jd - degIntoCurrent / 0.9856, currentTerm.deg);
  const nextJd = solveSolarTermJd(jd + degToNext / 0.9856, nextTerm.deg);

  return {
    solarLongitudeDeg: Number(lon.toFixed(2)),
    currentTerm: {
      ...currentTerm,
      exactUtc: fromJulianDayUTC(currentJd).toISOString().replace('.000Z', 'Z'),
    },
    nextTerm: {
      ...nextTerm,
      exactUtc: fromJulianDayUTC(nextJd).toISOString().replace('.000Z', 'Z'),
      daysRemaining: Number((nextJd - jd).toFixed(2)),
    },
  };
}

function computeTrueSolarTime({ date, time, longitude, utcOffset, city }) {
  const { y, m, d } = parseDate(date);
  const { hh, mm, ss } = parseTime(time);
  if (typeof longitude !== 'number' || Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('longitude must be a number between -180 and 180.');
  }
  if (typeof utcOffset !== 'number' || Number.isNaN(utcOffset) || utcOffset < -12 || utcOffset > 14) {
    throw new Error('utcOffset must be a number between -12 and 14.');
  }

  const meridianOffsetMin = (longitude - utcOffset * 15) * 4;
  const equationOfTimeMin = computeEquationOfTimeMinutes(y, m, d, hh, mm, ss);
  const totalCorrectionMin = meridianOffsetMin + equationOfTimeMin;

  const localClockMs = Date.UTC(y, m - 1, d, hh, mm, ss);
  const utcMs = localClockMs - utcOffset * 3600000;
  const trueSolarMs = localClockMs + Math.round(totalCorrectionMin * 60000);
  const tstDate = new Date(trueSolarMs);

  const tstDateStr = `${tstDate.getUTCFullYear()}-${pad2(tstDate.getUTCMonth() + 1)}-${pad2(tstDate.getUTCDate())}`;
  const tstTimeStr = `${pad2(tstDate.getUTCHours())}:${pad2(tstDate.getUTCMinutes())}:${pad2(tstDate.getUTCSeconds())}`;

  const instantSnapshot = getSolarTermSnapshot(utcMs);
  // Also provide 2027 Eastern 24 Solar Term reference projected onto 2027 at same calendar month/day
  const utc2027Ms = Date.UTC(2027, m - 1, d, hh, mm, ss) - utcOffset * 3600000;
  const solar2027Snapshot = y === 2027 ? instantSnapshot : getSolarTermSnapshot(utc2027Ms);

  return {
    location: {
      city: city || null,
      longitude,
      utcOffset,
      standardMeridianDeg: utcOffset * 15,
    },
    clockTime: `${date} ${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`,
    trueSolarTime: `${tstDateStr} ${tstTimeStr}`,
    offsetsMinutes: {
      meridianOffset: Number(meridianOffsetMin.toFixed(2)),
      equationOfTime: Number(equationOfTimeMin.toFixed(2)),
      totalCorrection: Number(totalCorrectionMin.toFixed(2)),
    },
    solarTermAlignment2027: {
      referenceYear: 2027,
      solarLongitudeDeg: solar2027Snapshot.solarLongitudeDeg,
      current: solar2027Snapshot.currentTerm,
      next: solar2027Snapshot.nextTerm,
      pacingGuidance: solar2027Snapshot.currentTerm.pacing,
    },
    ...(y !== 2027
      ? {
          inputYearSolarTerm: {
            referenceYear: y,
            solarLongitudeDeg: instantSnapshot.solarLongitudeDeg,
            current: instantSnapshot.currentTerm,
            next: instantSnapshot.nextTerm,
          },
        }
      : {}),
    cta: {
      fullCyclePlanner: 'https://cycle.voidpulse.art/?utm_source=voidpulse_mcp',
      solarTermsIcs2027: 'https://cycle.voidpulse.art/downloads/voidpulse-2027-solar-terms-en.ics',
    },
  };
}

// ============================================================================
// 2. Annual Rhythm Archetype Engine (Ganzhi Day Pillar + 5-Element Pacing)
// ============================================================================

const HEAVENLY_STEMS = [
  { zh: '甲', en: 'Jia', polarity: 'Yang', element: 'Wood' },
  { zh: '乙', en: 'Yi', polarity: 'Yin', element: 'Wood' },
  { zh: '丙', en: 'Bing', polarity: 'Yang', element: 'Fire' },
  { zh: '丁', en: 'Ding', polarity: 'Yin', element: 'Fire' },
  { zh: '戊', en: 'Wu', polarity: 'Yang', element: 'Earth' },
  { zh: '己', en: 'Ji', polarity: 'Yin', element: 'Earth' },
  { zh: '庚', en: 'Geng', polarity: 'Yang', element: 'Metal' },
  { zh: '辛', en: 'Xin', polarity: 'Yin', element: 'Metal' },
  { zh: '壬', en: 'Ren', polarity: 'Yang', element: 'Water' },
  { zh: '癸', en: 'Gui', polarity: 'Yin', element: 'Water' },
];

const EARTHLY_BRANCHES = [
  '子 Zi', '丑 Chou', '寅 Yin', '卯 Mao', '辰 Chen', '巳 Si',
  '午 Wu', '未 Wei', '申 Shen', '酉 You', '戌 Xu', '亥 Hai',
];

const ELEMENT_ARCHETYPES = {
  Wood: {
    archetype: 'The Pioneer (Wood · 生发构型)',
    executionStrength: 'Rapid ideation, greenfield initiation, and spotting asymmetric growth vectors early.',
    burnoutBlindspot: 'Over-branching into too many concurrent initiatives without pruning dead loops (violating the Xiaoman 80% rule).',
    macroSeasonalAdvice: {
      spring: 'Green Window — launch core initiatives and lock in high-leverage partnerships.',
      summer: 'Yellow Buffer — cap WIP at 80% capacity; protect deep-work mornings from context-switching.',
      autumn: 'Precision Audit — sunset low-ROI branches and formalize repeatable playbooks.',
      winter: 'Red Recovery — shift to research, system refactoring, and sleep surplus.',
    },
  },
  Fire: {
    archetype: 'The Catalyst (Fire · 显化构型)',
    executionStrength: 'High-clarity storytelling, rapid alignment, and energizing stalled teams into shipping.',
    burnoutBlindspot: 'Thermal spikes: running at 110% intensity in bursts followed by abrupt circadian crashes.',
    macroSeasonalAdvice: {
      spring: 'Controlled Ignition — channel enthusiasm into one measurable flagship deliverable.',
      summer: 'Peak Load Caution — guard against heat/overstimulation; enforce strict evening shutdowns.',
      autumn: 'Cooling Synthesis — convert raw visibility into durable process and documented assets.',
      winter: 'Ember Preservation — conserve social energy and rebuild foundational focus.',
    },
  },
  Earth: {
    archetype: 'The Architect (Earth · 承载构型)',
    executionStrength: 'Steady compounding execution, cross-domain synthesis, and stabilizing volatile environments.',
    burnoutBlindspot: 'Over-absorbing other people’s operational debt until throughput quietly stalls.',
    macroSeasonalAdvice: {
      spring: 'Structural Prep — define clear boundaries before accepting new seasonal scope.',
      summer: 'Buffer Maintenance — maintain a 20% slack reserve during peak mid-year coordination.',
      autumn: 'Harvest Consolidation — harvest compounding returns and delegate routine maintenance.',
      winter: 'Deep Grounding — simplify commitments and optimize physical recovery habits.',
    },
  },
  Metal: {
    archetype: 'The Strategist (Metal · 决断构型)',
    executionStrength: 'Crisp prioritization, systems pruning, and high-signal quality control under pressure.',
    burnoutBlindspot: 'Hyper-optimization rigidity: delaying action while chasing zero-defect perfection.',
    macroSeasonalAdvice: {
      spring: 'Adaptive Calibration — ship rough prototypes early before locking rigid specs.',
      summer: 'Thermal Tempering — pair analytical rigor with collaborative flexibility.',
      autumn: 'Green Peak — prime window for decisive architecture, launches, and hard negotiations.',
      winter: 'Quiet Sharpening — refine long-term models without forcing premature output.',
    },
  },
  Water: {
    archetype: 'The Navigator (Water · 潜行构型)',
    executionStrength: 'Pattern recognition under uncertainty, calm crisis navigation, and deep strategic patience.',
    burnoutBlindspot: 'Analysis inertia: over-buffering information instead of committing to concrete time-boxed tests.',
    macroSeasonalAdvice: {
      spring: 'Channeling Flow — convert latent insights into weekly time-boxed experiments.',
      summer: 'Evaporation Guard — protect quiet focus blocks and avoid reactive meeting overload.',
      autumn: 'Deepening Clarity — synthesize data patterns ahead of Q4 decision gates.',
      winter: 'Green Peak — highest strategic clarity; schedule long-horizon planning and creative breakthroughs.',
    },
  },
};

function computeGanzhiDayPillar(y, m, d) {
  // Anchor: 2000-01-01 UTC = index 54 (戊午 Wu-Wu) in 0..59 Sexagenary cycle.
  const anchorMs = Date.UTC(2000, 0, 1);
  const targetMs = Date.UTC(y, m - 1, d);
  const diffDays = Math.round((targetMs - anchorMs) / 86400000);
  const cycleIndex = ((54 + diffDays) % 60 + 60) % 60;
  const stem = HEAVENLY_STEMS[cycleIndex % 10];
  const branch = EARTHLY_BRANCHES[cycleIndex % 12];
  return {
    cycleIndex,
    pillar: `${stem.zh}${branch[0]} (${stem.en}-${branch.split(' ')[1]})`,
    stem,
    branch,
  };
}

function previewAnnualRhythm({ birthDate, birthTime, longitude, utcOffset }) {
  const { y, m, d } = parseDate(birthDate);
  let effectiveDate = birthDate;
  let trueSolarCalibration = null;

  if (birthTime !== undefined && longitude !== undefined && utcOffset !== undefined) {
    const tst = computeTrueSolarTime({
      date: birthDate,
      time: birthTime,
      longitude,
      utcOffset,
    });
    trueSolarCalibration = tst;
    effectiveDate = tst.trueSolarTime.slice(0, 10);
    // Apply traditional Rat-hour (23:00+ True Solar Time) next-day boundary if crossed
    const tstHour = Number(tst.trueSolarTime.slice(11, 13));
    if (tstHour === 23) {
      const next = new Date(Date.UTC(...effectiveDate.split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v)))) + 86400000);
      effectiveDate = `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())}`;
    }
  }

  const [ey, em, ed] = effectiveDate.split('-').map(Number);
  const dayPillar = computeGanzhiDayPillar(ey, em, ed);
  const archetype = ELEMENT_ARCHETYPES[dayPillar.stem.element];

  return {
    input: {
      birthDate,
      birthTime: birthTime || null,
      trueSolarAdjusted: Boolean(trueSolarCalibration),
    },
    ...(trueSolarCalibration ? { trueSolarCalibration: trueSolarCalibration.trueSolarTime } : {}),
    chronoProfile: {
      dayPillar: dayPillar.pillar,
      element: dayPillar.stem.element,
      polarity: dayPillar.stem.polarity,
      archetype: archetype.archetype,
      executionStrength: archetype.executionStrength,
      burnoutBlindspot: archetype.burnoutBlindspot,
      macroSeasonalAdvice: archetype.macroSeasonalAdvice,
    },
    nextSteps: {
      description: 'Unlock your full 12-month Green/Yellow/Red energy traffic-light schedule and personalized 60-day RFC-5545 .ics calendar export.',
      fullScheduleUrl: 'https://cycle.voidpulse.art/?utm_source=voidpulse_mcp',
      free2027SolarTermsIcsUrl: 'https://cycle.voidpulse.art/downloads/voidpulse-2027-solar-terms-en.ics',
    },
  };
}

// ============================================================================
// 3. Song-Dynasty Shao Yong Binary 64-Hexagram Situational Matrix Engine
// ============================================================================

const TRIGRAMS = [
  { bits: '000', bin: 0, zh: '坤', en: 'Kun (Earth)', symbol: '☷', quality: 'Receptive capacity & grounding' },
  { bits: '001', bin: 1, zh: '震', en: 'Zhen (Thunder)', symbol: '☳', quality: 'Ignition, shock & kinetic trigger' },
  { bits: '010', bin: 2, zh: '坎', en: 'Kan (Water)', symbol: '☵', quality: 'Depth, risk traversal & flow' },
  { bits: '011', bin: 3, zh: '兑', en: 'Dui (Lake)', symbol: '☱', quality: 'Open exchange & resonance' },
  { bits: '100', bin: 4, zh: '艮', en: 'Gen (Mountain)', symbol: '☶', quality: 'Boundary, pause & containment' },
  { bits: '101', bin: 5, zh: '离', en: 'Li (Fire)', symbol: '☲', quality: 'Visibility, clarity & coupling' },
  { bits: '110', bin: 6, zh: '巽', en: 'Xun (Wind)', symbol: '☴', quality: 'Gradual penetration & iteration' },
  { bits: '111', bin: 7, zh: '乾', en: 'Qian (Heaven)', symbol: '☰', quality: 'Generative drive & agency' },
];

// Indexed by Shao Yong binary index (upper * 8 + lower), where 0=坤(000)..7=乾(111).
// Each entry: [kingWenNumber, zh, pinyin, systemsTitle, reflectionPrompt]
const HEXAGRAMS = [
  [2, '坤', 'Kun', 'Receptive Ground', 'Where is forcing an outcome creating resistance, and what foundational infrastructure needs reinforcement first?'],
  [24, '复', 'Fu', 'Inflection & Return', 'A small leading indicator is turning positive; how do you protect this fragile signal before scaling it?'],
  [7, '师', 'Shi', 'Disciplined Mobilization', 'Execution requires unified command and clear constraints—who owns the single source of truth?'],
  [19, '临', 'Lin', 'Active Oversight', 'Momentum is favorable now, but conditions decay over time—what milestone must lock in before the window narrows?'],
  [15, '谦', 'Qian', 'Load-Balanced Restraint', 'Under-promising and redistributing excess load keeps the system resilient; where are you over-indexed?'],
  [36, '明夷', 'Mingyi', 'Strategic Concealment', 'Ambient noise or politics is hostile to high visibility—how can you iterate quietly until conditions stabilize?'],
  [46, '升', 'Sheng', 'Incremental Ascent', 'Compounding gains come from step-by-step elevation rather than shortcuts; what is the next steady rung?'],
  [11, '泰', 'Tai', 'Flowing Equilibrium', 'Upper strategy and lower execution are well coupled—how will you use this rare low-friction window?'],

  [16, '豫', 'Yu', 'Prepared Momentum', 'Enthusiasm can rally resources if backed by contingency buffers; have you stress-tested the downside?'],
  [51, '震', 'Zhen', 'Catalytic Shock', 'An external jolt is exposing weak assumptions—what remains intact once the initial noise subsides?'],
  [40, '解', 'Xie', 'Bottleneck Release', 'Tension is ready to clear if you act swiftly and simplify—what legacy constraint can be dropped today?'],
  [54, '归妹', 'Guimei', 'Asymmetric Alignment', 'The current partnership or sequence has structural mismatch; clarify incentives before committing further.'],
  [62, '小过', 'Xiaoguo', 'Precision Margin', 'Small, conservative adjustments outperform bold leaps right now—trim ambition to match execution tolerance.'],
  [55, '丰', 'Feng', 'Peak Throughput', 'Resources and clarity are at peak alignment; ship the core deliverable before attention fragments.'],
  [32, '恒', 'Heng', 'Sustained Cadence', 'Durability beats intensity; which weekly feedback loop guarantees consistent output without burnout?'],
  [34, '大壮', 'Dazhuang', 'Restrained Force', 'High capability without guardrails risks breaking the system; apply deliberate restraint before pushing harder.'],

  [8, '比', 'Bi', 'Cohesive Alliance', 'Alignment around a shared anchor creates compounding trust—who belongs inside the core coalition?'],
  [3, '屯', 'Zhun', 'Cold-Start Friction', 'Initial chaos is normal in an unmapped system; stabilize small local helpers before scaling scope.'],
  [29, '坎', 'Kan', 'Compounded Risk', 'Uncertainty runs deep; maintain operational rhythm, verify assumptions with data, and keep exits open.'],
  [60, '节', 'Jie', 'Bounded Regulation', 'Clear constraints prevent resource bleed—where should you set a firm scope or time cap?'],
  [39, '蹇', 'Jian', 'Structural Impasse', 'Direct assault on the obstacle stalls; pause, re-orient toward allies, and inspect blind spots.'],
  [63, '既济', 'Jiji', 'Completed Equilibrium', 'The system works today, which means entropy begins tomorrow—what monitoring prevents silent regression?'],
  [48, '井', 'Jing', 'Core Infrastructure', 'People depend on the underlying utility even when leadership changes; is the core pipeline clean and accessible?'],
  [5, '需', 'Xu', 'Calculated Patience', 'Timing is not yet ripe; build reserves and run dry-runs rather than forcing a premature launch.'],

  [45, '萃', 'Cui', 'Resource Convergence', 'Capital, attention, or talent is pooling here—define clear governance so convergence does not turn chaotic.'],
  [17, '随', 'Sui', 'Adaptive Following', 'Update your model to match reality on the ground rather than defending an outdated plan.'],
  [47, '困', 'Kun', 'Resource Compression', 'External validation is scarce; rely on internal conviction and strip commitments down to essentials.'],
  [58, '兑', 'Dui', 'Open Exchange', 'Transparent dialogue unlocks shared value—where are unstated expectations slowing collaboration?'],
  [31, '咸', 'Xian', 'Mutual Resonance', 'High sensitivity to counterpart signals enables rapid alignment if ego stays out of the loop.'],
  [49, '革', 'Ge', 'Paradigm Shift', 'Incremental patches no longer hold; wait for clear consensus triggers, then execute a clean cutover.'],
  [28, '大过', 'Daguo', 'Structural Overload', 'Load exceeds current beam strength; either reinforce the foundation immediately or shed non-essential weight.'],
  [43, '夬', 'Guai', 'Decisive Cut', 'One clear flaw must be resolved publicly and cleanly without leaving ambiguous half-measures.'],

  [23, '剥', 'Bo', 'Systematic Pruning', 'Outdated structures are eroding; let obsolete commitments fall away rather than propping up sunk costs.'],
  [27, '颐', 'Yi', 'Input Hygiene', 'Output quality mirrors input quality—audit what information, habits, and commitments you feed the system.'],
  [4, '蒙', 'Meng', 'Early-Stage Discovery', 'Inexperience calls for structured mentorship and tight experiment bounds rather than guesswork.'],
  [41, '损', 'Sun', 'Strategic Subtraction', 'Trimming lower-priority layers frees energy for the highest-leverage objective—what can you cut by 20%?'],
  [52, '艮', 'Gen', 'Bounded Stillness', 'Stop reacting to noise; draw a clean boundary between active execution and deliberate stillness.'],
  [22, '贲', 'Bi', 'Interface & Framing', 'Refining presentation improves legibility, provided polish never substitutes for core substance.'],
  [18, '蛊', 'Gu', 'Legacy Remediation', 'Accumulated technical or organizational debt is surfacing; diagnose root causes before patching symptoms.'],
  [26, '大畜', 'Dachu', 'Deep Accumulation', 'Strong latent capacity should be channeled into major problem-solving rather than trivial friction.'],

  [35, '晋', 'Jin', 'Visible Advancement', 'Favorable alignment rewards steady, transparent execution—amplify what is already showing traction.'],
  [21, '噬嗑', 'Shike', 'Rule Enforcement', 'A hidden blocker sits between intent and outcome; resolve the bottleneck directly with clear rules.'],
  [64, '未济', 'Weiji', 'Unfinished Transition', 'You are near the crossing with final risks unresolved; stay sharp on edge cases until verification completes.'],
  [38, '睽', 'Kui', 'Divergent Framing', 'Differing mental models create friction—align on small shared facts before tackling the big disagreement.'],
  [56, '旅', 'Lv', 'Transient Exploration', 'Operating outside home territory demands low footprint, adaptability, and avoiding rigid entanglements.'],
  [30, '离', 'Li', 'Clarity & Coupling', 'Sharp visibility depends on anchoring to sound principles—what benchmark keeps your attention calibrated?'],
  [50, '鼎', 'Ding', 'Synthesis & Transformation', 'Diverse inputs are ready to be synthesized into a durable new artifact or operating model.'],
  [14, '大有', 'Dayou', 'Abundant Stewardship', 'High leverage brings stewardship responsibility; align surplus capacity toward resilient long-term impact.'],

  [20, '观', 'Guan', 'Systemic Observation', 'Step up one level of abstraction before acting—what patterns emerge when you zoom out?'],
  [42, '益', 'Yi', 'Compounding Expansion', 'Current asymmetric upside rewards decisive investment in growth and shared capability.'],
  [59, '涣', 'Huan', 'Constructive Dispersion', 'Rigid silos are blocking flow; dissolve entrenched boundaries and re-anchor around a shared mission.'],
  [61, '中孚', 'Zhongfu', 'Core Alignment', 'Credibility comes from matching external promises with internal truth; test sincerity in actions, not slogans.'],
  [53, '渐', 'Jian', 'Staged Progression', 'Durable transitions require orderly stages; skipping validation steps only invites rework later.'],
  [37, '家人', 'Jiaren', 'Internal Governance', 'External scale fails without internal order—clarify roles, handoffs, and accountability at home base first.'],
  [57, '巽', 'Xun', 'Iterative Penetration', 'Persistent, low-friction influence shifts entrenched systems more reliably than blunt force.'],
  [9, '小畜', 'Xiaochu', 'Small Restraint', 'Conditions are close to breakthrough but not quite ready; refine internal readiness while pressure builds.'],

  [12, '否', 'Pi', 'System Gridlock', 'Communication between decision-makers and execution is decoupled; preserve reserves and simplify locally.'],
  [25, '无妄', 'Wuwang', 'Unforced Integrity', 'Drop opportunistic hacks; act strictly on verifiable facts and intrinsic necessity.'],
  [6, '讼', 'Song', 'Contention & Arbitration', 'Escalating conflict yields negative-sum overhead; seek early neutral arbitration and cut losses cleanly.'],
  [10, '履', 'Lv', 'Measured Execution', 'Navigating high-stakes constraints requires calm precision and strict adherence to protocol.'],
  [33, '遁', 'Dun', 'Tactical Retreat', 'Disengaging from an unfavorable arena preserves optionality—where is strategic withdrawal the highest-EV move?'],
  [13, '同人', 'Tongren', 'Cross-Boundary Coalition', 'Shared objective unites diverse peers; avoid narrow cliques and publish transparent criteria.'],
  [44, '姤', 'Gou', 'Unexpected Signal', 'A sudden minor variable can alter trajectory quickly; inspect anomalies early before they compound.'],
  [1, '乾', 'Qian', 'Generative Drive', 'High agency and open runway—channel creative momentum through disciplined pacing and clear checkpoints.'],
];

function decodeHexagram(bits) {
  // bits: array of 6 integers (0 or 1), index 0 = bottom line, index 5 = top line
  const lowerBin = bits[0] + bits[1] * 2 + bits[2] * 4;
  const upperBin = bits[3] + bits[4] * 2 + bits[5] * 4;
  const shaoYongBinary = upperBin * 8 + lowerBin;
  const [kingWenNumber, zh, pinyin, systemsTitle, reflectionPrompt] = HEXAGRAMS[shaoYongBinary];
  const lowerTrigram = TRIGRAMS[lowerBin];
  const upperTrigram = TRIGRAMS[upperBin];

  return {
    kingWenNumber,
    shaoYongBinary,
    binaryVectorBottomToTop: bits.join(''),
    binaryVectorTopToBottom: [...bits].reverse().join(''),
    name: `${zh} (${pinyin}) — ${systemsTitle}`,
    upperTrigram: `${upperTrigram.symbol} ${upperTrigram.zh} ${upperTrigram.en}`,
    lowerTrigram: `${lowerTrigram.symbol} ${lowerTrigram.zh} ${lowerTrigram.en}`,
    reflectionPrompt,
  };
}

function castSituationalMatrix({ question, contextCue, timestamp }) {
  if (typeof question !== 'string' || !question.trim()) {
    throw new Error('question is required and must be a non-empty string.');
  }
  const effectiveTimestamp = (typeof timestamp === 'string' && timestamp.trim())
    ? timestamp.trim()
    : new Date().toISOString();
  const effectiveCue = typeof contextCue === 'string' ? contextCue.trim() : '';

  const seed = `${question.trim()}|${effectiveCue}|${effectiveTimestamp}`;
  const digest = crypto.createHash('sha256').update(seed).digest();

  // Derive 6 binary lines (0 = Yin, 1 = Yang) from bottom (line 1) to top (line 6)
  const primaryBits = [];
  for (let i = 0; i < 6; i++) {
    primaryBits.push(digest[i] & 1);
  }
  const movingLineIndex = digest[6] % 6; // 0..5

  // Nuclear Undercurrent (互卦): lower = lines [1,2,3], upper = lines [2,3,4]
  const nuclearBits = [
    primaryBits[1],
    primaryBits[2],
    primaryBits[3],
    primaryBits[2],
    primaryBits[3],
    primaryBits[4],
  ];

  // Shifting Trajectory (变卦): flip the moving line
  const shiftedBits = [...primaryBits];
  shiftedBits[movingLineIndex] = shiftedBits[movingLineIndex] ^ 1;

  return {
    input: {
      question: question.trim(),
      contextCue: effectiveCue || null,
      timestamp: effectiveTimestamp,
    },
    methodNote: 'Derived via Song Dynasty Shao Yong (邵雍, 1011–1077) 6-bit binary encoding (0=Yin, 1=Yang) — the same Xiantian binary matrix sent by Joachim Bouvet to G.W. Leibniz in 1701, inspiring Leibniz’s 1703 binary arithmetic paper.',
    matrix: {
      primaryState: {
        label: '本卦 · Current Reality',
        ...decodeHexagram(primaryBits),
      },
      nuclearUndercurrent: {
        label: '互卦 · Hidden Structural Friction',
        ...decodeHexagram(nuclearBits),
      },
      shiftingTrajectory: {
        label: '变卦 · Evolving Outcome',
        movingLine: `Line ${movingLineIndex + 1} (from bottom) shifted ${primaryBits[movingLineIndex]} → ${shiftedBits[movingLineIndex]}`,
        ...decodeHexagram(shiftedBits),
      },
    },
    cta: {
      brand: 'VOIDPULSE · 观澜',
      description: 'Generate a full 6-Layer Strategic Report & 7-day MVP action plan from this situational matrix.',
      matrixUrl: 'https://matrix.voidpulse.art/?utm_source=voidpulse_mcp',
    },
  };
}

// ============================================================================
// 4. MCP Tool Definitions & JSON-RPC 2.0 Stdio Server
// ============================================================================

const TOOLS = [
  {
    name: 'calibrate_true_solar_time',
    annotations: { title: 'Calibrate True Solar Time & 24 Solar Terms', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Compute astronomical Equation of Time + longitudinal meridian offset to get exact Local True Solar Time, active/next 2027 Eastern 24 Solar Term (15° solar longitude), and chronobiology pacing guidance (e.g., Xiaoman 80% capacity rule).',
    inputSchema: {
      type: 'object',
      properties: {
        date: { type: 'string', description: 'Local date in YYYY-MM-DD format.' },
        time: { type: 'string', description: 'Local clock time in HH:MM format (24-hour).' },
        longitude: { type: 'number', description: 'Geographic longitude in decimal degrees (-180 to 180; East positive, West negative).' },
        utcOffset: { type: 'number', description: 'Standard timezone UTC offset in hours (e.g., 8 for UTC+8, -8 for PST).' },
        city: { type: 'string', description: 'Optional city label for reference.' },
      },
      required: ['date', 'time', 'longitude', 'utcOffset'],
      additionalProperties: false,
    },
  },
  {
    name: 'preview_annual_rhythm',
    annotations: { title: 'Preview Annual Chrono-Pacing Archetype', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Deterministically compute a grounded 5-element chrono-pacing archetype (Wood/Fire/Earth/Metal/Water execution strength, burnout blindspot, seasonal pacing) from birth date and optional True Solar Time coordinates, with links to full 12-month schedule & 2027 .ics calendars.',
    inputSchema: {
      type: 'object',
      properties: {
        birthDate: { type: 'string', description: 'Birth date in YYYY-MM-DD format.' },
        birthTime: { type: 'string', description: 'Optional birth time in HH:MM format (24-hour).' },
        longitude: { type: 'number', description: 'Optional birth longitude in decimal degrees (-180 to 180).' },
        utcOffset: { type: 'number', description: 'Optional birth timezone UTC offset in hours.' },
      },
      required: ['birthDate'],
      additionalProperties: false,
    },
  },
  {
    name: 'cast_situational_matrix',
    annotations: { title: 'Cast Binary 64-Hexagram Situational Matrix', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Implement Song Dynasty Shao Yong’s binary 64-hexagram derivation (1701 Shao Yong -> Leibniz binary connection) to output Primary State (本卦), Nuclear Undercurrent (互卦), and Shifting Trajectory (变卦) with rational systems-thinking reflection prompts.',
    inputSchema: {
      type: 'object',
      properties: {
        question: { type: 'string', description: 'The strategic decision, dilemma, or system bottleneck to analyze.' },
        contextCue: { type: 'string', description: 'Optional situational constraint, stakeholder context, or numeric cue.' },
        timestamp: { type: 'string', description: 'Optional ISO-8601 timestamp for deterministic casting (defaults to current UTC time).' },
      },
      required: ['question'],
      additionalProperties: false,
    },
  },
];

let transportMode = 'ndjson';

function sendMessage(msg) {
  const json = JSON.stringify(msg);
  if (transportMode === 'framed') {
    const byteLen = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

function sendResult(id, result) {
  sendMessage({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  sendMessage({ jsonrpc: '2.0', id: id ?? null, error });
}

function handleRequest(req) {
  if (!req || typeof req !== 'object' || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    sendError(req && req.id, -32600, 'Invalid Request');
    return;
  }

  const hasId = Object.prototype.hasOwnProperty.call(req, 'id') && req.id !== undefined && req.id !== null;
  const { id, method, params } = req;

  if (method === 'notifications/initialized' || !hasId) {
    // Notification: no response required per JSON-RPC 2.0 / MCP spec
    return;
  }

  switch (method) {
    case 'initialize':
      sendResult(id, {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      });
      break;

    case 'ping':
      sendResult(id, {});
      break;

    case 'tools/list':
      sendResult(id, { tools: TOOLS });
      break;

    case 'tools/call': {
      const toolName = params && params.name;
      const args = (params && params.arguments) || {};
      try {
        let output;
        if (toolName === 'calibrate_true_solar_time') {
          output = computeTrueSolarTime(args);
        } else if (toolName === 'preview_annual_rhythm') {
          output = previewAnnualRhythm(args);
        } else if (toolName === 'cast_situational_matrix') {
          output = castSituationalMatrix(args);
        } else {
          sendError(id, -32602, `Unknown tool: ${String(toolName)}`);
          return;
        }
        sendResult(id, {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        });
      } catch (err) {
        sendResult(id, {
          isError: true,
          content: [{ type: 'text', text: `Tool error (${toolName}): ${err.message}` }],
        });
      }
      break;
    }

    default:
      sendError(id, -32601, `Method not found: ${method}`);
  }
}

// Dual-mode stdio parser: supports both standard MCP newline-delimited JSON-RPC
// and Content-Length framed JSON-RPC if detected on the stream.
let buffer = Buffer.alloc(0);

function processBuffer() {
  while (buffer.length > 0) {
    // Skip leading whitespace/newlines when idle
    let start = 0;
    while (start < buffer.length && (buffer[start] === 0x0d || buffer[start] === 0x0a || buffer[start] === 0x20 || buffer[start] === 0x09)) {
      start++;
    }
    if (start > 0) {
      buffer = buffer.subarray(start);
    }
    if (buffer.length === 0) break;

    const headAscii = buffer.subarray(0, Math.min(buffer.length, 32)).toString('ascii');
    if (/^Content-Length:/i.test(headAscii)) {
      const crlfEnd = buffer.indexOf('\r\n\r\n');
      const lfEnd = buffer.indexOf('\n\n');
      let headerEnd = -1;
      let sepLen = 0;
      if (crlfEnd !== -1 && (lfEnd === -1 || crlfEnd < lfEnd)) {
        headerEnd = crlfEnd;
        sepLen = 4;
      } else if (lfEnd !== -1) {
        headerEnd = lfEnd;
        sepLen = 2;
      }
      if (headerEnd === -1) break; // Wait for full header

      const headers = buffer.subarray(0, headerEnd).toString('ascii');
      const match = headers.match(/Content-Length:\s*(\d+)/i);
      if (!match) {
        buffer = buffer.subarray(headerEnd + sepLen);
        sendError(null, -32700, 'Invalid Content-Length header');
        continue;
      }
      const contentLength = Number(match[1]);
      const bodyStart = headerEnd + sepLen;
      if (buffer.length < bodyStart + contentLength) break; // Wait for full body

      transportMode = 'framed';
      const bodyStr = buffer.subarray(bodyStart, bodyStart + contentLength).toString('utf8');
      buffer = buffer.subarray(bodyStart + contentLength);

      try {
        handleRequest(JSON.parse(bodyStr));
      } catch {
        sendError(null, -32700, 'Parse error');
      }
    } else {
      const nlIdx = buffer.indexOf('\n');
      if (nlIdx === -1) break; // Wait for full line
      const line = buffer.subarray(0, nlIdx).toString('utf8').trim();
      buffer = buffer.subarray(nlIdx + 1);
      if (!line) continue;

      try {
        handleRequest(JSON.parse(line));
      } catch {
        sendError(null, -32700, 'Parse error');
      }
    }
  }
}

process.stdin.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  processBuffer();
});

process.stdin.on('end', () => {
  if (buffer.length > 0) {
    const trailing = buffer.toString('utf8').trim();
    if (trailing && !/^Content-Length:/i.test(trailing)) {
      try {
        handleRequest(JSON.parse(trailing));
      } catch {
        sendError(null, -32700, 'Parse error');
      }
    }
  }
});
