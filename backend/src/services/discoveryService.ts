import { env } from "../config/env";
import { extractStateFromAishePdf } from "../utils/extractAishePdf";

export interface DiscoveredProgramme {
  programme: string;
  level: string;
  course: string;
  intake: number | null;
}

export interface DiscoveredCollege {
  aicteId: string;
  name: string;
  collegeCode: string;
  collegeType: string;
  affiliation: string | null;
  website: string | null;
  city: string;
  district: string;
  state: string;
  address: string | null;
  programmes: DiscoveredProgramme[];
  branches: string[];
  totalIntake: number | null;
  sourceUrl: string;
  verificationStatus: string;
  retrievedAt: Date;
}

interface StateInstitutionItem {
  aicte_id: string;
  institute_name: string;
  address?: string;
  district?: string;
  institution_type?: string;
  women?: string;
  programmes?: Array<{
    programme?: string;
    level?: string;
    course?: string;
    intake?: string | number;
  }>;
}

interface InstitutionDetailResponse {
  source?: string;
  id: string;
  name: string;
  university?: string;
  state: string;
  district: string;
  address?: string;
  programmes?: Array<{
    programme?: string;
    level?: string;
    course?: string;
    intake?: string | number;
    enrollment?: string;
    placement?: string;
  }>;
}

// Verified official websites from JNTUA & Andhra Pradesh institutional directory ONLY
// For all remaining colleges, website is null ("Website unavailable" in UI)
const VERIFIED_OFFICIAL_WEBSITES: Record<string, string> = {
  // Anantapur
  "ANANTHA LAKSHMI INSTITUTE OF TECHNOLOGY SCIENCES": "https://www.alits.ac.in",
  "CHIRANJEEVI REDDY INSTITUTE OF ENGINEERING AND TECHNOLOGY": "http://www.crit.ac.in",
  "GATES INSTITUTE OF TECHNOLOGY": "http://www.gatesit.ac.in",
  "P V K K INSTITUTE OF TECHNOLOGY": "http://www.pvkkit.ac.in",
  "SIR C V RAMAN INSTITUTE OF TECHNOLOGY SCIENCES": "http://www.scvrits.com",
  "SRI KRISHNADEVARAYA UNIVERSITY COLLEGE OF ENGINEERING": "http://www.skdengg.ac.in",
  "SRI VENKATESWARA INSTITUTE OF TECHNOLOGY": "http://svitatp.ac.in",
  "SRINIVASA RAMANUJAN INSTITUTE OF TECHNOLOGY": "http://www.srit.ac.in",
  "TADIPATRI ENGINEERING COLLEGE": "http://www.tec.ac.in",
  // YSR / Kadapa
  "ACHARYA COLLEGE OF ENGINEERING": "http://www.acharyaedu.com",
  "GLOBAL COLLEGE OF ENGINEERING AND TECHNOLOGY": "http://www.glbc.ac.in",
  "GOUTHAMI INSTITUTE OF TECHNOLOGY MANAGEMENT FOR WOMEN": "http://www.gitamw.ac.in",
  "ANNAMACHARYA INSTITUTE OF TECHNOLOGY AND SCIENCES": "http://www.aitskadapa.ac.in",
  "K S R M COLLEGE OF ENGINEERING": "https://www.ksrmce.ac.in",
  "KANDULA LAKSHUMMA MEMORIAL COLLEGE OF ENGINEERING FOR WOMEN": "http://www.klmcew.ac.in",
  "KANDULA OBULA REDDY MEMORIAL COLLEGE OF ENGINEERING": "http://www.kormce.ac.in",
  "CHAITANYA BHARATHI INSTITUTE OF TECHNOLOGY": "http://www.cbit.edu.in",
  // Kurnool
  "ASHOKA WOMEN S ENGINEERING COLLEGE": "https://www.ashokacollege.in",
  "ASHOKA WOMENS ENGINEERING COLLEGE": "https://www.ashokacollege.in",
  "BHEEMA INSTITUTE OF TECHNOLOGY AND SCIENCE": "http://www.bitsadoni.com",
  "BRINDAVAN INSTITUTE OF TECHNOLOGY AND SCIENCE": "http://www.bitskurnool.edu.in",
  "DR K V SUBBA REDDY INSTITUTE OF TECHNOLOGY": "http://www.drkvsrit.in",
  "G PULLA REDDY ENGINEERING COLLEGE": "https://www.gprec.ac.in",
  "G PULLAIAH COLLEGE OF ENGINEERING AND TECHNOLOGY": "http://www.gpcet.ac.in",
  "RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING TECHNOLOGY": "http://www.rgitnandyal.com",
  "RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING AND TECHNOLOGY": "http://www.rgitnandyal.com",
  "RAVINDRA COLLEGE OF ENGINEERING FOR WOMEN": "http://www.recw.ac.in",
  "SANTHIRAM ENGINEERING COLLEGE": "http://www.srecnandyal.com",
  "ST JOHNS COLLEGE OF ENGINEERING TECHNOLOGY": "http://www.sjcet.ac.in",
  "ST JOHNS COLLEGE OF ENGINEERING AND TECHNOLOGY": "http://www.sjcet.ac.in",
  // Prakasam
  "A1 GLOBAL INSTITUTE OF ENGINEERING TECHNOLOGY": "http://www.a1global.ac.in",
  "ABR COLLEGE OF ENGINEERING AND TECHNOLOGY": "https://abrcet.edu.in",
  "BUCHEPALLI VENKAYAMMA SUBBAREDDY ENGINEERING COLLEGE": "http://www.bvsr.ac.in",
  "CHIRALA ENGINEERING COLLEGE": "https://www.cecc.co.in",
  "PRAKASAM ENGINEERING COLLEGE": "http://www.prakasamec.com",
};

