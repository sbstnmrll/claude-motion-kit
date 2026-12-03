/**
 * Brand + motion tokens for the motion_* tools.
 *
 * The brand layer (colors, fonts, formats, durations, type scale, motion patterns,
 * extra rules) is DATA loaded from a JSON brand profile, so anyone can point the
 * server at their own look without touching code:
 *
 *   1. $AE_MCP_BRAND_FILE                       (explicit path; must exist)
 *   2. <AE_MCP_DATA_DIR or ~/.ae-mcp>/brand.json (used when present)
 *   3. the bundled neutral default below        (mirrored by brand.example.json)
 *
 * A brand file only needs the keys it changes: it is deep-merged over the default
 * (objects merge, arrays replace) and the result is validated with zod. An invalid
 * file never crashes the server: the motion_* tools refuse with a clear error, and
 * `ae-mcp --doctor` / `motion_tokens` report what is wrong.
 *
 * Motion vocabulary that is not brand (eases, registers, house style) lives in
 * src/motion/* and is only re-exported here.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";
import { getDefaultDataDir } from "../config.js";
import { EASES, bezierToInfluence, resolveEase as resolveNamedEase } from "../motion/eases.js";
import { REGISTERS } from "../motion/taxonomy.js";
import { SAAS_VIDEO_STYLE } from "../motion/house-style.js";

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const hex = z.string().regex(/^#?[0-9a-fA-F]{6}$/, "expected a hex color like #FFD400");
const easeName = z.string().refine((n) => !!resolveNamedEase(n), { message: "unknown ease name (see motion://tokens/easings)" });
const seconds = z.number().nonnegative();

const ColorsSchema = z.strictObject({
  /** Primary accent (highlights, guides, pills, lower-third "accent" variant). */
  accent: hex,
  /** Text drawn on the accent color. */
  accentText: hex,
  secondary: hex,
  secondaryText: hex,
  tertiary: hex,
  tertiaryText: hex,
  /** Default comp / panel background. */
  background: hex,
  /** Default text color on the background. */
  text: hex,
  danger: hex,
  success: hex,
  warning: hex,
});

const FontsSchema = z.strictObject({
  /** PostScript name for body copy, roles, captions rows (e.g. "ArialMT"). */
  body: z.string().min(1),
  /** PostScript name for titles, names, captions, pills (e.g. "Arial-BoldMT"). */
  heading: z.string().min(1),
  /** Reported when a font is missing; After Effects substitutes on its own. */
  fallback: z.string().min(1),
});

const FormatSchema = z.strictObject({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  fps: z.number().positive(),
  /** Safe margin in px (guides, lower thirds). */
  safeMargin: z.number().nonnegative(),
});

const DurationsSchema = z.strictObject({ xs: seconds, sm: seconds, md: seconds, lg: seconds, xl: seconds });

const TypeSpecSchema = z.strictObject({
  /** px at 1080 height; tools scale by height/1080. */
  size: z.number().positive(),
  leading: z.number().positive(),
  tracking: z.number(),
});
const TYPE_KEYS = ["title_l", "title_m", "title_s", "body_l", "body_m", "label", "caption"] as const;
const TypeScaleSchema = z.object(Object.fromEntries(TYPE_KEYS.map((k) => [k, TypeSpecSchema])) as Record<(typeof TYPE_KEYS)[number], typeof TypeSpecSchema>).catchall(TypeSpecSchema);

const PatternsSchema = z.strictObject({
  confirmed_entry: z.strictObject({ description: z.string(), duration: seconds, ease: easeName, risePx: z.number() }),
  confirmed_exit: z.strictObject({ description: z.string(), duration: seconds, ease: easeName, risePx: z.number() }),
  card_travel: z.strictObject({ description: z.string(), duration: seconds, ease: easeName, travelPx: z.number() }),
  zoom_punch: z.strictObject({ description: z.string(), duration: seconds, ease: easeName, peakScale: z.number().positive() }),
  letter_stagger: z.strictObject({ description: z.string(), perLetter: seconds, duration: seconds, ease: easeName }),
  word_reveal: z.strictObject({ description: z.string(), latency: seconds, fade: seconds, opacity: z.number().min(0).max(100) }),
  push_25d: z.strictObject({ description: z.string(), amountPct: z.tuple([z.number().positive(), z.number().positive()]), preScale: z.number().min(1).max(4) }),
});

