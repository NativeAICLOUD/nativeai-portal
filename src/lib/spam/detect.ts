/*
 * Content heuristics. Pure functions: no I/O, no request data beyond what is passed in.
 *
 * Every signal only adds points. No content signal reaches the block threshold on its own, so
 * an unusual name or an odd message can never get a visitor rejected — at worst it is held for review.
 */

export const QUARANTINE_AT = 50;
export const BLOCK_AT = 100;
export const MIN_FILL_MS = 3000;

export const WEIGHTS = {
  honeypot: 60,
  too_fast: 25,
  no_timing: 10,
  random_name: 25,
  random_message: 35,
  random_other: 15,
  meaningless_message: 25,
  link_in_name: 40,
  many_links: 25,
  excessive_links: 45,
  short_links: 20,
  link_markup: 30,
  promo_with_link: 25,
  promo_text: 10,
  repeated_2: 15,
  repeated_3: 40,
  repeated_many: 60,
} as const;

export type Reason = keyof typeof WEIGHTS;

export type SpamInput = {
  name?: string;
  /** Other short free-text fields: company, subject, job title … */
  other?: (string | undefined)[];
  message?: string;
  honeypot?: string;
  /** Milliseconds between the form appearing and being sent, as reported by the browser. */
  elapsedMs?: number;
  /** How often this exact content was submitted in the last 24 hours, including now. */
  timesSeen?: number;
};

export type Verdict = { score: number; reasons: Reason[] };

/* ── Random character sequences ── */

const FOLD: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ł: 'l', ı: 'i' };

/** "Nguyễn" → "nguyen": lower case without diacritics, so accents never look unusual. */
function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[ßæœøđðþłı]/g, (c) => FOLD[c]);
}

/* Letter pairs that practically never occur in Latin-script languages. Checked against English, German,
   French, Italian, Spanish, Dutch, Albanian and South/West Slavic words, whose clusters are left out. */
const RARE_PAIRS = new Set(
  'bq bx bf bk cb cf cg cj cx dq dx fq fx fv gq gx gv gc hq hx hc hg jq jw jx jh kq kx lx mq mx mj pq px pv sx tq'.split(' '),
);
for (const c of 'bcdfghjklmnprstvwxz') RARE_PAIRS.add(`q${c}`);
for (const c of 'bdfgjklmnqrsvwz') RARE_PAIRS.add(`x${c}`);
for (const c of 'bcfghmpqwx') RARE_PAIRS.add(`v${c}`);
for (const c of 'gqvx') RARE_PAIRS.add(`w${c}`);
for (const c of 'fqxj') RARE_PAIRS.add(`z${c}`);
for (const c of 'jqx') RARE_PAIRS.add(`y${c}`);

const KEYBOARD_RUN = /qwert|asdfg|asdf(?:asdf|jkl)|sdfgh|zxcvb|yxcvb|hjkl|lkjh|poiuy|trewq/;

/** Common consonant spellings of a single sound, collapsed so "Rechtsschutz" is not a run of seven. */
const MULTIGRAPH = /sch|szcz|ch|sh|zh|dh|gj|nj|lj|th|ph|sz|cz|rz|ck|ng|tz|ss|ll|tt|nn|rr/g;

/** r and l carry the syllable between consonants in Slavic words: Čtvrtníček, Vlk, Srb. */
const SYLLABIC = /(?<=[^aeiouy])[rl](?=[^aeiouy])/g;

/** True for sequences like "xKqWvZpTrLm"; judged on one word of Latin letters and digits. */
export function isRandomToken(token: string): boolean {
  if (token.length < 7 || token.length > 200 || !/^[\p{Script=Latin}\p{M}\d]+$/u.test(token)) return false;
  const folded = fold(token);
  if (KEYBOARD_RUN.test(folded)) return true;

  let points = 0;

  let rare = 0;
  for (let i = 1; i < folded.length; i++) if (RARE_PAIRS.has(folded.slice(i - 1, i + 1))) rare += 1;
  points += Math.min(rare, 3);

  // aBcDeF — several capitals in the middle of a word. One alone is a brand name (MyCompanyGmbH).
  const innerCapitals = token.match(/\p{Ll}(?=\p{Lu})/gu)?.length ?? 0;
  if (innerCapitals >= 3) points += 1;
  if (innerCapitals >= 5 && token.length <= innerCapitals * 5) points += 1;

  const letters = folded.replace(/\d/g, '');
  const longestRun = Math.max(0, ...letters.replace(MULTIGRAPH, 's').replace(SYLLABIC, 'e').split(/[aeiouy]+/).map((run) => run.length));
  if (longestRun >= 6) points += 2;
  else if (longestRun === 5) points += 1;

  if (letters.length >= 9 && (letters.match(/[aeiouy]/g)?.length ?? 0) / letters.length < 0.15) points += 1;

  // k3J9x2Lq — letters and digits interleaved
  const switches = token.match(/\d(?=\p{L})|\p{L}(?=\d)/gu)?.length ?? 0;
  if (switches >= 4) points += 2;

  return points >= 2;
}