export function lookupVerifiedOfficialWebsite(collegeName: string): string | null {
  const normalized = collegeName
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (const [key, url] of Object.entries(VERIFIED_OFFICIAL_WEBSITES)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return url;
    }
  }
  return null;
}

const AGGREGATOR_DOMAINS = [
  "shiksha.com",
  "collegedunia.com",
  "careers360.com",
  "getmyuni.com",
  "zollege.in",
  "targetstudy.com",
  "justdial.com",
  "indcareer.com",
  "wikipedia.org",
  "facebook.com",
  "linkedin.com",
  "instagram.com",
  "youtube.com",
  "tavily.com",
];

const NEARBY_KURNOOL_DISTRICTS = ["KURNOOL", "NANDYAL", "ANANTAPUR", "YSR", "KADAPA", "PRAKASAM"];

const FALLBACK_INDIAN_STATES = [
  "Andhra Pradesh",
  "Telangana",
  "Karnataka",
  "Tamil Nadu",
  "Maharashtra",
  "Kerala",
  "Gujarat",
  "Rajasthan",
  "Uttar Pradesh",
  "Madhya Pradesh",
  "West Bengal",
  "Odisha",
  "Bihar",
  "Punjab",
  "Haryana",
  "Delhi",
].map((name) => ({ name, slug: name.toLowerCase().replace(/\s+/g, "-") }));

export async function fetchAvailableStates(): Promise<Array<{ name: string; slug: string }>> {
  try {
    const resp = await fetch(`${env.COLLEGE_API_URL}/api/institutions/states`, {
      signal: AbortSignal.timeout(8000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { states?: Array<{ name: string; slug: string }> };
      if (data.states && data.states.length > 0) {
        return data.states;
      }
    }
  } catch {
    // Fallback below
  }
  return FALLBACK_INDIAN_STATES;
}

export interface APCollegeSuggestion {
  aicteId: string;
  name: string;
  district: string;
  city: string;
  collegeType: string;
  address: string;
  branches: string[];
}

export async function fetchStateEngineeringColleges(
  stateName: string = "Andhra Pradesh"
): Promise<APCollegeSuggestion[]> {
  const cleanState = stateName.trim() || "Andhra Pradesh";
  const encodedState = encodeURIComponent(cleanState);

  // Try Indian Colleges API first for the requested state
  try {
    const stateUrl = `${env.COLLEGE_API_URL}/api/institutions/states/${encodedState}`;
    const resp = await fetch(stateUrl, { signal: AbortSignal.timeout(10000) });
    if (resp.ok) {
      const json = (await resp.json()) as { data?: StateInstitutionItem[] };
      const engItems = (json.data ?? []).filter((item) => isEngineeringCollege(item));
      if (engItems.length > 0) {
        engItems.sort((a, b) => a.institute_name.localeCompare(b.institute_name));
        return engItems.map((item) => {
          const dist = toDistrictTitle(item.district ?? cleanState);
          const branchSet = new Set<string>();
          for (const p of item.programmes ?? []) {
            if ((p.programme ?? "").toUpperCase().includes("ENGINEERING") && p.course) {
              branchSet.add(p.course);
            }
          }
          return {
            aicteId: item.aicte_id,
            name: item.institute_name,
            district: dist,
            city: dist,
            collegeType: item.institution_type || "Engineering",
            address: item.address || `${dist}, ${cleanState}`,
            branches: Array.from(branchSet),
          };
        });
      }
    }
  } catch {
    // Fallback to uploaded All-India AISHE PDF
  }

  const aisheRecords = await extractStateFromAishePdf(cleanState);
  const engItems = aisheRecords.filter(
    (r) =>
      r.specialisedIn.toLowerCase().includes("engineering") ||
      r.name.toLowerCase().includes("engineering") ||
      r.name.toLowerCase().includes("technology")
  );
  engItems.sort((a, b) => a.name.localeCompare(b.name));

  return engItems.map((item) => ({
    aicteId: item.aisheId,
    name: item.name,
    district: item.district,
    city: item.district,
    collegeType: `${item.collegeType} (${item.management})`,
    address: item.address,
    branches: ["CSE", "ECE", "EEE", "MECH", "CIVIL"],
  }));
}

export async function fetchAndhraPradeshEngineeringColleges(): Promise<APCollegeSuggestion[]> {
  return fetchStateEngineeringColleges("Andhra Pradesh");
}

/**
 * Uses Tavily ONLY for researching official college websites and placement reports,
 * NEVER for creating or retrieving primary college records.
 */
export const tavilyQuotaStatus = {
  searchCalls: 0,
  extractCalls: 0,
  cacheHits: 0,
  lastError: null as string | null,
};

interface TavilyCacheEntry {
  expiresAt: number;
  officialWebsite: string | null;
  placementFindings: Array<{
    title: string;
    url: string;
    snippet: string;
    domainType: "Official Domain" | "External Public Source";
  }>;
  extractedContent: Array<{ url: string; rawContent: string }>;
}

const tavilyResearchCache = new Map<string, TavilyCacheEntry>();
const TAVILY_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function classifyDomain(url: string): "Official Domain" | "External Public Source" {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.endsWith(".ac.in") || host.endsWith(".edu.in") || host.endsWith(".edu")) {
      return "Official Domain";
    }
  } catch {
    // ignore
  }
  return "External Public Source";
}

