import { readFile, writeFile } from "node:fs/promises";

type Row = Record<string, string>;

function parseCsv(text: string, separator = ";"): Row[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') { field += '"'; index += 1; }
      else quoted = !quoted;
    } else if (character === separator && !quoted) { row.push(field); field = ""; }
    else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field); field = "";
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
    } else field += character;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const headers = rows.shift()?.map(value => value.replace(/^\uFEFF/, "").trim()) ?? [];
  return rows.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index]?.trim() ?? ""])));
}

function normalized(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function phoneKey(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("33") ? `0${digits.slice(2)}` : digits;
}

function emailKey(value: string) {
  return value.trim().toLowerCase();
}

function dateToIso(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^\d{4,5}$/.test(trimmed)) {
    const serial = Number(trimmed);
    const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000);
    return date.toISOString().slice(0, 10);
  }
  const european = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (european) return `${european[3]}-${european[2].padStart(2, "0")}-${european[1].padStart(2, "0")}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return trimmed;
}

function additions(row: Row) {
  const qualifications: string[] = [];
  const boat = normalized(row["Possédez vous un permis bateau ?"] ?? row["Possédez-vous un permis bateau ?"] ?? "");
  if (boat.includes("hauturier")) qualifications.push("Permis hauturier");
  else if (boat.includes("cotier")) qualifications.push("Permis côtier");
  return { qualifications, caci: dateToIso(row["Date du CACI"] ?? "") };
}

function csvValue(value: string) {
  return /[;"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function writeCsv(rows: Row[], headers: string[]) {
  return [headers.join(";"), ...rows.map(row => headers.map(header => csvValue(row[header] ?? "")).join(";"))].join("\n") + "\n";
}

function argument(name: string, fallback: string) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] ?? fallback : fallback;
}

const baseFile = argument("--base", "../membres-2026-10.csv");
const additionsFile = argument("--additions", "../ajout_tiv_et_caci.csv");
const outputFile = argument("--output", "../membres-2026-10-enrichi.csv");
const baseRows = parseCsv(await readFile(baseFile, "utf8"));
const additionsRows = parseCsv(await readFile(additionsFile, "utf8"));
const headers = [...new Set([...Object.keys(baseRows[0] ?? {}), "Date CACI"])];
let matched = 0, unmatched = 0, ambiguous = 0;

for (const addition of additionsRows) {
  const phone = phoneKey(addition["Téléphone"] ?? addition.Telephone ?? "");
  const firstName = normalized(addition["Prénom adhérent"] ?? "");
  const lastName = normalized(addition["Nom adhérent"] ?? "");
  const phoneMatches = phone ? baseRows.filter(row => phoneKey(row.Telephone ?? row["Téléphone"] ?? "") === phone) : [];
  const email = emailKey(addition.email ?? "");
  const emailMatches = email ? baseRows.filter(row => emailKey(row.Email ?? row.email ?? "") === email) : [];
  const nameMatches = baseRows.filter(row => normalized(row.Prenom ?? row["Prénom"] ?? "") === firstName && normalized(row.Nom ?? "") === lastName);
  const matches = phoneMatches.length === 1 ? phoneMatches
    : emailMatches.length === 1 ? emailMatches
      : nameMatches;
  if (matches.length !== 1) {
    if (matches.length > 1) { console.warn(`Rapprochement ambigu: ${addition["Prénom adhérent"] ?? ""} ${addition["Nom adhérent"] ?? ""}`); ambiguous += 1; }
    else { console.warn(`Aucun rapprochement: ${addition["Prénom adhérent"] ?? ""} ${addition["Nom adhérent"] ?? ""}`); unmatched += 1; }
    continue;
  }
  const target = matches[0];
  const extra = additions(addition);
  const current = target.Qualifications?.trim() ?? "";
  const values = new Set(current.split(/[,|]/).map(value => value.trim()).filter(Boolean));
  for (const qualification of extra.qualifications) values.add(qualification);
  target.Qualifications = [...values].join(", ");
  if (extra.caci) target["Date CACI"] = extra.caci;
  matched += 1;
}

await writeFile(outputFile, writeCsv(baseRows, headers), "utf8");
console.log(`Fusion terminée : ${matched} rapprochement(s), ${unmatched} sans correspondance, ${ambiguous} ambigu(s).`);
console.log(`Fichier produit : ${outputFile}`);
