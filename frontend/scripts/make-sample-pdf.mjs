// Generates public/samples/demo-edition.pdf: a 12-page, clearly fake PDF used so that
// demo citations can open a specific page. Run: node scripts/make-sample-pdf.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const PAGES = 12;
const objects = [];
const add = (body) => {
  objects.push(body);
  return objects.length;
};

add("<< /Type /Catalog /Pages 2 0 R >>");
add(`<< /Type /Pages /Kids [${Array.from({ length: PAGES }, (_, i) => `${4 + i * 2} 0 R`).join(" ")}] /Count ${PAGES} >>`);
add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
for (let p = 1; p <= PAGES; p++) {
  const stream = [
    "BT /F1 26 Tf 60 740 Td (DEMO EDITION - ILLUSTRATIVE SAMPLE) Tj ET",
    `BT /F1 18 Tf 60 690 Td (Page ${p} of ${PAGES}) Tj ET`,
    "BT /F1 12 Tf 60 650 Td (This is not a real newspaper. It exists only so demo citations can open a page.) Tj ET",
  ].join("\n");
  add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`);
  add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
}

let out = "%PDF-1.4\n";
const offsets = [];
objects.forEach((body, i) => {
  offsets.push(out.length);
  out += `${i + 1} 0 obj\n${body}\nendobj\n`;
});
const xref = out.length;
out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

mkdirSync("public/samples", { recursive: true });
writeFileSync("public/samples/demo-edition.pdf", out, "latin1");
console.log("wrote public/samples/demo-edition.pdf");