const words = (text: string) => text.replace(LINK, ' ').replace(EMAIL, ' ').match(/[\p{L}\p{M}\d]+/gu) ?? [];

/** At least half of the text (by characters) is random sequences; one ID or hash in a real sentence is not. */
export function isMostlyRandom(text: string): boolean {
  const all = words(text.slice(0, 5000));
  const total = all.reduce((n, w) => n + w.length, 0);
  const random = all.reduce((n, w) => n + (isRandomToken(w) ? w.length : 0), 0);
  return random > 0 && random * 2 >= total;
}

/* ── Meaningless messages ── */

/** No words at all, one character held down, or the same word over and over. Short messages are fine. */
export function isMeaningless(text: string): boolean {
  const value = text.trim();
  if (!value) return false; // the message is optional on several forms
  if (!/\p{L}/u.test(value)) return true;
  const compact = value.replace(/\s+/g, '');
  if (/^(.)\1{4,}$/u.test(compact)) return true;
  const all = words(value).map((w) => w.toLowerCase());
  return all.length >= 5 && new Set(all).size / all.length <= 0.25;
}

/* ── Links and promotion ── */

const LINK = /(?:https?:\/\/|www\.)[^\s<>"'\])]+/gi;
const EMAIL = /[^\s@]{1,64}@[^\s@]{1,255}/g;
const LINK_MARKUP = /<a\s[^>]{0,200}href|\[url[=\]]|\[link[=\]]/i;
/** Profiles, code and documents people legitimately share in enquiries and job applications. */
const TRUSTED_HOST = /(?:^|\.)(?:github\.com|github\.io|gitlab\.com|linkedin\.com|stackoverflow\.com|behance\.net|dribbble\.com|medium\.com|microsoft\.com|sharepoint\.com|google\.com|figma\.com|nativeai\.cloud)$/i;
const SHORTENER = /(?:^|\.)(?:bit\.ly|tinyurl\.com|t\.me|wa\.me|cutt\.ly|is\.gd|rebrand\.ly|goo\.su|t\.ly|clck\.ru)$/i;
const PROMO = new RegExp(
  [
    'casino', 'viagra', 'cialis', 'porn', 'sex dating', 'betting (?:site|bonus)', 'free spins', 'payday loan', 'forex signals',
    'crypto (?:investment|giveaway|profit)', 'double your (?:money|bitcoin|income)', 'backlinks?', 'guest post(?:ing)?',
    'domain authority', '(?:first|1st) page (?:of|on) google', 'rank (?:higher|your (?:web)?site)', 'seo (?:services?|packages?|expert|audit)',
    'increase (?:your )?(?:web(?:site)? )?traffic', 'buy (?:followers|instagram|traffic)', 'limited[- ]time offer', 'click here',
    'казино', 'продвижение сайт', 'заработок в интернете',
  ].join('|'),
  'i',
);

function host(link: string): string {
  return link.replace(/^https?:\/\//i, '').split(/[/?#:]/)[0].toLowerCase();
}

/* ── Score ── */

export function scoreSubmission(input: SpamInput): Verdict {
  const reasons: Reason[] = [];
  const name = input.name?.trim() ?? '';
  const message = input.message?.slice(0, 20_000) ?? '';
  const other = (input.other ?? []).filter((v): v is string => !!v?.trim());

  if (input.honeypot?.trim()) reasons.push('honeypot');

  if (typeof input.elapsedMs !== 'number' || !Number.isFinite(input.elapsedMs) || input.elapsedMs < 0) reasons.push('no_timing');
  else if (input.elapsedMs < MIN_FILL_MS) reasons.push('too_fast');

  if (isMostlyRandom(name)) reasons.push('random_name');
  if (other.some(isMostlyRandom)) reasons.push('random_other');
  if (isMostlyRandom(message)) reasons.push('random_message');
  else if (isMeaningless(message)) reasons.push('meaningless_message');

  if (/https?:\/\/|www\./i.test(name)) reasons.push('link_in_name');
  const text = [message, ...other].join('\n');
  const hosts = (text.match(LINK) ?? []).map(host);
  const foreign = hosts.filter((h) => !TRUSTED_HOST.test(h));
  if (foreign.length >= 6) reasons.push('excessive_links');
  else if (foreign.length >= 3) reasons.push('many_links');
  if (hosts.some((h) => SHORTENER.test(h))) reasons.push('short_links');
  if (LINK_MARKUP.test(text)) reasons.push('link_markup');
  if (PROMO.test(`${name}\n${text}`)) reasons.push(foreign.length ? 'promo_with_link' : 'promo_text');

  const seen = input.timesSeen ?? 1;
  if (seen >= 4) reasons.push('repeated_many');
  else if (seen === 3) reasons.push('repeated_3');
  else if (seen === 2) reasons.push('repeated_2');

  return { score: reasons.reduce((sum, r) => sum + WEIGHTS[r], 0), reasons };
}
