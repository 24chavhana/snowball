import type { Mode, TicketCandidateLeg } from './types.js';

const TIME_REGEX = /\b([01]?\d|2[0-3]):([0-5]\d)\s*(AM|PM)?\b/gi;
const DATE_REGEX = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4})\b/i;
const FLIGHT_CODE_REGEX = /\b([A-Z]{2}|6E|AI|UK|SG|QP|IX)[-\s]?(\d{3,4})\b/;
const TRAIN_NO_REGEX = /\b(\d{5})\b/;
const PNR_REGEX = /\bPNR[:\s#-]*([A-Z0-9]{6,10})\b/i;
const ROUTE_ARROW_REGEX = /\b([A-Z][a-zA-Z ]{2,20})\s*(?:->|→|to|TO|-)\s*([A-Z][a-zA-Z ]{2,20})\b/;

const AIRPORT_HINTS: Record<string, string> = {
  DEL: 'Delhi',
  BOM: 'Mumbai',
  BLR: 'Bengaluru',
  JAI: 'Jaipur',
  LKO: 'Lucknow',
  MAA: 'Chennai',
  CCU: 'Kolkata',
  HYD: 'Hyderabad',
  PNQ: 'Pune',
  AMD: 'Ahmedabad',
  COK: 'Kochi',
  GOI: 'Goa',
};

function normalize24h(hh: string, mm: string, meridiem?: string): string {
  let h = parseInt(hh, 10);
  if (meridiem) {
    const m = meridiem.toUpperCase();
    if (m === 'PM' && h < 12) h += 12;
    if (m === 'AM' && h === 12) h = 0;
  }
  return `${String(h).padStart(2, '0')}:${mm}`;
}

function detectMode(joined: string): Mode {
  const lower = joined.toLowerCase();
  if (/\b(flight|airline|boarding|indigo|air india|vistara|spicejet|gate)\b/.test(lower) || FLIGHT_CODE_REGEX.test(joined)) {
    return 'flight';
  }
  if (/\b(train|railway|irctc|coach|berth|express|shatabdi|rajdhani|vande bharat)\b/.test(lower) || TRAIN_NO_REGEX.test(joined)) {
    return 'train';
  }
  if (/\b(bus|volvo|redbus|sleeper|boarding point)\b/.test(lower)) {
    return 'bus';
  }
  if (/\b(hotel|check-in|check in|reservation|stay|nights)\b/.test(lower)) {
    return 'hotel';
  }
  if (/\b(cab|taxi|uber|ola|pickup)\b/.test(lower)) {
    return 'cab';
  }
  return 'other';
}

function cleanPlace(raw: string): string {
  return raw
    .replace(/\b(from|to|dep|arr|departs|arrives|train|flight|boarding|pnr|date|time)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic ticket text parser for Smart Ticket Import.
 * Extracts candidate legs with per-field confidence (0..1) from raw OCR lines.
 */
export function parseTicketText(lines: string[]): TicketCandidateLeg[] {
  const cleanedLines = lines.map((l) => l.trim()).filter(Boolean);
  if (cleanedLines.length === 0) return [];

  const fullText = cleanedLines.join(' \n ');
  const mode = detectMode(fullText);

  // Code detection
  const flightMatch = fullText.match(FLIGHT_CODE_REGEX);
  const trainMatch = fullText.match(TRAIN_NO_REGEX);
  const pnrMatch = fullText.match(PNR_REGEX);
  const dateMatch = fullText.match(DATE_REGEX);

  // Extract all times in appearance order
  const times: string[] = [];
  for (const line of cleanedLines) {
    let m: RegExpExecArray | null;
    TIME_REGEX.lastIndex = 0;
    while ((m = TIME_REGEX.exec(line)) !== null) {
      times.push(normalize24h(m[1], m[2], m[3]));
    }
  }

  // Extract route stations / cities
  let fromVal: string | undefined;
  let toVal: string | undefined;
  let fromConf = 0.6;
  let toConf = 0.6;

  // Explicit From / To lines take precedence
  for (const line of cleanedLines) {
    const fm = line.match(/^(?:from|origin|dep(?:arture)?)[:\s-]+([A-Za-z ]{2,28})/i);
    if (fm) {
      fromVal = cleanPlace(fm[1]);
      fromConf = 0.9;
    }
    const tm = line.match(/^(?:to|destination|arr(?:ival)?)[:\s-]+([A-Za-z ]{2,28})/i);
    if (tm) {
      toVal = cleanPlace(tm[1]);
      toConf = 0.9;
    }
  }

  // Arrow pattern fallback (e.g. "Lucknow -> Delhi" or "DEL -> JAI")
  if (!fromVal || !toVal) {
    const arrow = fullText.match(ROUTE_ARROW_REGEX);
    if (arrow) {
      const a = cleanPlace(arrow[1]);
      const b = cleanPlace(arrow[2]);
      if (a && !fromVal) {
        fromVal = AIRPORT_HINTS[a.toUpperCase()] ?? a;
        fromConf = 0.85;
      }
      if (b && !toVal) {
        toVal = AIRPORT_HINTS[b.toUpperCase()] ?? b;
        toConf = 0.85;
      }
    }
  }

  // Airport code pair fallback (e.g. "DEL JAI")
  if (!fromVal || !toVal) {
    const codes = Object.keys(AIRPORT_HINTS).filter((code) =>
      new RegExp(`\\b${code}\\b`).test(fullText),
    );
    if (codes.length >= 2) {
      if (!fromVal) {
        fromVal = AIRPORT_HINTS[codes[0]];
        fromConf = 0.78;
      }
      if (!toVal) {
        toVal = AIRPORT_HINTS[codes[1]];
        toConf = 0.78;
      }
    }
  }

  // Nothing meaningful found at all?
  const hasAnySignal =
    Boolean(fromVal) ||
    Boolean(toVal) ||
    times.length > 0 ||
    Boolean(flightMatch) ||
    Boolean(trainMatch);

  if (!hasAnySignal) return [];

  const candidate: TicketCandidateLeg = { mode };

  if (fromVal) candidate.from = { value: fromVal, confidence: fromConf };
  if (toVal) candidate.to = { value: toVal, confidence: toConf };

  if (times.length >= 2) {
    candidate.departs = { value: times[0], confidence: 0.88 };
    candidate.arrives = { value: times[1], confidence: 0.88 };
  } else if (times.length === 1) {
    candidate.arrives = { value: times[0], confidence: 0.55 };
  }

  if (dateMatch) {
    candidate.date = { value: dateMatch[1], confidence: 0.85 };
  }

  if (mode === 'flight' && flightMatch) {
    candidate.code = { value: `${flightMatch[1]}${flightMatch[2]}`, confidence: 0.94 };
  } else if (trainMatch) {
    candidate.code = { value: trainMatch[1], confidence: 0.92 };
  }

  if (pnrMatch) {
    candidate.pnrHint = { value: pnrMatch[1].slice(-4).padStart(pnrMatch[1].length, '*'), confidence: 0.72 };
  }

  return [candidate];
}
