import { readFile, stat } from "node:fs/promises";
import { extname, resolve } from "node:path";

const DEFAULT_FILE = "../membres-2026-10.csv";
const DEFAULT_API = "http://127.0.0.1:3000";
const DEFAULT_PHOTOS = "../photos-extrait/photos";
const DEFAULT_CACI = "1900-01-01";
const TEACHING_LEVELS = ["MF1", "MF2"] as const;
const COMPETENCIES = ["RIFAP", "ANTEOR", "Nitrox", "Nitrox confirmé", "Permis BE", "Permis côtier", "Permis hauturier"] as const;

type CsvRow = Record<string, string>;
type ExistingMember = { id: string; firstName: string; lastName: string };

function parseCsv(text: string, separator = ";"): CsvRow[] {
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
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
}

function qualificationData(value: string) {
  const text = normalized(value).replaceAll('"', "");
  const heldLevel = text.includes("NIVEAU 5") || text.includes("N5") ? "N5-DP"
    : text.includes("NIVEAU 4") || text.includes("N4") ? "N4-GP"
      : text.includes("NIVEAU 3") || text.includes("N3") ? "N3"
        : text.includes("NIVEAU 2") || text.includes("N2") ? "N2"
          : text.includes("NIVEAU 1") || text.includes("N1") ? "N1"
            : text.includes("PA40") ? "PA40"
              : text.includes("PA20") ? "PA20"
                : text.includes("PE60") ? "PE60"
                : text.includes("PE40") ? "PE40" : "Débutant";
  const teachingLevel = text.includes("E4") ? "MF2" : text.includes("E3") ? "MF1"
    : text.includes("INITIATEUR") || /(^|[^A-Z0-9])E[12]([^A-Z0-9]|$)/.test(text) ? "Initiateur"
      : TEACHING_LEVELS.find(level => new RegExp(`(^|[^A-Z0-9])${level}([^A-Z0-9]|$)`).test(text)) ?? null;
  const nitroxConfirmed = text.includes("NITROX CONFIRME") || /NITROX\s+C(?:\b|$)/.test(text);
  const qualifications = COMPETENCIES.filter(competency => {
    if (competency === "Nitrox") return text.includes("NITROX") && !nitroxConfirmed;
    if (competency === "Nitrox confirmé") return nitroxConfirmed;
    return text.includes(normalized(competency));
  });
  return { heldLevel, teachingLevel, qualifications: [...new Set(qualifications)] };
}

async function loadPhotoData(value: string, directory: string): Promise<string | null> {
  if (!value) return null;
  if (value.startsWith("data:image/")) return value;
  const root = resolve(directory);
  const path = resolve(root, value);
  if (!path.startsWith(`${root}/`)) { console.warn(`Photo ignorée (chemin invalide): ${value}`); return null; }
  try {
    const information = await stat(path);
    if (information.size > 5 * 1024 * 1024) { console.warn(`Photo ignorée (> 5 Mo): ${value}`); return null; }
    const mime = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" }[extname(path).toLowerCase()];
    if (!mime) { console.warn(`Photo ignorée (format non pris en charge): ${value}`); return null; }
    return `data:${mime};base64,${(await readFile(path)).toString("base64")}`;
  } catch { console.warn(`Photo introuvable: ${value}`); return null; }
}

function options() {
  const args = process.argv.slice(2);
  const value = (name: string, fallback: string) => args.includes(name) ? args[args.indexOf(name) + 1] ?? fallback : fallback;
  return { file: value("--file", DEFAULT_FILE), api: value("--api", DEFAULT_API).replace(/\/$/, ""), photos: value("--photos", DEFAULT_PHOTOS), email: value("--email", ""), apply: args.includes("--apply"), force: args.includes("--force") };
}

