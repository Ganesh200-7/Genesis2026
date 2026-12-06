import fs from "fs";
import os from "os";
import path from "path";

export interface AisheCollegeRecord {
  aisheId: string;
  name: string;
  state: string;
  district: string;
  university: string;
  collegeType: string;
  management: string;
  address: string;
  specialisedIn: string;
}

function resolveAisheCachePath(slug: string): string | null {
  if (slug === "andhra_pradesh") {
    const apCandidates = [
      ...(typeof __dirname !== "undefined"
        ? [
            path.resolve(__dirname, "../../prisma/ap_aishe_colleges.json"),
            path.resolve(__dirname, "../../../prisma/ap_aishe_colleges.json"),
          ]
        : []),
      path.resolve(process.cwd(), "prisma/ap_aishe_colleges.json"),
      path.resolve(process.cwd(), "backend/prisma/ap_aishe_colleges.json"),
    ];
    return apCandidates.find((p) => fs.existsSync(p)) ?? null;
  }
  const cacheDirs = [
    ...(typeof __dirname !== "undefined"
      ? [
          path.resolve(__dirname, "../../prisma"),
          path.resolve(__dirname, "../../../prisma"),
        ]
      : []),
    path.resolve(process.cwd(), "prisma"),
    path.resolve(process.cwd(), "backend/prisma"),
  ];
  for (const dir of cacheDirs) {
    const candidate = path.join(dir, `aishe_cache_${slug}.json`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export async function extractStateFromAishePdf(stateName: string): Promise<AisheCollegeRecord[]> {
  const slug = stateName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const cachePath = resolveAisheCachePath(slug);

  if (cachePath) {
    const raw = fs.readFileSync(cachePath, "utf-8");
    const parsed = JSON.parse(raw) as AisheCollegeRecord[];
    if (parsed.length > 0) return parsed;
  }

  const pdfPath =
    typeof __dirname !== "undefined"
      ? path.resolve(__dirname, "../../../College Institution AISHE Code.pdf")
      : path.resolve(process.cwd(), "College Institution AISHE Code.pdf");

  if (!fs.existsSync(pdfPath)) {
    throw new Error(`AISHE PDF not found at ${pdfPath}`);
  }

  // Lazy-load internal parser to bypass pdf-parse/index.js debug self-test on serverless bundlers
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdf = require("pdf-parse/lib/pdf-parse.js");
  const buffer = fs.readFileSync(pdfPath);
  const statePages: string[] = [];

  await pdf(buffer, {
    pagerender: async (pageData: { getTextContent: () => Promise<{ items: Array<{ str: string }> }> }) => {
      const textContent = await pageData.getTextContent();
      const pageText = textContent.items.map((i) => i.str).join("\n");
      if (pageText.includes(stateName)) {
        statePages.push(pageText);
      }
      return "";
    },
  });

  const records: AisheCollegeRecord[] = [];
  const seen = new Set<string>();

  const fullText = statePages.join("\n");
  const blocks = fullText.split(/\(Id:\s*(C-\s*\d+)\)/);

  for (let i = 0; i < blocks.length - 1; i += 2) {
    const block = blocks[i];
    const rawId = blocks[i + 1].replace(/\s+/g, "");
    if (!block.includes(stateName) || seen.has(rawId)) continue;

    const stIdx = block.lastIndexOf(stateName);
    const segment = block.slice(stIdx);
    const lines = segment
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 4) continue;

    const district = lines[1] || stateName;
    const uniLineIdx = lines.findIndex((l) => l.includes("(Id: U-"));
    const university =
      uniLineIdx !== -1
        ? lines.slice(Math.max(2, uniLineIdx - 1), uniLineIdx + 1).join(" ")
        : "State University";

    let nameStartIdx = Math.max(0, lines.length - 4);
    for (let idx = lines.length - 1; idx >= 0; idx--) {
      const l = lines[idx];
      if (
        /^\d{4}$/.test(l) ||
        l === "No" ||
        l === "Yes" ||
        l.startsWith("http") ||
        l.startsWith("www.") ||
        l === "Engineering & Technology" ||
        l === "Management" ||
        l === "General" ||
        l === "Pharmacy" ||
        l === "Education" ||
        l === "Nursing"
      ) {
        nameStartIdx = idx + 1;
        break;
      }
    }
    const name = lines
      .slice(nameStartIdx)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!name || name.length < 3) continue;

    const nextBlock = blocks[i + 2] || "";
    const nextLines = nextBlock
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const collegeType = nextLines[0] || "Affiliated College";
    const management = nextLines[1] || "Private";

    seen.add(rawId);
    records.push({
      aisheId: rawId,
      name,
      state: stateName,
      district,
      university: university.replace(/\s+/g, " ").trim(),
      collegeType,
      management,
      address: `${district}, ${stateName}`,
      specialisedIn: segment.toLowerCase().includes("engineering")
        ? "Engineering & Technology"
        : "Higher Education",
    });
  }

  const writeCacheDir = process.env.VERCEL
    ? os.tmpdir()
    : path.resolve(__dirname, "../../prisma");
  const writeCachePath =
    slug === "andhra_pradesh"
      ? path.join(writeCacheDir, "ap_aishe_colleges.json")
      : path.join(writeCacheDir, `aishe_cache_${slug}.json`);
  fs.writeFileSync(writeCachePath, JSON.stringify(records, null, 2), "utf-8");
  return records;
}

export async function extractAndhraPradeshFromAishePdf(): Promise<AisheCollegeRecord[]> {
  return extractStateFromAishePdf("Andhra Pradesh");
}

if (!process.env.VERCEL && typeof require !== "undefined" && require.main === module) {
  extractAndhraPradeshFromAishePdf()
    .then((recs) => {
      console.log(`Extracted ${recs.length} Andhra Pradesh colleges from AISHE PDF.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
