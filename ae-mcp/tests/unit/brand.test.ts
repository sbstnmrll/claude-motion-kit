import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { BrandError, DEFAULT_BRAND, GENERIC_RULES, brandStatus, deepMerge, getBrand, loadBrand, motionTokens, parseBrand, resetBrandCache } from "../../src/brand/tokens.js";
import { variantColors } from "../../src/tools/motion.js";
import { collectTools, createContext } from "../../src/server.js";
import { loadConfig } from "../../src/config.js";
import { resolveCapabilities } from "../../src/security/index.js";

const root = resolve(__dirname, "../..");
let dir: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "ae-mcp-brand-"));
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("brand profile", () => {
  const saved = { file: process.env.AE_MCP_BRAND_FILE, data: process.env.AE_MCP_DATA_DIR };
  afterEach(() => {
    if (saved.file === undefined) delete process.env.AE_MCP_BRAND_FILE;
    else process.env.AE_MCP_BRAND_FILE = saved.file;
    if (saved.data === undefined) delete process.env.AE_MCP_DATA_DIR;
    else process.env.AE_MCP_DATA_DIR = saved.data;
    resetBrandCache();
  });

  it("the bundled default is valid and uses semantic color roles", () => {
    const b = parseBrand({});
    expect(b).toEqual(DEFAULT_BRAND);
    expect(Object.keys(b.colors).sort()).toEqual(["accent", "accentText", "background", "danger", "secondary", "secondaryText", "success", "tertiary", "tertiaryText", "text", "warning"]);
    expect(Object.keys(b.formats)).toEqual(["h1080p30", "v1080x1920p60", "v1080x1920p30"]);
    expect(b.fonts.heading).toBe("Arial-BoldMT");
  });

  it("brand.example.json parses and matches the bundled default (except meta and rules)", () => {
    const raw = JSON.parse(readFileSync(join(root, "brand.example.json"), "utf8"));
    const b = parseBrand(raw, "brand.example.json");
    const strip = (x: Record<string, unknown>) => {
      const { name: _n, description: _d, notes: _o, rules: _r, $schema: _s, ...rest } = x;
      void _n, _d, _o, _r, _s;
      return rest;
    };
    expect(strip(b as unknown as Record<string, unknown>)).toEqual(strip(DEFAULT_BRAND as unknown as Record<string, unknown>));
    expect(b.rules.length).toBeGreaterThan(0);
  });

  it("a partial file deep-merges over the default; arrays replace; hex is normalised", () => {
    const b = parseBrand({ colors: { accent: "ff0066" }, fonts: { heading: "Inter-Bold" }, formats: { square1080: { width: 1080, height: 1080, fps: 30, safeMargin: 60 } }, rules: ["Logo bottom-right."] });
    expect(b.colors.accent).toBe("#FF0066");
    expect(b.colors.accentText).toBe(DEFAULT_BRAND.colors.accentText);
    expect(b.fonts).toEqual({ ...DEFAULT_BRAND.fonts, heading: "Inter-Bold" });
    expect(Object.keys(b.formats)).toContain("h1080p30");
    expect(b.formats.square1080.width).toBe(1080);
    expect(b.patterns.confirmed_entry.ease).toBe("power3_out");
    expect(b.rules).toEqual(["Logo bottom-right."]);
    expect(motionTokens(b).rules).toEqual([...GENERIC_RULES, "Logo bottom-right."]);
  });

  it("deepMerge leaves the base untouched", () => {
    const base = { a: { b: 1, c: [1, 2] } };
    const out = deepMerge(base, { a: { c: [3] } });
    expect(out).toEqual({ a: { b: 1, c: [3] } });
    expect(base.a.c).toEqual([1, 2]);
  });

  it("an invalid file lists every problem with its path", () => {
    let e: unknown;
    try {
      parseBrand({ colors: { accent: "yellow", brandYellow: "#DDFF00" }, formats: { tall: { width: 1080 } }, patterns: { confirmed_entry: { ease: "wobbly" } } }, "/tmp/brand.json");
    } catch (x) {
      e = x;
    }
    expect(e).toBeInstanceOf(BrandError);
    const msg = (e as Error).message;
    expect(msg).toMatch(/\/tmp\/brand\.json/);
    expect(msg).toMatch(/colors\.accent: expected a hex color/);
    expect(msg).toMatch(/brandYellow/);
    expect(msg).toMatch(/brand\.example\.json/);
  });

  it("checks merged shapes too (a new format needs every field; eases must exist)", () => {
    expect(() => parseBrand({ formats: { tall: { width: 1080 } } })).toThrow(/formats\.tall\.height/);
    expect(() => parseBrand({ patterns: { confirmed_entry: { ease: "wobbly" } } })).toThrow(/patterns\.confirmed_entry\.ease: unknown ease/);
  });

  it("loads from AE_MCP_BRAND_FILE, then <data dir>/brand.json, else the default", () => {
    const env = { AE_MCP_DATA_DIR: join(dir, "data") } as NodeJS.ProcessEnv;
    expect(loadBrand(env).source).toBe("default");

    const file = join(dir, "custom.json");
    writeFileSync(file, JSON.stringify({ name: "Custom", colors: { accent: "#123456" } }));
    const fromEnv = loadBrand({ ...env, AE_MCP_BRAND_FILE: file });
    expect(fromEnv.source).toBe("env");
    expect(fromEnv.brand.colors.accent).toBe("#123456");

    expect(() => loadBrand({ ...env, AE_MCP_BRAND_FILE: join(dir, "nope.json") })).toThrow(/Brand file not found/);

    const bad = join(dir, "bad.json");
    writeFileSync(bad, "{ not json");
    expect(() => loadBrand({ ...env, AE_MCP_BRAND_FILE: bad })).toThrow(/not valid JSON/);

    const dataDir = join(dir, "data2");
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(join(dataDir, "brand.json"), JSON.stringify({ colors: { background: "#101010" } }));
    const fromData = loadBrand({ AE_MCP_DATA_DIR: dataDir } as NodeJS.ProcessEnv);
    expect(fromData.source).toBe("data-dir");
    expect(fromData.brand.colors.background).toBe("#101010");
  });

  it("getBrand throws on an invalid file while brandStatus reports it and the schema default stays usable", () => {
    const bad = join(dir, "invalid.json");
    writeFileSync(bad, JSON.stringify({ colors: { accent: 12 } }));
    process.env.AE_MCP_BRAND_FILE = bad;
    resetBrandCache();
    expect(() => getBrand()).toThrow(BrandError);
    const st = brandStatus();
    expect(st.ok).toBe(false);
    expect(st.error).toMatch(/colors\.accent/);
  });

  it("lower-third variants map to color roles, text on each surface uses its text role", () => {
    const c = DEFAULT_BRAND.colors;
    expect(variantColors("accent", c)).toEqual({ bg: c.accent, fg: c.accentText, accent: c.background });
    expect(variantColors("secondary", c)).toEqual({ bg: c.secondary, fg: c.secondaryText, accent: c.accent });
    expect(variantColors("tertiary", c)).toEqual({ bg: c.tertiary, fg: c.tertiaryText, accent: c.secondary });
    expect(variantColors("dark", c)).toEqual({ bg: c.background, fg: c.text, accent: c.accent });
  });
});