/**
 * Uses Tavily Search + Extract ONLY for researching official college websites,
 * placement reports, contacts, and supporting sources (with 1-hour caching & quota tracking).
 */
export async function researchOfficialWebsiteAndPlacementsWithTavily(
  collegeName: string,
  district: string,
  state: string
): Promise<{
  officialWebsite: string | null;
  placementFindings: Array<{
    title: string;
    url: string;
    snippet: string;
    domainType: "Official Domain" | "External Public Source";
  }>;
  extractedContent: Array<{ url: string; rawContent: string }>;
  cached: boolean;
}> {
  const cacheKey = `${collegeName.toLowerCase()}::${district.toLowerCase()}`;
  const cached = tavilyResearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    tavilyQuotaStatus.cacheHits += 1;
    return { ...cached, cached: true };
  }

  const officialWebsite = lookupVerifiedOfficialWebsite(collegeName);
  const placementFindings =
    env.SEARCH_PROVIDER === "tavily" && env.SEARCH_API_KEY
      ? await searchPlacementReportsWithTavily(collegeName, district, state)
      : [];

  // Use Tavily Extract on top 2 official/PDF URLs (to conserve free credits)
  const officialUrls = Array.from(
    new Set([
      ...placementFindings
        .filter((f) => f.domainType === "Official Domain" || f.url.toLowerCase().endsWith(".pdf"))
        .map((f) => f.url),
      ...(officialWebsite ? [officialWebsite] : []),
    ])
  ).slice(0, 2);

  const extractedContent =
    officialUrls.length > 0 && env.SEARCH_PROVIDER === "tavily" && env.SEARCH_API_KEY
      ? await extractPagesWithTavily(officialUrls)
      : [];

  const entry: TavilyCacheEntry = {
    expiresAt: Date.now() + TAVILY_CACHE_TTL_MS,
    officialWebsite,
    placementFindings,
    extractedContent,
  };
  tavilyResearchCache.set(cacheKey, entry);

  return { officialWebsite, placementFindings, extractedContent, cached: false };
}

async function extractPagesWithTavily(
  urls: string[]
): Promise<Array<{ url: string; rawContent: string }>> {
  try {
    tavilyQuotaStatus.extractCalls += 1;
    const resp = await fetch("https://api.tavily.com/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        api_key: env.SEARCH_API_KEY,
        urls,
      }),
    });
    if (!resp.ok) {
      tavilyQuotaStatus.lastError = `Tavily Extract HTTP ${resp.status}`;
      return [];
    }
    const data = (await resp.json()) as {
      results?: Array<{ url?: string; raw_content?: string }>;
    };
    return (data.results ?? [])
      .filter((r) => Boolean(r.url && r.raw_content))
      .map((r) => ({
        url: r.url!,
        rawContent: (r.raw_content ?? "").slice(0, 4000),
      }));
  } catch (err) {
    tavilyQuotaStatus.lastError = (err as Error).message;
    return [];
  }
}

async function searchPlacementReportsWithTavily(
  collegeName: string,
  district: string,
  state: string
): Promise<
  Array<{
    title: string;
    url: string;
    snippet: string;
    domainType: "Official Domain" | "External Public Source";
  }>