const meta = {
  $schema: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  notes: z.union([z.string(), z.array(z.string())]).optional(),
};

export const BrandSchema = z.strictObject({
  ...meta,
  colors: ColorsSchema,
  fonts: FontsSchema,
  formats: z.record(z.string().regex(/^[A-Za-z0-9_]+$/, "format keys are letters, digits and _"), FormatSchema),
  durations: DurationsSchema,
  typeScale: TypeScaleSchema,
  patterns: PatternsSchema,
  /** Brand-specific rules, appended to the generic rules in motion_tokens. */
  rules: z.array(z.string()),
});

export type Brand = z.infer<typeof BrandSchema>;
export type ColorRole = keyof Brand["colors"];

/** What a brand FILE may contain: every key optional (it is merged over the default). */
const BrandFileSchema = z.strictObject({
  ...meta,
  colors: ColorsSchema.partial().optional(),
  fonts: FontsSchema.partial().optional(),
  formats: z.record(z.string(), FormatSchema.partial()).optional(),
  durations: DurationsSchema.partial().optional(),
  typeScale: z.record(z.string(), TypeSpecSchema.partial()).optional(),
  patterns: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
  rules: z.array(z.string()).optional(),
});

// ---------------------------------------------------------------------------
// Bundled neutral default (keep brand.example.json in sync; a unit test checks it)
// ---------------------------------------------------------------------------

export const DEFAULT_BRAND: Brand = {
  colors: {
    accent: "#FFD400",
    accentText: "#000000",
    secondary: "#4C5BD4",
    secondaryText: "#FFFFFF",
    tertiary: "#E9E6DF",
    tertiaryText: "#0A0A0B",
    background: "#0A0A0B",
    text: "#FFFFFF",
    danger: "#D64040",
    success: "#0F8960",
    warning: "#CE9117",
  },
  // Arial ships with macOS and Windows, so the default always renders. Replace with
  // your own PostScript names (ae_text action=fonts lists what is installed).
  fonts: { body: "ArialMT", heading: "Arial-BoldMT", fallback: "ArialMT" },
  formats: {
    h1080p30: { width: 1920, height: 1080, fps: 30, safeMargin: 86 },
    v1080x1920p60: { width: 1080, height: 1920, fps: 60, safeMargin: 72 },
    v1080x1920p30: { width: 1080, height: 1920, fps: 30, safeMargin: 72 },
  },
  /** Seconds. */
  durations: { xs: 0.16, sm: 0.2, md: 0.32, lg: 0.5, xl: 0.85 },
  typeScale: {
    title_l: { size: 96, leading: 100, tracking: -20 },
    title_m: { size: 64, leading: 70, tracking: -10 },
    title_s: { size: 44, leading: 50, tracking: 0 },
    body_l: { size: 32, leading: 40, tracking: 0 },
    body_m: { size: 28, leading: 40, tracking: 0 },
    label: { size: 19, leading: 24, tracking: 20 },
    caption: { size: 28, leading: 40, tracking: 0 },
  },
  patterns: {
    confirmed_entry: { description: "Opacity 0→1 plus Y +18px→0 (transforms and opacity only)", duration: 0.32, ease: "power3_out", risePx: 18 },
    confirmed_exit: { description: "Opacity 1→0 plus Y 0→-12px", duration: 0.2, ease: "power2_in_out", risePx: -12 },
    card_travel: { description: "Card slides +630px in X", duration: 0.85, ease: "power3_in_out", travelPx: 630 },
    zoom_punch: { description: "Scale 1→1.09→1 (zoom-cut)", duration: 0.33, ease: "snappy", peakScale: 109 },
    letter_stagger: { description: "Letters appear left to right", perLetter: 0.032, duration: 0.32, ease: "power3_out" },
    word_reveal: { description: "Word appears 0.16s after onset, 0.2s fade to 95% opacity", latency: 0.16, fade: 0.2, opacity: 95 },
    push_25d: { description: "2.5D push on stills 4.5-6% over the shot, pre-scaled 2x for subpixel motion", amountPct: [4.5, 6], preScale: 2 },
  },
  rules: [],
};