describe("tool registry", () => {
  const ctx = createContext(loadConfig({ AE_MCP_DATA_DIR: join(tmpdir(), "ae-mcp-registry-test") } as NodeJS.ProcessEnv), resolveCapabilities("inspect,edit,export,filesystem,unsafe-script"));
  const names = Object.keys(collectTools(ctx));

  it("exposes the brand layer as motion_* tools and nothing brand-named", () => {
    for (const n of ["motion_tokens", "motion_comp", "motion_lower_third", "motion_type", "motion_captions", "motion_push_25d", "motion_grade", "motion_outro", "motion_conform", "motion_ui_composite", "motion_board_review"]) expect(names, n).toContain(n);
    expect(names.filter((n) => /^sil/i.test(n))).toEqual([]);
  });

  it("motion_tokens returns the active profile without touching After Effects", async () => {
    const tools = collectTools(ctx);
    const r = await tools.motion_tokens.handler({ action: "get" });
    expect(r.success).toBe(true);
    const d = r.data as ReturnType<typeof motionTokens>;
    expect(d.colors.accent).toMatch(/^#[0-9A-F]{6}$/);
    expect(d.rules.length).toBeGreaterThanOrEqual(GENERIC_RULES.length);
    const e = await tools.motion_tokens.handler({ action: "resolve_ease", token: "house.snappy" });
    expect((e.data as { name: string }).name).toBe("snappy");
  });
});
