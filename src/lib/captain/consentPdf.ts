import "server-only";
// The font library needs this global for Tamil shaping.
import "regenerator-runtime/runtime";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { TAMIL_BOLD_B64, TAMIL_REGULAR_B64 } from "../fonts/tamilFont";
import { CONSENT_TITLE, type ConsentSection } from "../consent";
import type { ConsentDoc } from "./core";

const PAGE_W = 595.28; // A4
const PAGE_H = 841.89;
const MARGIN = 48;
const TEXT = rgb(0.08, 0.1, 0.12);
const MUTED = rgb(0.4, 0.42, 0.46);
const ACCENT = rgb(0.92, 0.35, 0.05);

/** The built-in PDF fonts only cover Latin-1, so map common symbols and drop the rest. */
function clean(text: string) {
  return text
    .replace(/₹/g, "Rs ")
    .replace(/[·•]/g, "-")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E¡-ÿ\u0B80-\u0BFF]/g, "")
    .trim();
}

export interface ConsentPdfEntry {
  consent: ConsentDoc;
  trip: { title: string; startDate: string; endDate: string };
  people: { name: string; age: number | null; phone: string; emergencyName: string; emergencyPhone: string }[];
}

const stamp = (ms: number) =>
  new Date(ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST";

/** One consent per registration, one after another. Each starts on a new page. */
export async function buildConsentPdf(entries: ConsentPdfEntry[], title = CONSENT_TITLE): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(clean(title));
  pdf.setAuthor("Bharath Treks & Tales");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  // Tamil names (signer, travellers) need a Tamil font; only load it when one is present.
  const TAMIL = /[\u0B80-\u0BFF]/;
  let tamil: PDFFont | null = null;
  let tamilBold: PDFFont | null = null;
  if (entries.some((e) => TAMIL.test(JSON.stringify([e.consent.signerName, e.trip, e.people])))) {
    pdf.registerFontkit(fontkit);
    tamil = await pdf.embedFont(Buffer.from(TAMIL_REGULAR_B64, "base64"), { subset: true });
    tamilBold = await pdf.embedFont(Buffer.from(TAMIL_BOLD_B64, "base64"), { subset: true });
  }
  /** Splits text into Tamil and other runs, so each is drawn with a font that has its letters. */
  const runsOf = (text: string) => {
    const out: { t: string; tamil: boolean }[] = [];
    for (const ch of text) {
      const isT = TAMIL.test(ch);
      const last = out[out.length - 1];
      // Spaces and digits stay with whatever run they follow.
      if (last && (last.tamil === isT || /[\s\d]/.test(ch))) last.t += ch;
      else out.push({ t: ch, tamil: isT });
    }
    return out;
  };
  const fontFor = (f: PDFFont, isTamil: boolean) => (isTamil && tamil && tamilBold ? (f === bold ? tamilBold : tamil) : f);
  const widthOf = (text: string, f: PDFFont, size: number) =>
    runsOf(text).reduce((n, r) => n + fontFor(f, r.tamil).widthOfTextAtSize(r.t, size), 0);
  const maxW = PAGE_W - MARGIN * 2;

  for (const entry of entries) {
    let page: PDFPage = pdf.addPage([PAGE_W, PAGE_H]);
    let y = PAGE_H - MARGIN;

    const ensure = (h: number) => {
      if (y - h < MARGIN + 20) {
        page = pdf.addPage([PAGE_W, PAGE_H]);
        y = PAGE_H - MARGIN;
      }
    };
    const wrap = (text: string, f: PDFFont, size: number, width: number) => {
      const lines: string[] = [];
      let line = "";
      for (const word of clean(text).split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (widthOf(next, f, size) > width && line) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      if (line) lines.push(line);
      return lines;
    };
    const write = (text: string, opts: { f?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) => {
      const f = opts.f ?? font;
      const size = opts.size ?? 10;
      const indent = opts.indent ?? 0;
      for (const l of wrap(text, f, size, maxW - indent)) {
        ensure(size + 4);
        y -= size + 3;
        let x = MARGIN + indent;
        for (const r of runsOf(l)) {
          const rf = fontFor(f, r.tamil);
          page.drawText(r.t, { x, y, size, font: rf, color: opts.color ?? TEXT });
          x += rf.widthOfTextAtSize(r.t, size);
        }
      }
      y -= opts.gap ?? 4;
    };

    const c = entry.consent;
    page.drawRectangle({ x: 0, y: PAGE_H - 8, width: PAGE_W, height: 8, color: ACCENT });
    write("BHARATH TREKS AND TALES (BTT)", { f: bold, size: 9, color: MUTED, gap: 2 });
    write(CONSENT_TITLE, { f: bold, size: 18, gap: 8 });

    write(`Trip: ${entry.trip.title}`, { f: bold, size: 11, gap: 1 });
    write(`Dates: ${entry.trip.startDate}${entry.trip.endDate !== entry.trip.startDate ? ` to ${entry.trip.endDate}` : ""}`, { gap: 8 });

    write("Participants covered by this consent", { f: bold, size: 11, gap: 3 });
    for (const p of entry.people) {
      write(
        `- ${p.name}${p.age !== null ? `, age ${p.age}` : ""}${p.phone ? `, phone ${p.phone}` : ""}${
          p.emergencyName ? `, emergency contact ${p.emergencyName} ${p.emergencyPhone}` : ""
        }`,
        { indent: 6, gap: 1 }
      );
    }
    y -= 8;

    ensure(110);
    page.drawRectangle({ x: MARGIN, y: y - 86, width: maxW, height: 90, borderColor: ACCENT, borderWidth: 1, color: rgb(1, 0.97, 0.94) });
    y -= 6;
    write("Signed electronically", { f: bold, size: 11, indent: 8, gap: 2 });
    write(`Signature (typed): ${c.signerName}${c.relationship ? ` (${c.relationship} of a minor)` : ""}`, { f: bold, size: 12, indent: 8, gap: 2 });
    write(`Signed on: ${stamp(c.signedAt)}`, { indent: 8, gap: 1 });
    write(`Reference: ${c.id.slice(0, 6).toUpperCase()}   Version: ${c.version}   IP address: ${c.ip}`, { size: 9, color: MUTED, indent: 8, gap: 1 });
    write("The signer agreed on behalf of all participants in this booking.", { size: 9, color: MUTED, indent: 8, gap: 10 });

    let sections: ConsentSection[] = [];
    try {
      sections = JSON.parse(c.text) as ConsentSection[];
    } catch {
      sections = [];
    }
    sections.forEach((s, i) => {
      ensure(40);
      write(`${i + 1}. ${s.title}`, { f: bold, size: 11, gap: 2 });
      s.intro?.forEach((t) => write(t, { gap: 3 }));
      s.list?.forEach((t) => write(`-  ${t}`, { indent: 10, gap: 2 }));
      s.after?.forEach((t) => write(t, { gap: 3 }));
      y -= 4;
    });
  }

  // Page footer with numbering.
  const pages = pdf.getPages();
  pages.forEach((p, i) =>
    p.drawText(`Page ${i + 1} of ${pages.length}  -  Bharath Treks & Tales`, { x: MARGIN, y: 24, size: 8, font, color: MUTED })
  );
  return pdf.save();
}