/** Rules that hold for any brand. A brand file's `rules` are appended to these. */
export const GENERIC_RULES = [
  "Animate only transform and opacity (never size/position via effects when a transform does it).",
  "Text on a colored surface uses that role's text color (accent → accentText, secondary → secondaryText, tertiary → tertiaryText); check contrast with ae_text action=legibility.",
  "Use the brand fonts by PostScript name; if a font reads back substituted, report it instead of shipping the fallback.",
  "Default shot rhythm 2.5–4 s; deliberate holds 4 s+ on silence beats.",
  "Captions: only already-spoken words on screen (accumulate per turn).",
  "Glow/halo elements need a canvas ~1.45x the element so the halo is not clipped.",
  "Before an outro or end card crosses in, the picture must already be black: filler black + the outro's own head black ≥ its crossfade.",
] as const;

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export class BrandError extends Error {
  constructor(
    message: string,
    readonly path: string | null,
  ) {
    super(message);
    this.name = "BrandError";
  }
}

export interface BrandStatus {
  /** "env" = AE_MCP_BRAND_FILE, "data-dir" = <data dir>/brand.json, "default" = bundled. */
  source: "env" | "data-dir" | "default";
  path: string | null;
  ok: boolean;
  error?: string;
  name?: string;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Objects merge recursively; arrays and scalars from `over` replace. */
export function deepMerge<T>(base: T, over: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(over)) return (over === undefined ? base : over) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = k in out ? deepMerge(out[k], v) : v;
  return out as T;
}

function formatIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 12)
    .map((i) => `  - ${i.path.length ? i.path.join(".") : "(root)"}: ${i.message}`)
    .join("\n");
}

function normaliseHex(b: Brand): Brand {
  const colors = Object.fromEntries(Object.entries(b.colors).map(([k, v]) => [k, (v.startsWith("#") ? v : `#${v}`).toUpperCase()])) as Brand["colors"];
  return { ...b, colors };
}

/** Parse + validate a brand profile (already-parsed JSON). Throws BrandError with every problem listed. */
export function parseBrand(raw: unknown, path: string | null = null): Brand {
  const where = path ?? "brand profile";
  const file = BrandFileSchema.safeParse(raw);
  if (!file.success) throw new BrandError(`Invalid brand file ${where}:\n${formatIssues(file.error)}\nSee brand.example.json for the expected keys.`, path);
  const merged = BrandSchema.safeParse(deepMerge(DEFAULT_BRAND, file.data));
  if (!merged.success) throw new BrandError(`Invalid brand file ${where}:\n${formatIssues(merged.error)}\nSee brand.example.json for the expected keys.`, path);
  return normaliseHex(merged.data);
}

/** Where the brand profile comes from for this environment (no file reads beyond existsSync). */
export function brandFilePath(env: NodeJS.ProcessEnv = process.env): { source: BrandStatus["source"]; path: string | null } {
  const explicit = env.AE_MCP_BRAND_FILE?.trim();
  if (explicit) return { source: "env", path: resolve(explicit) };
  const dataDir = env.AE_MCP_DATA_DIR?.trim() || getDefaultDataDir(env);
  const candidate = join(dataDir, "brand.json");
  if (existsSync(candidate)) return { source: "data-dir", path: candidate };
  return { source: "default", path: null };
}

/** Load the brand for `env`. Throws BrandError (clear, multi-line) when the file is missing or invalid. */
export function loadBrand(env: NodeJS.ProcessEnv = process.env): { brand: Brand; source: BrandStatus["source"]; path: string | null } {
  const { source, path } = brandFilePath(env);
  if (!path) return { brand: DEFAULT_BRAND, source, path };
  if (!existsSync(path)) throw new BrandError(`Brand file not found: ${path} (from AE_MCP_BRAND_FILE). Unset it to use the bundled neutral default, or copy brand.example.json there.`, path);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new BrandError(`Brand file ${path} is not valid JSON: ${e instanceof Error ? e.message : String(e)}`, path);
  }
  return { brand: parseBrand(raw, path), source, path };
}

// Cache keyed by path + mtime so edits to brand.json apply without restarting the server.
let cache: { key: string; brand?: Brand; error?: BrandError; source: BrandStatus["source"]; path: string | null } | null = null;

function cached(): NonNullable<typeof cache> {
  const { source, path } = brandFilePath();
  let mtime = 0;
  try {
    if (path) mtime = statSync(path).mtimeMs;
  } catch {
    mtime = -1;
  }
  const key = `${path ?? "<default>"}@${mtime}`;
  if (cache && cache.key === key) return cache;
  try {
    const r = loadBrand();
    cache = { key, brand: r.brand, source: r.source, path: r.path };
  } catch (e) {
    cache = { key, error: e instanceof BrandError ? e : new BrandError(String(e), path), source, path };
  }
  return cache;
}

