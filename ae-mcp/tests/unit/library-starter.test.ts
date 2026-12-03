import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildLibraryScript, hashJsx, normaliseEntry, zodShapeFor } from "../../src/tools/library.js";

const dir = resolve(__dirname, "../../library-starter");
const files = readdirSync(dir).filter((f) => f.endsWith(".json"));

describe("library-starter", () => {
  it("ships the seven generic entries", () => {
    expect(files.map((f) => f.replace(/\.json$/, "")).sort()).toEqual(["copy_layers_to_comp", "corner_pin_from_json", "frame_blend_layer", "layers_active_at", "remap_timeline", "ripple_shift", "shift_layers_after"]);
  });

  for (const f of files) {
    it(`${f} loads, hashes and builds a script`, () => {
      const raw = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const e = normaliseEntry(raw);
      expect(e).not.toBeNull();
      expect(e!.name).toBe(f.replace(/\.json$/, ""));
      expect(e!.hash).toBe(hashJsx(e!.jsx));
      expect(e!.promoted).toBe(true);
      expect(e!.uses).toBe(0);
      expect(e!.jsx).toMatch(/__result\s*\(/);
      // English only, no usage stats or timestamps baked in.
      expect(e!.description).not.toMatch(/[áéíóúñ]/i);
      expect(raw.uses).toBeUndefined();
      expect(raw.createdAt).toBeUndefined();
      // Every required param can be supplied and the script builds.
      const params: Record<string, unknown> = {};
      for (const [k, p] of Object.entries(e!.params)) if (p.required) params[k] = p.type === "number" ? 1 : p.type === "array" ? [] : "x";
      expect(buildLibraryScript(e!, params)).toContain(`Library: ${e!.name}`);
      expect(Object.keys(zodShapeFor(e!))).toEqual(Object.keys(e!.params));
    });
  }

  it("normaliseEntry rejects entries without name or jsx", () => {
    expect(normaliseEntry({ name: "x" })).toBeNull();
    expect(normaliseEntry(null)).toBeNull();
  });
});
