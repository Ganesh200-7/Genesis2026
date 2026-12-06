async function inspectPage(label: string, url: string) {
  console.log(`\n==================== ${label} ====================`);
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const html = await r.text();
  const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
  console.log(`Tables: ${tables.length}`);
  for (let ti = 0; ti < Math.min(tables.length, 4); ti++) {
    const rows = tables[ti].match(/<tr[\s\S]*?<\/tr>/gi) || [];
    console.log(`-- Table ${ti + 1} (${rows.length} rows) --`);
    for (const row of rows.slice(0, 10)) {
      const cells = (row.match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi) || []).map((c) =>
        c.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim()
      );
      if (cells.length) console.log(cells.join(" | "));
    }
  }
  const pdfs = Array.from(new Set(html.match(/https?:\/\/[^"'\s>]+\.pdf/gi) || []));
  console.log(`PDFs (${pdfs.length}):`, pdfs.slice(0, 12));
}

(async () => {
  await inspectPage("GPREC", "https://www.gprec.ac.in/training-placements/placement-record/");
  await inspectPage("ASHOKA", "https://www.ashokacollege.in/placement-overview/");
  await inspectPage("RGM", "https://www.rgmcet.edu.in/Placement_Records");
  await inspectPage("KVSRIT", "https://drkvsrit.ac.in/placement-record/");
})();