/** The active brand. Throws BrandError when the configured file is invalid. */
export function getBrand(): Brand {
  const c = cached();
  if (c.error) throw c.error;
  return c.brand!;
}

/** The active brand, or the bundled default when the configured file is invalid (for schemas and docs). */
export function getBrandOrDefault(): Brand {
  const c = cached();
  return c.brand ?? DEFAULT_BRAND;
}

export function brandStatus(): BrandStatus {
  const c = cached();
  return c.error ? { source: c.source, path: c.path, ok: false, error: c.error.message } : { source: c.source, path: c.path, ok: true, name: c.brand?.name };
}

/** Test hook. */
export function resetBrandCache(): void {
  cache = null;
}

// ---------------------------------------------------------------------------
// Motion tokens (brand-independent views)
// ---------------------------------------------------------------------------

/**
 * Every named ease (house/GSAP, easings.net, Carbon, Material, Fluent, Atlassian, Polaris)
 * as cubic-bezier plus KeyframeEase influences at speed 0. Derived from src/motion/eases.ts,
 * the single source of truth; do not add rows here.
 */
export const EASE_TOKENS: Record<string, { bezier: [number, number, number, number]; inInfluence: number; outInfluence: number; role: string; source: string; note?: string }> = Object.fromEntries(
  Object.entries(EASES).map(([name, e]) => {
    const inf = bezierToInfluence(e.bezier);
    return [name, { bezier: e.bezier, inInfluence: inf.inInfluence, outInfluence: inf.outInfluence, role: e.role, source: e.source, ...(e.note ? { note: e.note } : {}) }];
  }),
);

/** Motion registers (functional_ui | product_video) with duration bands, stagger caps and default eases. */
export const MOTION_REGISTERS = REGISTERS;

/** SaaS / product video house style (opinion). */
export const HOUSE_STYLE = SAAS_VIDEO_STYLE;

/** Everything motion_tokens action=get returns. */
export function motionTokens(brand: Brand = getBrand()) {
  const status = brandStatus();
  return {
    brand: { name: brand.name ?? (status.source === "default" ? "Neutral default (bundled)" : null), source: status.source, path: status.path },
    colors: brand.colors,
    fonts: brand.fonts,
    formats: brand.formats,
    durations: brand.durations,
    eases: EASE_TOKENS,
    registers: MOTION_REGISTERS,
    patterns: brand.patterns,
    typeScale: brand.typeScale,
    rules: [...GENERIC_RULES, ...brand.rules],
    houseStyle: HOUSE_STYLE,
    resources: ["motion://tokens/easings", "motion://tokens/durations", "motion://tokens/staggers", "motion://tokens/distance-duration", "motion://ae/ease-conversion", "motion://taxonomy/{registers|intents|devices|archetypes}", "motion://house-style/saas-video"],
    configure: "Set AE_MCP_BRAND_FILE to a JSON brand profile (or drop brand.json in the data dir, default ~/.ae-mcp). Only the keys you change are needed; see brand.example.json.",
  };
}

/** Resolve an ease token to a KeyframeEase-style spec (influences; speed 0 = symmetric). Delegates to motion/eases. */
export function resolveEaseToken(token: string): { name: string; inInfluence: number; outInfluence: number; inSpeed: number; outSpeed: number; bezier: [number, number, number, number]; role: string; overshoots?: boolean } {
  const e = resolveNamedEase(token);
  if (!e) throw new Error(`Unknown ease "${token}". Known: ${Object.keys(EASES).join(", ")}`);
  const inf = bezierToInfluence(e.bezier);
  return { name: e.name, inInfluence: inf.inInfluence, outInfluence: inf.outInfluence, inSpeed: 0, outSpeed: 0, bezier: e.bezier, role: e.role, ...(e.overshoots ? { overshoots: true } : {}) };
}

/** Named ease → {in/outInfluence, speed 0} for __setKeys; objects pass through; unknown strings go to the JSX resolver. */
export function easeFor(token: unknown): unknown {
  if (typeof token !== "string") return token ?? { inInfluence: 64.5, outInfluence: 21.5 };
  try {
    const e = resolveEaseToken(token);
    return { inInfluence: e.inInfluence, outInfluence: e.outInfluence, inSpeed: 0, outSpeed: 0 };
  } catch {
    return token;
  }
}