> {
  if (env.SEARCH_PROVIDER !== "tavily" || !env.SEARCH_API_KEY) return [];
  try {
    tavilyQuotaStatus.searchCalls += 1;
    const resp = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        api_key: env.SEARCH_API_KEY,
        query: `"${collegeName}" ${district} ${state} placement record report tpo contact`,
        search_depth: "basic",
        max_results: 4,
      }),
    });
    if (!resp.ok) {
      tavilyQuotaStatus.lastError = `Tavily Search HTTP ${resp.status}`;
      return [];
    }
    const data = (await resp.json()) as {
      results?: Array<{ title?: string; url?: string; content?: string }>;
    };
    const items = (data.results ?? [])
      .filter((r) => Boolean(r.url && r.title))
      .map((r) => ({
        title: r.title!,
        url: r.url!,
        snippet: (r.content ?? "").slice(0, 320),
        domainType: classifyDomain(r.url!),
      }));
    // Prioritize official .ac.in / .edu.in domains first
    items.sort((a, b) => (a.domainType === "Official Domain" ? -1 : 1) - (b.domainType === "Official Domain" ? -1 : 1));
    return items;
  } catch (err) {
    tavilyQuotaStatus.lastError = (err as Error).message;
    return [];
  }
}

function isEngineeringCollege(item: StateInstitutionItem, branchFilter?: string): boolean {
  const progs = item.programmes ?? [];
  const hasEngProg = progs.some(
    (p) =>
      (p.programme ?? "").toUpperCase().includes("ENGINEERING") &&
      ((p.level ?? "").toUpperCase().includes("UNDER GRADUATE") ||
        (p.level ?? "").toUpperCase().includes("POST GRADUATE"))
  );
  if (!hasEngProg) return false;
  if (branchFilter?.trim()) {
    const bf = branchFilter.trim().toUpperCase();
    return progs.some((p) => (p.course ?? "").toUpperCase().includes(bf));
  }
  return true;
}

function toDistrictTitle(d: string): string {
  return d
    .toLowerCase()
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

export async function searchCollegesFromSources(params: {
  collegeName?: string;
  state: string;
  district: string;
  city?: string;
  collegeType?: string;
  branch?: string;
  maxResults: number;
}): Promise<{ mode: string; message: string; results: DiscoveredCollege[] }> {
  const now = new Date();
  const stateName = params.state?.trim() || "Andhra Pradesh";
  const limit = Math.min(20, Math.max(1, params.maxResults || 20));
  const targetDistrict = (params.district || "").trim().toUpperCase();

  // Fetch engineering colleges for any selected Indian state (College API + All-India AISHE PDF fallback)
  const stateColleges = await fetchStateEngineeringColleges(stateName);
  const filtered = stateColleges.filter((item) => {
    if (targetDistrict) {
      const itemDist = item.district.toUpperCase();
      if (stateName.toLowerCase() === "andhra pradesh" && targetDistrict === "KURNOOL") {
        if (!NEARBY_KURNOOL_DISTRICTS.some((d) => itemDist.includes(d))) return false;
      } else if (!itemDist.includes(targetDistrict)) {
        return false;
      }
    }

    if (
      params.collegeName?.trim() &&
      !item.name.toLowerCase().includes(params.collegeName.trim().toLowerCase())
    ) {
      return false;
    }

    if (
      params.collegeType?.trim() &&
      !item.collegeType.toLowerCase().includes(params.collegeType.trim().toLowerCase())
    ) {
      return false;
    }

    if (
      params.branch?.trim() &&
      !item.branches.some((b) => b.toLowerCase().includes(params.branch!.trim().toLowerCase()))
    ) {
      return false;
    }

    return true;
  });

  const selected = filtered.slice(0, limit);
  const results: DiscoveredCollege[] = selected.map((item) => {
    const officialWebsite = lookupVerifiedOfficialWebsite(item.name);
    const sourceUrl = item.aicteId.startsWith("C-")
      ? "College Institution AISHE Code.pdf"
      : `${env.COLLEGE_API_URL}/api/institutions/states/${encodeURIComponent(stateName)}/${encodeURIComponent(item.aicteId)}`;

    return {
      aicteId: item.aicteId,
      name: item.name,
      collegeCode: item.aicteId,
      collegeType: item.collegeType,
      affiliation: null,
      website: officialWebsite,
      city: item.city,
      district: item.district,
      state: stateName,
      address: item.address,
      programmes: item.branches.map((course) => ({
        programme: "ENGINEERING AND TECHNOLOGY",
        level: "UNDER GRADUATE",
        course,
        intake: null,
      })),
      branches: item.branches,
      totalIntake: null,
      sourceUrl,
      verificationStatus: officialWebsite ? "Verified" : "Partial",
      retrievedAt: now,
    };
  });

  return {
    mode: "all-india-college-discovery",
    message: `Retrieved ${results.length} engineering college(s) in ${stateName} from College API / AISHE PDF.`,
    results,
  };
}
