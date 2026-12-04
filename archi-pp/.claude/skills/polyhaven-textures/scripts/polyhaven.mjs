#!/usr/bin/env node
// Poly Haven helper for Claude Code — search, preview and download CC0 PBR textures.
// Node 18+ (uses global fetch). No dependencies.
//
//   node polyhaven.mjs categories
//   node polyhaven.mjs search <words...> [--category=brick] [--limit=15]
//   node polyhaven.mjs thumbs <id...> [--out=.polyhaven/thumbs]
//   node polyhaven.mjs maps <id>
//   node polyhaven.mjs download <id> [--res=1k|2k|4k] [--maps=diffuse,nor_gl,rough,ao,arm,disp] [--out=public/textures]

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const API = "https://api.polyhaven.com";
// Poly Haven's API terms ask for a User-Agent that names your software.
const UA = process.env.POLYHAVEN_UA || "threejs-project-claude-code/1.0";

const args = process.argv.slice(2);
const cmd = args[0];
const flags = Object.fromEntries(
  args.filter((a) => a.startsWith("--")).map((a) => {
    const [k, ...v] = a.slice(2).split("=");
    return [k, v.join("=") || true];
  })
);
const positional = args.slice(1).filter((a) => !a.startsWith("--"));

async function getJSON(path) {
  const res = await fetch(API + path, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} on ${path}`);
  return res.json();
}

async function download(url, dest) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${res.status} on ${url}`);
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
}

// Friendly aliases -> Poly Haven map keys (matched case-insensitively)
const ALIASES = {
  diffuse: ["diffuse", "diff", "color", "albedo"],
  nor_gl: ["nor_gl"],          // OpenGL normal = what three.js expects
  rough: ["rough", "roughness"],
  ao: ["ao"],
  arm: ["arm"],                // R=AO, G=Roughness, B=Metal (matches three.js channels)
  disp: ["displacement", "disp", "height"],
  metal: ["metal", "metalness"],
  bump: ["bump"],
};

function resolveMapKey(files, alias) {
  const keys = Object.keys(files);
  const candidates = ALIASES[alias.toLowerCase()] || [alias.toLowerCase()];
  return keys.find((k) => candidates.includes(k.toLowerCase()));
}

async function main() {
  switch (cmd) {
    case "categories": {
      const cats = await getJSON("/categories/textures");
      Object.entries(cats)
        .sort((a, b) => b[1] - a[1])
        .forEach(([c, n]) => console.log(`${c.padEnd(24)} ${n}`));
      break;
    }

    case "search": {
      const q = positional.join(" ").toLowerCase().split(/\s+/).filter(Boolean);
      const cat = flags.category ? `&c=${encodeURIComponent(flags.category)}` : "";
      const assets = await getJSON(`/assets?t=textures${cat}`);
      const limit = Number(flags.limit || 15);
      const hits = Object.entries(assets)
        .map(([id, a]) => {
          const hay = [id, a.name, ...(a.tags || []), ...(a.categories || [])].join(" ").toLowerCase();
          const score = q.length ? q.filter((w) => hay.includes(w)).length : 1;
          return { id, a, score };
        })
        .filter((h) => h.score > 0)
        .sort((x, y) => y.score - x.score || (y.a.download_count || 0) - (x.a.download_count || 0))
        .slice(0, limit);
      if (!hits.length) return console.log("No match. Try other words or `categories`.");
      for (const { id, a } of hits) {
        console.log(`${id}\n  name: ${a.name} | downloads: ${a.download_count}\n  categories: ${(a.categories || []).join(", ")}\n  tags: ${(a.tags || []).join(", ")}\n  page: https://polyhaven.com/a/${id}`);
      }
      break;
    }

    case "thumbs": {
      const out = flags.out || ".polyhaven/thumbs";
      await mkdir(out, { recursive: true });
      for (const id of positional) {
        let url = `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=256&height=256`;
        try {
          const info = await getJSON(`/info/${id}`);
          // API thumbnails are webp by default; ask for png so Claude Code can view them
          if (info.thumbnail_url) url = info.thumbnail_url.replace(/format=webp/, "format=png");
        } catch {}
        const dest = join(out, `${id}.png`);
        await download(url, dest);
        console.log(dest);
      }
      break;
    }

    case "maps": {
      const files = await getJSON(`/files/${positional[0]}`);
      for (const [key, byRes] of Object.entries(files)) {
        if (typeof byRes !== "object") continue;
        console.log(`${key.padEnd(16)} ${Object.keys(byRes).join(", ")}`);
      }
      break;
    }

    case "download": {
      const id = positional[0];
      if (!id) throw new Error("usage: download <id>");
      const res = flags.res || "1k";
      const wanted = String(flags.maps || "diffuse,nor_gl,arm,disp").split(",");
      const out = join(flags.out || "public/textures", id);
      await mkdir(out, { recursive: true });

      const files = await getJSON(`/files/${id}`);
      const manifest = { id, resolution: res, source: `https://polyhaven.com/a/${id}`, license: "CC0", maps: {} };

      for (const alias of wanted) {
        const key = resolveMapKey(files, alias);
        if (!key) { console.warn(`! map "${alias}" not available for ${id}`); continue; }
        const byRes = files[key][res];
        if (!byRes) { console.warn(`! ${key} has no ${res} (has: ${Object.keys(files[key]).join(", ")})`); continue; }
        const fmt = byRes.jpg ? "jpg" : byRes.png ? "png" : Object.keys(byRes)[0];
        const file = `${id}_${alias}_${res}.${fmt}`;
        await download(byRes[fmt].url, join(out, file));
        manifest.maps[alias] = file;
        console.log(`✓ ${join(out, file)}`);
      }
      await writeFile(join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
      console.log(`✓ ${join(out, "manifest.json")}`);
      break;
    }

    default:
      console.log("commands: categories | search <words> | thumbs <id...> | maps <id> | download <id> [--res=1k] [--maps=...] [--out=dir]");
  }
}

main().catch((e) => { console.error("Error:", e.message); process.exit(1); });