let sessionCookie: string | undefined;
async function request<T>(api: string, path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  if (sessionCookie) headers.set("Cookie", sessionCookie);
  const response = await fetch(`${api}${path}`, { ...init, headers });
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
  const cookie = response.headers.get("set-cookie");
  if (cookie) sessionCookie = cookie.split(";")[0];
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

const { file, api, photos, email, apply, force } = options();
const rows = parseCsv(await readFile(file, "utf8"));
let existing: ExistingMember[] = [];
if (apply && email) {
  await request(api, "/api/auth/login", { method: "POST", body: JSON.stringify({ email }) });
  existing = await request<ExistingMember[]>(api, "/api/members?includeArchived=true");
} else if (apply) {
  try {
    existing = await request<ExistingMember[]>(api, "/api/members?includeArchived=true");
  } catch (error) {
    if (!(error instanceof Error) || !error.message.startsWith("401 ")) throw error;
    const firstMember = rows.find(row => row.Prenom?.trim() && row.Nom?.trim() && row.Email?.trim());
    if (!firstMember) throw new Error("Base vide : aucune ligne avec prénom, nom et adresse e-mail pour créer le premier adhérent. Utiliser --email si la base contient déjà des adhérents.");
    const text = normalized(firstMember.Qualifications ?? "").replaceAll('"', "");
    const qualification = qualificationData(text);
    const validUntil = (date: string) => {
      const parsed = new Date(`${date}T00:00:00Z`);
      if (Number.isNaN(parsed.valueOf())) return null;
      parsed.setUTCFullYear(parsed.getUTCFullYear() + 1);
      parsed.setUTCDate(parsed.getUTCDate() - 1);
      return parsed.toISOString().slice(0, 10);
    };
    try {
      await request(api, "/api/auth/bootstrap", { method: "POST", body: JSON.stringify({
        firstName: firstMember.Prenom.trim(), lastName: firstMember.Nom.trim(), email: firstMember.Email.trim(),
        phone: firstMember.Telephone?.trim() || null, heldLevel: qualification.heldLevel,
        teachingLevel: qualification.teachingLevel, qualifications: qualification.qualifications,
        lastCaci: firstMember["Date CACI"]?.trim() || DEFAULT_CACI,
        caciValidUntil: validUntil(firstMember["Date CACI"]?.trim() || DEFAULT_CACI),
        caciObservations: "Import initial — date CACI à vérifier.", photoData: await loadPhotoData(firstMember.Photo?.trim() ?? "", photos),
      }) });
      console.log(`Premier adhérent créé via bootstrap : ${firstMember.Prenom.trim()} ${firstMember.Nom.trim()}`);
    } catch (bootstrapError) {
      if (!(bootstrapError instanceof Error) || !bootstrapError.message.startsWith("409 ")) throw bootstrapError;
      try {
        await request(api, "/api/auth/login", { method: "POST", body: JSON.stringify({ email: firstMember.Email.trim() }) });
        console.log(`Base déjà initialisée : connexion avec ${firstMember.Email.trim()}.`);
      } catch {
        throw new Error(`Le bootstrap indique que la base n'est pas vide, mais ${firstMember.Email.trim()} ne peut pas se connecter. Relancer avec --email <courriel d'un adhérent actif>.`);
      }
    }
    existing = await request<ExistingMember[]>(api, "/api/members?includeArchived=true");
  }
}
let imported = 0, skipped = 0, invalid = 0;

for (const [index, row] of rows.entries()) {
  const firstName = row.Prenom?.trim() ?? "";
  const lastName = row.Nom?.trim() ?? "";
  if (!firstName || !lastName) { console.warn(`Ligne ${index + 2}: prénom ou nom manquant`); invalid += 1; continue; }
  const data = qualificationData(row.Qualifications ?? "");
  const email = row.Email?.trim() || null;
  const existingMember = existing.find(member => member.firstName.toLowerCase() === firstName.toLowerCase()
    && member.lastName.toLowerCase() === lastName.toLowerCase());
  const photoData = await loadPhotoData(row.Photo?.trim() ?? "", photos);
  const member = {
    firstName, lastName, email, phone: row.Telephone?.trim() || null,
    heldLevel: data.heldLevel, teachingLevel: data.teachingLevel, qualifications: data.qualifications,
    lastCaci: row["Date CACI"]?.trim() || DEFAULT_CACI, caciValidUntil: null, caciObservations: "Import initial — date CACI à vérifier.", photoData,
  };
  if (existingMember && !force) { console.log(`Ligne ${index + 2}: doublon ignoré (${firstName} ${lastName})`); skipped += 1; continue; }
  if (!apply) {
    console.log(`Simulation ligne ${index + 2}: ${existingMember && force ? "réimport" : "import"} ${firstName} ${lastName} → ${data.heldLevel}${data.teachingLevel ? ` / ${data.teachingLevel}` : ""}${photoData ? " + photo" : ""}`);
    imported += 1;
    continue;
  }
  const saved = await request<ExistingMember>(api, existingMember && force ? `/api/members/${existingMember.id}` : "/api/members", { method: existingMember && force ? "PATCH" : "POST", body: JSON.stringify(member) });
  if (!existingMember) existing.push({ id: saved.id, firstName, lastName });
  imported += 1;
}

console.log(`${apply ? "Import terminé" : "Simulation terminée"} : ${imported} à importer, ${skipped} doublon(s), ${invalid} ligne(s) invalide(s).`);
if (!apply) console.log("Relancer avec --apply pour envoyer les fiches à l’API.");
