import { directorOption } from "./director-option.ts";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, FormEvent, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Action, SafetyView } from "../../packages/application/safety-sheets.ts";
import { defaultCaciValidUntil, effectiveTeachingLevel, FFESSM_LEVELS, isValidCalendarDate, isValidEmailAddress, isValidPhoneNumber, MEMBER_COMPETENCIES, TEACHING_LEVELS } from "../../packages/domain/member.ts";
import type { Profile } from "../../packages/domain/safety-sheet.ts";
import type { RegistrationForm, Registration } from "../../packages/domain/registration.ts";
import type { AppSettings } from "../../packages/domain/settings.ts";
import "./style.css";

type Access = { outing: string; token: string };
type Submission = { action: Action; token: string; key: string };
type Member = { id: string; firstName: string; lastName: string };
type MemberRecord = Member & {
  email: string | null;
  phone: string | null;
  heldLevel: string | null;
  teachingLevel: string | null;
  qualifications: string[];
  lastCaci: string | null;
  caciValidUntil: string | null;
  caciObservations: string | null;
  caciAttachmentData: string | null;
  caciAttachmentName: string | null;
  caciValidatedAt: string | null;
  caciValidatedBy: string | null;
  photoData: string | null;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
};
type Outing = { id: string; location: string; description: string | null; organizer: string | null; divingDirector: string | null; startsOn: string; meetingTime: string | null; diveTime: string | null; capacity: number | null; registrationDeadline: string | null; status: string; directorId: string; registrationToken: string };
const outingStatuses = [["draft", "Brouillon"], ["published", "Publiée"], ["closed", "Inscriptions closes"], ["preparing", "Préparation"], ["in_progress", "En cours"], ["completed", "Terminée"], ["archived", "Archivée"], ["cancelled", "Annulée"]] as const;
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined ?? "").replace(/\/$/, "");

const errors: Record<string, string> = {
  unauthenticated: "Jeton invalide ou expiré.",
  forbidden: "Cette feuille est réservée au DP désigné pour la sortie.",
  not_found: "Sortie ou participant introuvable.",
  invalid_request: "Vérifiez les informations saisies.",
  invalid_member: "La fiche adhérent contient une valeur invalide.",
  payload_too_large: "La photo ou les données envoyées sont trop volumineuses. Utilisez une photo de 5 Mo maximum.",
  locked: "Cette sortie est réservée à un appareil DP.",
  outing_state: "L’état de la sortie ne permet pas de modifier cette feuille.",
  stale: "Des données ont changé. Consultez les informations actualisées avant de confirmer.",
  no_confirmed: "La sortie doit avoir au moins un inscrit confirmé.",
  duplicate: "La feuille ou le participant existe déjà.",
  key_reused: "Cette demande a déjà été utilisée pour une autre opération.",
  already_registered: "Cet adhérent est déjà inscrit à cette sortie.",
  member_unavailable: "Cet adhérent n’est pas disponible pour une inscription.",
};

const alerts: Record<string, string> = {
  held_level_missing: "Niveau détenu manquant",
  caci_missing: "CACI manquant",
  caci_after_outing: "CACI daté après le début de la sortie",
  caci_unverified: "CACI non validé par un DP",
  caci_expired: "CACI périmé à la date de la sortie",
};

const fields = { heldLevel: "Niveau de plongée", qualifications: "Compétences", lastCaci: "Dernier CACI", caciValidUntil: "Fin de validité du CACI", caciValidatedAt: "Validation du CACI" };
const fullName = (profile: { firstName: string; lastName: string }) => `${profile.firstName} ${profile.lastName}`;
const showValue = (value: string | string[] | null) => (Array.isArray(value) ? value.join(", ") : value) || "Non renseigné";
const formatBrowserDate = (value: string | null) => value
  ? new Intl.DateTimeFormat(undefined, { dateStyle: "short" }).format(new Date(`${value}T00:00:00`))
  : "Non renseignée";
type CaciState = "expired" | "soon" | "valid" | "unknown";
function caciState(member: Pick<MemberRecord, "caciValidUntil">): CaciState {
  if (!member.caciValidUntil) return "unknown";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(`${member.caciValidUntil}T00:00:00`);
  if (expiry < today) return "expired";
  const soon = new Date(today);
  soon.setDate(soon.getDate() + 30);
  return expiry <= soon ? "soon" : "valid";
}

const labelImages: Record<string, string> = {
  "Débutant": "Debutant.png", N1: "N1.png", PE40: "PE40.png", N2: "N2.png", PE60: "PE60.png", N3: "N3.png", "N4-GP": "N4.png", "N5-DP": "N5.png",
  E1: "E1.png", E2: "E2.png", MF1: "E3.png", MF2: "E4.png",
  RIFAP: "RIFAP.png", ANTEOR: "ANTEOR.png", Nitrox: "NxEl.png", "Nitrox confirmé": "NxCo.png", "Moniteur Nitrox": "MonoNx.png",
  "Permis BE": "PerBE2.png", "Permis côtier": "PerBato.png", "Permis hauturier": "PerHauturier.svg",
};
function MemberLabels({ member }: { member: Pick<MemberRecord, "heldLevel" | "teachingLevel" | "qualifications"> }) {
  const isNitroxInstructor = member.teachingLevel === "MF1" || member.teachingLevel === "MF2";
  const isInitiateur = member.teachingLevel === "Initiateur" || member.teachingLevel === "E1" || member.teachingLevel === "E2";
  const qualifications = member.qualifications.map(value => value === "Nitrox confirmé" && isNitroxInstructor ? "Moniteur Nitrox" : value);
  const values = [member.teachingLevel && !isInitiateur ? null : member.heldLevel, effectiveTeachingLevel(member.heldLevel, member.teachingLevel), ...qualifications].filter((value): value is string => Boolean(value));
  return <span className="member-labels">{values.map(value => labelImages[value]
    ? <span className="member-label-button" key={value} title={value}><img src={`/icones/${labelImages[value]}`} alt={value} /></span>
    : <span className="member-label-text" key={value}>{value}</span>)}</span>;
}

class RequestError extends Error {
  readonly status: number;

  constructor(status: number, code: string) {
    super(errors[code] ?? "Le serveur a rencontré un problème.");
    this.status = status;
  }
}

async function request<T>(access: Access, options?: RequestInit, suffix = ""): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/sorties/${encodeURIComponent(access.outing)}/feuille-securite${suffix}`, {
    ...options,
    headers: { Authorization: `Bearer ${access.token}`, ...options?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new RequestError(response.status, body.error);
  }
  return response.json();
}

async function memberRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const activeMember = localStorage.getItem("ya-plouf.active-member");
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(activeMember ? { "X-Ya-Plouf-Member": activeMember } : {}), ...options?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new RequestError(response.status, body.error);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

type MemberFormValues = Omit<MemberRecord, "id" | "status" | "createdAt" | "updatedAt" | "qualifications"> & { qualifications: string[] };

const emptyMember: MemberFormValues = {
  firstName: "", lastName: "", email: "", phone: "", heldLevel: "", teachingLevel: "", qualifications: [], lastCaci: "", caciValidUntil: "", caciObservations: "", caciAttachmentData: null, caciAttachmentName: null, caciValidatedAt: null, caciValidatedBy: null, photoData: null,
};

function memberFormValues(member: MemberRecord | null): MemberFormValues {
  if (!member) return emptyMember;
  return { ...member, teachingLevel: member.teachingLevel === "E1" || member.teachingLevel === "E2" ? "Initiateur" : member.teachingLevel };
}

function MemberForm({ member, onSaved, onCancel, onArchive, onValidateCaci }: { member: MemberRecord | null; onSaved: (member: MemberRecord) => void; onCancel: () => void; onArchive?: () => void; onValidateCaci?: () => void }) {
  const [values, setValues] = useState<MemberFormValues>(() => memberFormValues(member));
  const [message, setMessage] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [pending, setPending] = useState(false);
  const caciAttachmentInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  useEffect(() => setValues(memberFormValues(member)), [member]);

  function change(field: keyof MemberFormValues, value: string) {
    setValues(current => ({ ...current, [field]: value }));
  }

  function changeCaciDate(value: string) {
    setValues(current => ({
      ...current,
      lastCaci: value,
      caciValidUntil: isValidCalendarDate(value) ? defaultCaciValidUntil(value) : "",
      caciValidatedAt: null,
      caciValidatedBy: null,
    }));
  }

  function toggleCompetency(competency: string) {
    setValues(current => ({
      ...current,
      qualifications: current.qualifications.includes(competency)
        ? current.qualifications.filter(value => value !== competency)
        : [...current.qualifications, competency],
    }));
  }

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setMessage("La photo ne doit pas dépasser 5 Mo.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setValues(current => ({ ...current, photoData: String(reader.result) }));
    reader.readAsDataURL(file);
  }

  function chooseCaciAttachment(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setMessage("La pièce jointe CACI doit faire 5 Mo maximum."); return; }
    if (!/[.](pdf|jpe?g|png|webp|gif)$/i.test(file.name)) { setMessage("La pièce jointe CACI doit être un PDF ou une image."); return; }
    const reader = new FileReader();
    reader.onload = () => setValues(current => ({ ...current, caciAttachmentData: String(reader.result), caciAttachmentName: file.name, caciValidatedAt: null, caciValidatedBy: null }));
    reader.readAsDataURL(file);
  }

  function removeCaciAttachment() {
    setValues(current => ({ ...current, caciAttachmentData: null, caciAttachmentName: null, caciValidatedAt: null, caciValidatedBy: null }));
    if (caciAttachmentInput.current) caciAttachmentInput.current.value = "";
  }

  function removePhoto() {
    setValues(current => ({ ...current, photoData: null }));
    if (photoInput.current) photoInput.current.value = "";
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (values.email?.trim() && !isValidEmailAddress(values.email.trim())) {
      setEmailError("Saisissez une adresse e-mail valide.");
      return;
    }
    setEmailError("");
    if (values.phone?.trim() && !isValidPhoneNumber(values.phone.trim())) {
      setPhoneError("Saisissez un numéro français à 10 chiffres ou un numéro international valide.");
      return;
    }
    setPhoneError("");
    setPending(true);
    setMessage("");
    const input = {
      ...values,
      email: values.email || null,
      phone: values.phone || null,
      heldLevel: values.heldLevel || null,
      teachingLevel: values.teachingLevel || null,
      qualifications: values.qualifications,
      lastCaci: values.lastCaci || null,
      caciValidUntil: values.caciValidUntil || null,
      caciObservations: values.caciObservations || null,
      caciAttachmentData: values.caciAttachmentData,
      caciAttachmentName: values.caciAttachmentName,
      photoData: values.photoData,
    };
    try {
      const saved = await memberRequest<MemberRecord>(member ? `/api/members/${member.id}` : "/api/members", {
        method: member ? "PATCH" : "POST", body: JSON.stringify(input),
      });
      onSaved(saved);
      if (!member) setValues(emptyMember);
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Enregistrement indisponible.");
    } finally {
      setPending(false);
    }
  }

  return <section className="member-form" aria-labelledby="member-form-title">
    <form onSubmit={save}>
      <div className="member-form-header"><h2 id="member-form-title">{member ? "Modifier un adhérent" : "Nouvel adhérent"}</h2><div className="member-form-header-actions"><button disabled={pending}>{member ? "Enregistrer" : "Créer l’adhérent"}</button><button type="button" className="secondary-action" onClick={onCancel}>Annuler</button>{member && !member.caciValidatedAt && onValidateCaci && caciState(values) !== "expired" && <button type="button" className="caci-validate-button" onClick={onValidateCaci}>Valider le CACI</button>}{member && onArchive && <button type="button" className="secondary-action" onClick={onArchive}>{member.status === "active" ? "Archiver" : "Réactiver"}</button>}</div></div>
      <label>Prénom<input value={values.firstName} onChange={event => change("firstName", event.target.value)} maxLength={100} required /></label>
      <label>Nom<input value={values.lastName} onChange={event => change("lastName", event.target.value)} maxLength={100} required /></label>
      <label>Adresse électronique<input type="email" className={emailError ? "input-error" : undefined} aria-invalid={Boolean(emailError)} aria-describedby={emailError ? "email-error" : undefined} value={values.email ?? ""} onChange={event => { const email = event.target.value; change("email", email); setEmailError(email.trim() && !isValidEmailAddress(email.trim()) ? "Saisissez une adresse e-mail valide." : ""); }} maxLength={320} />{emailError && <small id="email-error" className="field-error" role="alert">{emailError}</small>}</label>
      <label>Téléphone<input type="tel" inputMode="tel" className={phoneError ? "input-error" : undefined} aria-invalid={Boolean(phoneError)} aria-describedby={phoneError ? "phone-error" : undefined} title="Saisissez un numéro français à 10 chiffres ou un numéro international avec son indicatif." value={values.phone ?? ""} onChange={event => { const phone = event.target.value; change("phone", phone); setPhoneError(phone.trim() && !isValidPhoneNumber(phone.trim()) ? "Saisissez un numéro français à 10 chiffres ou un numéro international valide." : ""); }} maxLength={50} />{phoneError && <small id="phone-error" className="field-error" role="alert">{phoneError}</small>}</label>
      <label>Niveau de plongée<select value={values.heldLevel ?? ""} onChange={event => change("heldLevel", event.target.value)} required><option value="">Sélectionner un niveau</option>{FFESSM_LEVELS.map(level => <option key={level} value={level}>{level}</option>)}</select></label>
      <label>Niveau d’enseignement<select value={values.teachingLevel ?? ""} onChange={event => change("teachingLevel", event.target.value)}><option value="">Aucun niveau renseigné</option>{TEACHING_LEVELS.map(level => <option key={level} value={level}>{level}</option>)}</select></label>
      {values.teachingLevel === "Initiateur" && <small className="teaching-level-hint">Prérogative calculée : {effectiveTeachingLevel(values.heldLevel, values.teachingLevel) ?? "Niveau 2 à 5 requis"}</small>}
      <fieldset className="competencies"><legend>Compétences complémentaires</legend>{MEMBER_COMPETENCIES.map(competency => {
        const incompatible = (competency === "RIFAP" && values.qualifications.includes("ANTEOR"))
          || (competency === "ANTEOR" && values.qualifications.includes("RIFAP"))
          || (competency === "Nitrox" && values.qualifications.includes("Nitrox confirmé"))
          || (competency === "Nitrox confirmé" && values.qualifications.includes("Nitrox"))
          ;
        return <label className="checkbox" key={competency}><input type="checkbox" checked={values.qualifications.includes(competency)} disabled={incompatible} onChange={() => toggleCompetency(competency)} /> {competency}</label>;
      })}</fieldset>
      <label>Date du CACI<input type="date" value={values.lastCaci ?? ""} onChange={event => changeCaciDate(event.target.value)} required /></label>
      <label>Fin de validité du CACI<input type="date" value={values.caciValidUntil ?? ""} onChange={event => change("caciValidUntil", event.target.value)} /></label>
      <label>Observations CACI<textarea value={values.caciObservations ?? ""} onChange={event => change("caciObservations", event.target.value)} maxLength={2_000} rows={3} /></label>
      <label>Pièce jointe CACI<input ref={caciAttachmentInput} type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" onChange={chooseCaciAttachment} /></label>
      {values.caciAttachmentData && <div className="file-preview-wrap caci-attachment-preview"><a href={values.caciAttachmentData} download={values.caciAttachmentName ?? "caci"}>Consulter la pièce jointe CACI{values.caciAttachmentName ? ` (${values.caciAttachmentName})` : ""}</a><button className="file-remove" type="button" aria-label="Supprimer la pièce jointe CACI" title="Supprimer la pièce jointe CACI" onClick={removeCaciAttachment}>×</button></div>}
      {values.caciValidatedAt && <p className="caci-validation">CACI validé par {values.caciValidatedBy ?? "un DP"} le {new Date(values.caciValidatedAt).toLocaleDateString("fr-FR")}</p>}
      <label>Photo<input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={choosePhoto} /></label>
      {values.photoData && <div className="file-preview-wrap"><img className="member-photo-preview" src={values.photoData} alt="Aperçu de la photo de l’adhérent" /><button className="file-remove" type="button" aria-label="Supprimer la photo de l’adhérent" title="Supprimer la photo de l’adhérent" onClick={removePhoto}>×</button></div>}
      {message && <p role="alert">{message}</p>}
    </form>
  </section>;
}

function MemberPage() {
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [query, setQuery] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [selected, setSelected] = useState<MemberRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [sortOrder, setSortOrder] = useState<"name" | "caci-asc" | "caci-desc">("name");

  async function load() {
    try {
      setMembers(await memberRequest<MemberRecord[]>(`/api/members?includeArchived=${includeArchived}&q=${encodeURIComponent(query)}`));
      setMessage("");
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Chargement indisponible.");
    }
  }

  useEffect(() => { void load(); }, [includeArchived]);

  async function archive(member: MemberRecord) {
    try {
      await memberRequest<MemberRecord>(`/api/members/${member.id}/${member.status === "active" ? "archive" : "restore"}`, { method: "POST" });
      await load();
      setSelected(null);
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Modification indisponible.");
    }
  }

  async function validateCaci(member: MemberRecord) {
    try {
      const validated = await memberRequest<MemberRecord>(`/api/members/${member.id}/caci/validate`, { method: "POST" });
      setSelected(validated);
      await load();
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Validation indisponible.");
    }
  }

  function saved() {
    setSelected(null);
    setCreating(false);
    void load();
  }

  const sortedMembers = [...members].sort((a, b) => {
    if (sortOrder === "name") return `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, "fr");
    const aDate = a.caciValidUntil ?? (sortOrder === "caci-asc" ? "9999-12-31" : "0000-01-01");
    const bDate = b.caciValidUntil ?? (sortOrder === "caci-asc" ? "9999-12-31" : "0000-01-01");
    return sortOrder === "caci-asc" ? aDate.localeCompare(bDate) : bDate.localeCompare(aDate);
  });

  async function selectMember(member: MemberRecord) {
    try {
      setSelected(await memberRequest<MemberRecord>(`/api/members/${member.id}`));
      setCreating(false);
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Chargement indisponible.");
    }
  }

  return <main>
    <header><nav><a href="/" aria-label="Adhérents"><span className="nav-icon" aria-hidden="true">👥</span><span className="nav-label">Adhérents</span></a><a href="/sorties" aria-label="Sorties"><span className="nav-icon" aria-hidden="true">🐠</span><span className="nav-label">Sorties</span></a><a href="/parametres" aria-label="Paramètres"><span className="nav-icon" aria-hidden="true">⚙️</span><span className="nav-label">Paramètres</span></a></nav><h1>Adhérents</h1><p>Référentiel du club</p></header>
    <div className="member-toolbar">
      <form onSubmit={event => { event.preventDefault(); void load(); }}>
        <label>Rechercher<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Nom, prénom ou e-mail" /></label>
        <button>Rechercher</button>
      </form>
      <label className="checkbox"><input type="checkbox" checked={includeArchived} onChange={event => setIncludeArchived(event.target.checked)} /> Inclure les archivés</label>
      <label>Trier par<select value={sortOrder} onChange={event => setSortOrder(event.target.value as typeof sortOrder)}><option value="name">Nom</option><option value="caci-asc">Fin de validité CACI croissante</option><option value="caci-desc">Fin de validité CACI décroissante</option></select></label>
      <button onClick={() => { setSelected(null); setCreating(true); }}>Nouvel adhérent</button>
    </div>
    {message && <p role="alert">{message}</p>}
    <div className="member-layout member-page-layout">
      <section aria-labelledby="member-list-title"><h2 id="member-list-title">Liste des adhérents</h2>
        {members.length === 0 ? <p>Aucun adhérent trouvé.</p> : <ul className="member-list">{sortedMembers.map(member =>
          <li key={member.id} className={`${member.status === "archived" ? "archived " : ""}caci-${caciState(member)}`}>
            <button className="member-link" aria-expanded={selected?.id === member.id} onClick={() => selected?.id === member.id ? setSelected(null) : void selectMember(member)}><span className="member-summary"><strong>{member.firstName} {member.lastName}</strong><MemberLabels member={member} /><span>{member.email || "E-mail non renseigné"}</span><span>Fin CACI : {formatBrowserDate(member.caciValidUntil)}</span>{member.caciValidatedAt && <em>CACI validé</em>}{member.status === "archived" && <em>Archivé</em>}</span>{member.photoData ? <img className="member-list-photo" src={member.photoData} alt="" /> : <span className="member-list-photo member-list-photo-placeholder" aria-hidden="true">{member.firstName.charAt(0)}{member.lastName.charAt(0)}</span>}</button>
            {selected?.id === member.id && <div className="member-expanded"><MemberForm member={selected} onSaved={saved} onCancel={() => setSelected(null)} onArchive={() => void archive(selected)} onValidateCaci={() => void validateCaci(selected)} /></div>}
          </li>)}
        </ul>}
      </section>
      {creating && <MemberForm member={null} onSaved={saved} onCancel={() => setCreating(false)} />}
    </div>
  </main>;
}

function OutingForm({ outing, onSaved, onCancel }: { outing: Outing | null; onSaved: (outing: Outing) => void; onCancel: () => void }) {
  const [values, setValues] = useState({ location: outing?.location ?? "", description: outing?.description ?? "", organizer: outing?.organizer ?? "", divingDirector: outing?.divingDirector ?? "", startsOn: outing?.startsOn ?? "", meetingTime: outing?.meetingTime ?? "", diveTime: outing?.diveTime ?? "", capacity: String(outing?.capacity ?? ""), registrationDeadline: outing?.registrationDeadline ?? "", status: outing?.status ?? "draft" });
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => setValues({ location: outing?.location ?? "", description: outing?.description ?? "", organizer: outing?.organizer ?? "", divingDirector: outing?.divingDirector ?? "", startsOn: outing?.startsOn ?? "", meetingTime: outing?.meetingTime ?? "", diveTime: outing?.diveTime ?? "", capacity: String(outing?.capacity ?? ""), registrationDeadline: outing?.registrationDeadline ?? "", status: outing?.status ?? "draft" }), [outing]);
  useEffect(() => {
    let active = true;
    void memberRequest<MemberRecord[]>("/api/members?includeArchived=false")
      .then(records => { if (active) setMembers(records.filter(member => member.status === "active")); })
      .catch(() => { if (active) setMessage("Liste des adhérents indisponible."); });
    return () => { active = false; };
  }, []);
  const memberName = (member: MemberRecord) => `${member.firstName} ${member.lastName}`;
  const directorCandidates = members.flatMap(member => {
    const option = directorOption(member);
    return option ? [{ id: member.id, ...option }] : [];
  });
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage("");
    try {
      const saved = await memberRequest<Outing>(outing ? `/api/sorties/${outing.id}` : "/api/sorties", { method: outing ? "PATCH" : "POST", body: JSON.stringify({ ...values, capacity: values.capacity ? Number(values.capacity) : null, description: values.description || null, organizer: values.organizer || null, divingDirector: values.divingDirector || null, meetingTime: values.meetingTime || null, diveTime: values.diveTime || null, registrationDeadline: values.registrationDeadline || null }) });
      onSaved(saved);
    } catch (error) { setMessage(error instanceof RequestError ? error.message : "Enregistrement indisponible."); } finally { setPending(false); }
  }
  return <section className="member-form"><h2>{outing ? "Modifier la sortie" : "Nouvelle sortie"}</h2><form className="outing-form" onSubmit={save}>
    <label>Lieu<input value={values.location} onChange={event => setValues({ ...values, location: event.target.value })} maxLength={200} required /></label>
    <label>Description<textarea value={values.description} onChange={event => setValues({ ...values, description: event.target.value })} maxLength={5_000} rows={6} /></label>
    <label>Organisateur<select value={values.organizer} onChange={event => setValues({ ...values, organizer: event.target.value })}><option value="">Sélectionner un adhérent</option>{values.organizer && !members.some(member => memberName(member) === values.organizer) && <option value={values.organizer}>{values.organizer} (adhérent inactif)</option>}{members.map(member => <option key={member.id} value={memberName(member)}>{memberName(member)}</option>)}</select></label>
    <label>DP<select value={values.divingDirector} onChange={event => setValues({ ...values, divingDirector: event.target.value })}><option value="">Sélectionner un DP</option>{values.divingDirector && !directorCandidates.some(option => option.value === values.divingDirector) && <option value={values.divingDirector}>{values.divingDirector} (non éligible ou inactif)</option>}{directorCandidates.map(option => <option key={option.id} value={option.value}>{option.label}</option>)}</select><small>Adhérents actifs de niveau N5, MF1 ou MF2.</small></label>
    <label>Date<input type="date" value={values.startsOn} onChange={event => setValues({ ...values, startsOn: event.target.value })} required /></label>
    <label>Heure de rendez-vous<input type="time" value={values.meetingTime} onChange={event => setValues({ ...values, meetingTime: event.target.value })} /></label>
    <label>Heure de plongée<input type="time" value={values.diveTime} onChange={event => setValues({ ...values, diveTime: event.target.value })} /></label>
    <label>Capacité maximale d’adhérents<input type="number" min="1" max="10000" value={values.capacity} onChange={event => setValues({ ...values, capacity: event.target.value })} placeholder="Illimitée" /><small>Laisser vide pour autoriser un nombre illimité d’inscriptions.</small></label>
    <label>Fin des inscriptions<input type="date" value={values.registrationDeadline} onChange={event => setValues({ ...values, registrationDeadline: event.target.value })} /></label>
    <label>Statut<select value={values.status} onChange={event => setValues({ ...values, status: event.target.value })}>{outingStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <div className="form-actions"><button disabled={pending}>{outing ? "Enregistrer" : "Créer la sortie"}</button>{outing && <button type="button" onClick={onCancel}>Annuler</button>}</div>{message && <p role="alert">{message}</p>}
  </form></section>;
}

function OutingPage({ isAdmin }: { isAdmin: boolean }) {
  const [outings, setOutings] = useState<Outing[]>([]);
  const [selected, setSelected] = useState<Outing | null>(null);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  async function load() { try { setOutings(await memberRequest<Outing[]>("/api/sorties")); setMessage(""); } catch (error) { setMessage(error instanceof RequestError ? error.message : "Chargement indisponible."); } }
  useEffect(() => { void load(); }, []);
  function saved(outing: Outing) { setSelected(outing); setCreating(false); void load(); }
  async function remove(outing: Outing) {
    if (!window.confirm(`Supprimer la sortie du ${outing.startsOn} à ${outing.location} ?`)) return;
    try { await memberRequest(`/api/sorties/${outing.id}`, { method: "DELETE" }); setSelected(null); await load(); } catch (error) { setMessage(error instanceof RequestError ? error.message : "Suppression indisponible."); }
  }
  return <main><header><nav><a href="/" aria-label="Adhérents"><span className="nav-icon" aria-hidden="true">👥</span><span className="nav-label">Adhérents</span></a><a href="/sorties" aria-label="Sorties"><span className="nav-icon" aria-hidden="true">🐠</span><span className="nav-label">Sorties</span></a><a href="/parametres" aria-label="Paramètres"><span className="nav-icon" aria-hidden="true">⚙️</span><span className="nav-label">Paramètres</span></a></nav><h1>Sorties</h1><p>Gestion des sorties du club</p></header>
    {isAdmin && <div className="member-toolbar"><button onClick={() => { setSelected(null); setCreating(true); }}>Nouvelle sortie</button></div>}{message && <p role="alert">{message}</p>}
    <div className="member-layout"><section><h2>Liste des sorties</h2>{outings.length === 0 ? <p>Aucune sortie.</p> : <ul className="member-list">{outings.map(outing => <li key={outing.id}><button className="member-link" onClick={() => { setSelected(outing); setCreating(false); }}><strong>{outing.startsOn} — {outing.location}</strong><span>{outing.meetingTime ? `Rendez-vous ${outing.meetingTime} · ` : ""}{outingStatuses.find(([value]) => value === outing.status)?.[1] ?? outing.status} · {outing.capacity === null ? "Inscriptions illimitées" : `${outing.capacity} place${outing.capacity > 1 ? "s" : ""}`}</span>{(outing.organizer || outing.divingDirector) && <span>{outing.organizer ? `Organisateur : ${outing.organizer}` : ""}{outing.organizer && outing.divingDirector ? " · " : ""}{outing.divingDirector ? `DP : ${outing.divingDirector}` : ""}</span>}{outing.description && <span>{outing.description}</span>}</button></li>)}</ul>}</section>
      {isAdmin && (creating || selected) && <div><OutingForm outing={selected} onSaved={saved} onCancel={() => { setSelected(null); setCreating(false); }} />{selected && <><ManualRegistration outing={selected} /><RegistrationFormEditor outing={selected} /><p><a href={`/inscriptions/${selected.registrationToken}`}>Ouvrir le formulaire d’inscription</a></p><button className="secondary-action" onClick={() => void remove(selected)}>Supprimer la sortie</button></>}</div>}
    </div></main>;
}

function ManualRegistration({ outing }: { outing: Outing }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [memberId, setMemberId] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    void memberRequest<MemberRecord[]>("/api/members").then(records => setMembers(records.map(({ id, firstName, lastName }) => ({ id, firstName, lastName }))))
      .catch(() => setMessage("La liste des adhérents est indisponible."));
  }, []);
  async function add(event: FormEvent) {
    event.preventDefault();
    if (!memberId || pending) return;
    setPending(true);
    setMessage("");
    try {
      const registration = await memberRequest<Registration>(`/api/sorties/${outing.id}/inscriptions`, {
        method: "POST", body: JSON.stringify({ memberId }),
      });
      setMessage(`${registration.firstName} ${registration.lastName} ajouté${registration.status === "waitlisted" ? " en liste d’attente" : ""}.`);
      setMemberId("");
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "L’inscription n’a pas pu être ajoutée.");
    } finally {
      setPending(false);
    }
  }
  return <section className="member-form"><h2>Ajouter un adhérent</h2>
    <form onSubmit={event => void add(event)}>
      <label>Adhérent<select required value={memberId} onChange={event => setMemberId(event.target.value)}>
        <option value="">Choisir un adhérent</option>{members.map(member => <option key={member.id} value={member.id}>{member.firstName} {member.lastName}</option>)}
      </select></label>
      <div className="form-actions"><button disabled={!memberId || pending}>{pending ? "Ajout…" : "Ajouter à la sortie"}</button></div>
    </form>
    {message && <p role="status">{message}</p>}
  </section>;
}

const blockLabels: Record<string, string> = { blocks: "Blocs", regulator: "Détendeur club", stab: "Gilet stabilisateur", wetsuit: "Combinaison", travel: "Voyage" };
function RegistrationFormEditor({ outing }: { outing: Outing }) {
  const [form, setForm] = useState<RegistrationForm | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => { void memberRequest<RegistrationForm>(`/api/sorties/${outing.id}/formulaire`).then(setForm).catch(() => setMessage("Configuration du formulaire indisponible.")); }, [outing.id]);
  if (!form) return <p>{message || "Chargement du formulaire…"}</p>;
  async function save() {
    try { setForm(await memberRequest<RegistrationForm>(`/api/sorties/${outing.id}/formulaire`, { method: "PATCH", body: JSON.stringify(form) })); setMessage("Formulaire enregistré."); }
    catch { setMessage("Enregistrement indisponible."); }
  }
  return <section className="member-form"><h2>Formulaire d’inscription</h2><p>Les informations d’identité, de niveau et de CACI sont reprises depuis la fiche adhérent.</p>
    {form.blocks.map(block => <label className="checkbox" key={block}><input type="checkbox" checked onChange={() => setForm({ ...form, blocks: form.blocks.filter(value => value !== block) })} /> {blockLabels[block]}</label>)}
    {Object.keys(blockLabels).filter(block => !form.blocks.includes(block as never)).map(block => <label className="checkbox" key={block}><input type="checkbox" onChange={() => setForm({ ...form, blocks: [...form.blocks, block as never] })} /> {blockLabels[block]}</label>)}
    <button onClick={() => void save()}>Enregistrer les options</button>{message && <p role="status">{message}</p>}
  </section>;
}

function RegistrationPage({ token }: { token: string }) {
  const [data, setData] = useState<{ outing: Outing; form: RegistrationForm; registrations: Registration[]; memberId: string; wetsuitSizes: string[] } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [preferencesFor, setPreferencesFor] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    setData(null);
    setAnswers({});
    setPreferencesFor(null);
    void memberRequest<typeof data>(`/api/inscriptions/${encodeURIComponent(token)}`).then(value => setData(value)).catch(() => setMessage("Formulaire introuvable ou accès non autorisé."));
  }, [token]);
  useEffect(() => {
    if (!data) return;
    const key = `ya-plouf:registration-options:${data.memberId}`;
    if (preferencesFor === key) return;
    const choices: Record<string, string[]> = {
      blocks: data.form.options.blocks,
      regulator: data.form.options.regulator,
      stab: data.form.options.stab,
      wetsuit: data.wetsuitSizes,
      travel: data.form.options.travel,
    };
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, unknown>;
      const restored = Object.fromEntries(Object.entries(choices).filter(([field]) => data.form.blocks.includes(field as RegistrationForm["blocks"][number]))
        .flatMap(([field, options]) => typeof saved[field] === "string" && options.includes(saved[field] as string) ? [[field, saved[field] as string]] : []));
      setAnswers(restored);
    } catch {
      setAnswers({});
    }
    setPreferencesFor(key);
  }, [data, preferencesFor]);
  useEffect(() => {
    if (!data) return;
    const key = `ya-plouf:registration-options:${data.memberId}`;
    if (preferencesFor !== key) return;
    const choices: Record<string, string[]> = {
      blocks: data.form.options.blocks,
      regulator: data.form.options.regulator,
      stab: data.form.options.stab,
      wetsuit: data.wetsuitSizes,
      travel: data.form.options.travel,
    };
    try {
      const previous = JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, unknown>;
      const saved: Record<string, string> = {};
      for (const field of Object.keys(choices)) if (typeof previous[field] === "string") saved[field] = previous[field] as string;
      for (const [field, options] of Object.entries(choices)) {
        if (!data.form.blocks.includes(field as RegistrationForm["blocks"][number])) continue;
        const value = answers[field];
        if (value && options.includes(value)) saved[field] = value;
        else delete saved[field];
      }
      localStorage.setItem(key, JSON.stringify(saved));
    } catch {
      // La mémorisation locale est facultative si le stockage du navigateur est indisponible.
    }
  }, [answers, data, preferencesFor]);
  if (!data) return <main><p>{message || "Chargement du formulaire…"}</p></main>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { await memberRequest(`/api/inscriptions/${encodeURIComponent(token)}`, { method: "POST", body: JSON.stringify({ answers }) }); setMessage("Votre inscription est enregistrée."); const refreshed = await memberRequest<typeof data>(`/api/inscriptions/${encodeURIComponent(token)}`); setData(refreshed); }
    catch { setMessage("Inscription impossible."); }
  }
  const warning = (registration: Registration) => registration.caciValidUntil && registration.caciValidUntil < data.outing.startsOn
    ? ["CACI périmé à la date de la sortie"]
    : !registration.caciValidatedAt ? ["CACI non validé par un DP"] : [];
  return <main className="registration-page"><header><nav><a href="/" aria-label="Adhérents"><span className="nav-icon" aria-hidden="true">👥</span><span className="nav-label">Adhérents</span></a><a href="/sorties" aria-label="Sorties"><span className="nav-icon" aria-hidden="true">🐠</span><span className="nav-label">Sorties</span></a></nav><h1>{data.outing.startsOn} — {data.outing.location}</h1>{data.outing.description && <p className="outing-description">{data.outing.description}</p>}<p>{data.outing.organizer && `Organisateur : ${data.outing.organizer}`}{data.outing.divingDirector && ` · DP : ${data.outing.divingDirector}`}</p></header>
    <form className="member-form" onSubmit={submit}><p>Votre identité, votre niveau et votre CACI sont récupérés depuis votre fiche adhérent. Vos choix de matériel et de voyage sont mémorisés dans ce navigateur pour vos prochaines inscriptions ; le commentaire ne l’est pas.</p>
      {data.form.blocks.includes("blocks") && <label>Bloc<select value={answers.blocks ?? ""} onChange={event => setAnswers({ ...answers, blocks: event.target.value })}><option value="">Pas de préférence</option>{data.form.options.blocks.map(value => <option key={value}>{value}</option>)}</select></label>}
      {data.form.blocks.includes("regulator") && <label>Détendeur club<select value={answers.regulator ?? ""} onChange={event => setAnswers({ ...answers, regulator: event.target.value })}><option value="">Sélectionner</option>{data.form.options.regulator.map(value => <option key={value}>{value}</option>)}</select></label>}
      {data.form.blocks.includes("stab") && <label>Gilet stabilisateur<select value={answers.stab ?? ""} onChange={event => setAnswers({ ...answers, stab: event.target.value })}><option value="">Sélectionner</option>{data.form.options.stab.map(value => <option key={value}>{value}</option>)}</select></label>}
      {data.form.blocks.includes("wetsuit") && <label>Combinaison<select value={answers.wetsuit ?? ""} onChange={event => setAnswers({ ...answers, wetsuit: event.target.value })}><option value="">Aucune</option>{data.wetsuitSizes.map(value => <option key={value}>{value}</option>)}</select></label>}
      {data.form.blocks.includes("travel") && <label>Voyage<select value={answers.travel ?? ""} onChange={event => setAnswers({ ...answers, travel: event.target.value })}><option value="">Sélectionner</option>{data.form.options.travel.map(value => <option key={value}>{value}</option>)}</select></label>}
      <label>Commentaire<textarea value={answers.comment ?? ""} onChange={event => setAnswers({ ...answers, comment: event.target.value })} maxLength={2_000} rows={4} placeholder="Précision pour l’organisateur…" /></label>
      <button>Valider mon inscription</button>{message && <p role="status">{message}</p>}
    </form><section><h2>Personnes inscrites</h2>{data.registrations.length === 0 ? <p>Aucune inscription.</p> : <div className="table-scroll"><table className="registration-table"><thead><tr><th>Adhérent</th><th>Statut</th><th>Bloc</th><th>Détendeur</th><th>Stab</th><th>Combinaison</th><th>Voyage</th><th>Commentaire</th><th>CACI</th></tr></thead><tbody>{data.registrations.map(registration => <tr key={registration.id}>
      <th scope="row" className="registration-member"><div className="registration-member-heading">{registration.memberProfile.photoData ? <img className="registration-photo" src={registration.memberProfile.photoData} alt="" /> : <span className="registration-photo registration-photo-placeholder" aria-hidden="true">{registration.firstName.charAt(0)}{registration.lastName.charAt(0)}</span>}<span>{registration.firstName} {registration.lastName}</span></div><div className="registration-competencies"><MemberLabels member={registration.memberProfile} /></div></th>
      <td>{registration.status === "confirmed" ? "Confirmé" : registration.status === "waitlisted" ? "Liste d’attente" : "Annulé"}</td><td>{registration.answers.blocks || "—"}</td><td>{registration.answers.regulator || "—"}</td><td>{registration.answers.stab || "—"}</td><td>{registration.answers.wetsuit || "—"}</td><td>{registration.answers.travel || "—"}</td><td className="registration-comment">{registration.answers.comment || "—"}</td><td>{warning(registration).map(value => <span className="registration-warning" key={value}>{value}</span>)}{warning(registration).length === 0 ? "OK" : null}</td>
    </tr>)}</tbody></table></div>}</section>
  </main>;
}

function AppIcon() {
  const [icon, setIcon] = useState<string | null>(null);
  const [burst, setBurst] = useState<{ id: number; icon: string | null } | null>(null);
  const navigationTimer = useRef<number | null>(null);
  useEffect(() => {
    void fetch(`${apiBaseUrl}/api/settings/icon`).then(response => response.json() as Promise<{ appIconData: string | null }>).then(settings => setIcon(settings.appIconData)).catch(() => undefined);
  }, []);
  useEffect(() => {
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!favicon) return;
    favicon.href = icon ?? "/assets/app-icon-default.png";
    favicon.type = icon?.match(/^data:(image\/[^;]+)/)?.[1] ?? "image/png";
  }, [icon]);

  function celebrate() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (window.location.pathname !== "/") window.location.assign("/");
      return;
    }
    setBurst(previous => ({ id: (previous?.id ?? 0) + 1, icon }));
    if (navigationTimer.current !== null) window.clearTimeout(navigationTimer.current);
    navigationTimer.current = window.setTimeout(() => {
      setBurst(null);
      if (window.location.pathname !== "/") window.location.assign("/");
    }, 900);
  }

  const displayedIcon = icon ?? "/assets/app-icon-default.png";
  return <>
    <button className="app-icon" type="button" aria-label="Lancer des confettis" onClick={celebrate}>
      <img className="app-icon-mark" src={displayedIcon} alt="" />
      <img className="app-icon-title" src="/assets/app-title.png" alt="" />
    </button>
    {burst && <div className="logo-confetti" key={burst.id} aria-hidden="true">
      {Array.from({ length: 18 }, (_, index) => {
        const angle = (index / 17) * Math.PI / 2;
        const distance = 5 + (index % 4) * 2;
        const style = {
          "--x": `${Math.cos(angle) * distance}rem`,
          "--y": `${Math.sin(angle) * distance}rem`,
          "--spin": `${(index % 2 ? 1 : -1) * (120 + index * 19)}deg`,
        } as CSSProperties;
        return <span className="logo-confetti-piece" key={index} style={style}>
          <img className="confetti-mark" src={burst.icon ?? "/assets/app-icon-default.png"} alt="" />
        </span>;
      })}
    </div>}
  </>;
}

function SettingsPage({ isAdmin }: { isAdmin: boolean }) {
  const [values, setValues] = useState<AppSettings>({ appIconData: null, emailFrom: "", outingsEmail: "", wetsuitSizes: [], blockOptions: [], stabOptions: [], travelOptions: [] });
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const iconInput = useRef<HTMLInputElement>(null);
  useEffect(() => { void memberRequest<AppSettings>("/api/settings").then(settings => setValues(settings)).catch(() => setMessage("Chargement des paramètres indisponible.")); }, []);
  function chooseIcon(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024 || !/^image\/(jpeg|png|webp|gif|svg\+xml)$/.test(file.type)) { setMessage("L’icône doit être une image de 5 Mo maximum."); return; }
    const reader = new FileReader();
    reader.onload = () => setValues(current => ({ ...current, appIconData: String(reader.result) }));
    reader.readAsDataURL(file);
  }
  function removeIcon() {
    setValues(current => ({ ...current, appIconData: null }));
    if (iconInput.current) iconInput.current.value = "";
    setMessage("Logo personnalisé supprimé. Enregistrez les paramètres pour rétablir le logo par défaut.");
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage("");
    try { await memberRequest<AppSettings>("/api/settings", { method: "PATCH", body: JSON.stringify(values) }); setMessage("Paramètres enregistrés."); }
    catch (error) { setMessage(error instanceof RequestError ? error.message : "Enregistrement indisponible."); }
    finally { setPending(false); }
  }
  if (!isAdmin) return <main><h1>Accès réservé aux administrateurs</h1><p>Vous n’avez pas accès aux paramètres de l’application.</p></main>;
  return <main><header><nav><a href="/" aria-label="Adhérents"><span className="nav-icon" aria-hidden="true">👥</span><span className="nav-label">Adhérents</span></a><a href="/sorties" aria-label="Sorties"><span className="nav-icon" aria-hidden="true">🐠</span><span className="nav-label">Sorties</span></a><a href="/parametres" aria-label="Paramètres"><span className="nav-icon" aria-hidden="true">⚙️</span><span className="nav-label">Paramètres</span></a></nav><h1>Paramètres de l’application</h1><p>Configuration générale du club</p></header>
    {isAdmin && <section aria-labelledby="invitation-title"><h2 id="invitation-title">Accès des adhérents</h2><AdminInvitation /></section>}
    <form className="member-form" onSubmit={save}>
      <label>Icône de l’application<input ref={iconInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" onChange={chooseIcon} /></label>
      <div className="app-icon-preview-wrap">
        <img className="app-icon-preview" src={values.appIconData ?? "/assets/app-icon-default.png"} alt={values.appIconData ? "Aperçu de l’icône personnalisée" : "Aperçu du logo par défaut"} />
        {values.appIconData && <button className="app-icon-remove" type="button" aria-label="Supprimer le logo personnalisé" title="Supprimer le logo personnalisé" onClick={removeIcon}>×</button>}
      </div>
      {!values.appIconData && <small>Logo par défaut</small>}
      <label>Adresse e-mail d’expédition<input type="email" value={values.emailFrom ?? ""} onChange={event => setValues({ ...values, emailFrom: event.target.value })} placeholder="club@example.org" /></label>
      <label>Adresse e-mail du groupe pour les sorties<input type="email" value={values.outingsEmail ?? ""} onChange={event => setValues({ ...values, outingsEmail: event.target.value })} placeholder="sorties@example.org" /></label>
      <label>Tailles des combinaisons du club (une par ligne)<textarea value={(values.wetsuitSizes ?? []).join("\n")} onChange={event => setValues({ ...values, wetsuitSizes: event.target.value.split("\n").map(size => size.trim()).filter(Boolean) })} rows={8} placeholder={"Homme S\nHomme L\nHomme XL\nFemme S"} /></label>
      <label>Tailles de blocs (une par ligne)<textarea value={values.blockOptions.join("\n")} onChange={event => setValues({ ...values, blockOptions: event.target.value.split("\n").map(value => value.trim()).filter(Boolean) })} rows={4} /></label>
      <label>Tailles de gilets stabilisateurs (une par ligne)<textarea value={values.stabOptions.join("\n")} onChange={event => setValues({ ...values, stabOptions: event.target.value.split("\n").map(value => value.trim()).filter(Boolean) })} rows={6} /></label>
      <label>Options de voyage (une par ligne)<textarea value={values.travelOptions.join("\n")} onChange={event => setValues({ ...values, travelOptions: event.target.value.split("\n").map(value => value.trim()).filter(Boolean) })} rows={6} /></label>
      <button disabled={pending}>Enregistrer les paramètres</button>{message && <p role="status">{message}</p>}
    </form>
  </main>;
}

type AuthMethods = { google: boolean; magicLink: boolean; bootstrap: boolean; preview?: boolean };
type AuthMember = { id: string; firstName: string; lastName: string; photoData?: string | null };
type AuthSession = { authenticated: true; authorized: boolean; name: string; email: string; emailVerified: boolean; role: string; members: AuthMember[]; preview?: boolean };

function LoginPage({ methods }: { methods: AuthMethods }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function magicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage("");
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/sign-in/magic-link`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, callbackURL: window.location.origin }) });
      setMessage(response.ok ? "Si cette adresse est autorisée, un lien de connexion vient d’être envoyé." : "L’envoi du lien de connexion est indisponible.");
    } catch { setMessage("Impossible de joindre l’API. Réessayez."); }
    finally { setPending(false); }
  }
  async function google() {
    setPending(true); setMessage("");
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/sign-in/social`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider: "google", callbackURL: window.location.origin }) });
      const result = await response.json() as { url?: string };
      if (!response.ok || !result.url) throw new Error();
      window.location.assign(result.url);
    } catch { setMessage("La connexion Google est indisponible."); setPending(false); }
  }
  async function previewLogin() {
    setPending(true); setMessage("");
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/preview-login`, { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error();
      window.location.reload();
    } catch { setMessage("Connexion de preview indisponible."); setPending(false); }
  }
  return <main><h1>Connexion à Y’a plouf !</h1><p>Connectez-vous avec une méthode configurée pour votre installation.</p>
    {methods.preview && <button disabled={pending} onClick={() => void previewLogin()}>Ouvrir la preview de démonstration</button>}
    {methods.google && <button disabled={pending} onClick={() => void google()}>Continuer avec Google</button>}
    {methods.magicLink && <form onSubmit={event => void magicLink(event)}><label>Adresse e-mail<input type="email" value={email} onChange={event => setEmail(event.target.value)} required autoComplete="email" /></label><button disabled={pending}>Recevoir un lien de connexion</button></form>}
    {!methods.google && !methods.magicLink && <p>Aucun fournisseur de connexion n’est configuré.</p>}
    {message && <p role="status">{message}</p>}</main>;
}

function AuthGate({ children }: { children: (session: AuthSession) => ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [methods, setMethods] = useState<AuthMethods>({ google: false, magicLink: false, bootstrap: false });
  const [loaded, setLoaded] = useState(false);
  const [activeMember, setActiveMember] = useState(localStorage.getItem("ya-plouf.active-member") ?? "");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  useEffect(() => {
    void Promise.all([
      fetch(`${apiBaseUrl}/api/session`, { credentials: "include" }).then(response => response.ok ? response.json() as Promise<AuthSession> : null),
      fetch(`${apiBaseUrl}/api/auth/methods`).then(response => response.ok ? response.json() as Promise<AuthMethods> : { google: false, magicLink: false, bootstrap: false }),
    ]).then(([current, configured]) => { setSession(current); setMethods(configured); }).catch(() => setSession(null)).finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    const memberId = session?.members.find(member => member.id === activeMember)?.id ?? session?.members[0]?.id;
    if (!session?.authorized || !memberId || session.members.find(member => member.id === memberId)?.photoData) {
      setProfilePhoto(null);
      return;
    }
    setProfilePhoto(null);
    const controller = new AbortController();
    void fetch(`${apiBaseUrl}/api/members/${memberId}`, { credentials: "include", headers: { "X-Ya-Plouf-Member": memberId }, signal: controller.signal })
      .then(response => response.ok ? response.json() as Promise<MemberRecord> : null)
      .then(member => setProfilePhoto(member?.photoData ?? null))
      .catch(() => undefined);
    return () => controller.abort();
  }, [session, activeMember]);
  if (!loaded) return <main><p>Vérification de la connexion…</p></main>;
  if (!session) return <LoginPage methods={methods} />;
  if (!session.authorized) return <main><h1>Compte en attente de rattachement</h1><p>Un administrateur doit rattacher ce compte à une fiche adhérent à l’aide d’une invitation.</p><InvitationRedemption onRedeemed={() => window.location.reload()} /><AdminBootstrap session={session} available={methods.bootstrap} /><button onClick={() => void fetch(`${apiBaseUrl}/api/auth/sign-out`, { method: "POST", credentials: "include" }).then(() => window.location.reload())}>Se déconnecter</button></main>;
  const selectedMember = session.members.find(member => member.id === activeMember) ?? session.members[0];
  const memberName = selectedMember ? `${selectedMember.firstName} ${selectedMember.lastName}` : session.name;
  return <div className={`app-shell${session.role === "admin" ? " app-shell-admin" : ""}`}><AppIcon /><div className="session-toolbar">{session.members.length > 1 && <label>Profil actif<select value={selectedMember?.id ?? ""} onChange={event => { localStorage.setItem("ya-plouf.active-member", event.target.value); setActiveMember(event.target.value); }} aria-label="Profil adhérent actif">{session.members.map(member => <option key={member.id} value={member.id}>{member.firstName} {member.lastName}</option>)}</select></label>}<div className="account-menu"><button className="account-avatar" type="button" aria-label={`${memberName} : ${accountMenuOpen ? "masquer" : "afficher"} le menu du compte`} aria-expanded={accountMenuOpen} onClick={() => setAccountMenuOpen(open => !open)}>{(selectedMember?.photoData ?? profilePhoto) ? <img src={selectedMember?.photoData ?? profilePhoto ?? ""} alt="" /> : <span aria-hidden="true">{selectedMember ? `${selectedMember.firstName.charAt(0)}${selectedMember.lastName.charAt(0)}` : "?"}</span>}</button>{accountMenuOpen && <button className="account-sign-out" onClick={() => void fetch(`${apiBaseUrl}/api/auth/${session.preview ? "preview-logout" : "sign-out"}`, { method: "POST", credentials: "include" }).then(() => window.location.reload())}>Se déconnecter</button>}</div></div>{children(session)}</div>;
}

function AdminBootstrap({ session, available }: { session: AuthSession; available: boolean }) {
  const [setupToken, setSetupToken] = useState("");
  const [matches, setMatches] = useState<AuthMember[]>([]);
  const [optionsChecked, setOptionsChecked] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  if (!available || !session.emailVerified) return null;
  async function loadOptions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage("");
    try {
      const result = await memberRequest<{ members: AuthMember[] }>("/api/auth/bootstrap-options", { method: "POST", body: JSON.stringify({ setupToken }) });
      setMatches(result.members); setMemberId(result.members[0]?.id ?? "");
      setOptionsChecked(true);
      if (result.members.length === 0) setMessage("Aucune fiche active ne correspond à cette adresse. Vous pouvez créer la première fiche administrateur.");
      else if (result.members.length > 1) setMessage("Plusieurs fiches partagent cette adresse. Choisissez explicitement la bonne fiche.");
    } catch { setMessage("Jeton invalide, initialisation déjà effectuée ou adresse sans fiche correspondante."); }
    finally { setPending(false); }
  }
  async function initialize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage("");
    const body = matches.length > 0 ? { setupToken, memberId } : { setupToken, member: { firstName, lastName, email: session.email, phone: null, heldLevel: "Débutant", teachingLevel: null, qualifications: [], lastCaci: "1900-01-01", caciValidUntil: null, caciObservations: null, caciAttachmentData: null, caciAttachmentName: null, photoData: null } };
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/bootstrap-admin`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error("Initialisation indisponible ou déjà effectuée.");
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Initialisation indisponible."); }
    finally { setPending(false); }
  }
  return <details><summary>Initialiser le premier administrateur</summary>
    {!optionsChecked && <form onSubmit={event => void loadOptions(event)}><label>Jeton d’initialisation<input type="password" value={setupToken} onChange={event => setSetupToken(event.target.value)} required autoComplete="off" /></label><button disabled={pending}>Vérifier</button></form>}
    {optionsChecked && <form onSubmit={event => void initialize(event)}>
      {matches.length > 0 ? <label>Fiche adhérent<select value={memberId} onChange={event => setMemberId(event.target.value)} required>{matches.map(member => <option key={member.id} value={member.id}>{member.firstName} {member.lastName}</option>)}</select></label> : <><label>Prénom<input value={firstName} onChange={event => setFirstName(event.target.value)} required /></label><label>Nom<input value={lastName} onChange={event => setLastName(event.target.value)} required /></label></>}
      <button disabled={pending}>Initialiser l’administrateur</button></form>}
    {message && <p role="status">{message}</p>}
  </details>;
}

function InvitationRedemption({ onRedeemed }: { onRedeemed: () => void }) {
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  async function redeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/redeem-invitation`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      if (!response.ok) throw new Error(response.status === 409 ? "Invitation expirée, déjà utilisée ou destinée à une autre adresse." : "Rattachement impossible.");
      const result = await response.json() as { member: AuthMember };
      localStorage.setItem("ya-plouf.active-member", result.member.id);
      onRedeemed();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Rattachement impossible."); }
  }
  return <form onSubmit={event => void redeem(event)}><label>Jeton d’invitation<input value={token} onChange={event => setToken(event.target.value)} required autoComplete="off" /></label><button>Rattacher ma fiche</button>{message && <p role="alert">{message}</p>}</form>;
}

function AdminInvitation() {
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [memberId, setMemberId] = useState("");
  const [invitation, setInvitation] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { void memberRequest<MemberRecord[]>("/api/members?includeArchived=false").then(values => setMembers(values.filter(member => member.email))).catch(() => setMessage("Liste des adhérents indisponible.")); }, []);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setInvitation("");
    try {
      const result = await memberRequest<{ token: string; email: string; expiresAt: string }>("/api/admin/invitations", { method: "POST", body: JSON.stringify({ memberId }) });
      setInvitation(result.token); setMessage(`Jeton pour ${result.email} (valable jusqu’au ${new Date(result.expiresAt).toLocaleString()}). À transmettre à l’adhérent.`);
    } catch (error) { setMessage(error instanceof RequestError && error.status === 409 ? "Cette fiche possède déjà un compte ou une invitation active." : "Création de l’invitation impossible."); }
  }
  return <details><summary>Inviter un adhérent</summary><form onSubmit={event => void create(event)}><label>Fiche adhérent<select value={memberId} onChange={event => setMemberId(event.target.value)} required><option value="">Sélectionner…</option>{members.map(member => <option key={member.id} value={member.id}>{member.firstName} {member.lastName} — {member.email}</option>)}</select></label><button disabled={!memberId}>Créer une invitation</button></form>{invitation && <label>Jeton à transmettre<input readOnly value={invitation} onFocus={event => event.currentTarget.select()} /></label>}{message && <p role="status">{message}</p>}</details>;
}

function Proposal({ change, apply }: { change: SafetyView["changes"][number]; apply: (action: Action) => void }) {
  const { candidate } = change;
  const name = fullName(candidate.profile);
  if (change.kind === "cancelled") return <li>{name} — inscription annulée. Le DP peut retirer ce participant s’il le décide.</li>;
  if (change.kind === "refresh") {
    const { field, participantId } = change;
    return <li>
      <strong>{name}</strong> · {fields[field]} · {showValue(change.before[field])} → {showValue(candidate.profile[field])}
      <button onClick={() => apply({ kind: "refresh", registrationId: candidate.id, participantId, field })}>Approuver ce changement</button>
    </li>;
  }
  if (change.kind === "link") {
    const { participantId } = change;
    return <li>{name} — inscription confirmée après ajout manuel
      <button onClick={() => apply({ kind: "link", registrationId: candidate.id, participantId })}>Rattacher l’inscription</button>
    </li>;
  }
  return <li>{name} — nouvelle inscription confirmée
    <Warnings warnings={change.warnings} />
    <button onClick={() => apply({ kind: "import", registrationId: candidate.id })}>Importer</button>
  </li>;
}

function Warnings({ warnings }: { warnings: string[] }) {
  return warnings.length > 0 && <ul className="alerts">{warnings.map(value => <li key={value}>{alerts[value]}</li>)}</ul>;
}

function ProfileDetails({ profile, warnings }: { profile: Profile; warnings: string[] }) {
  return <>
    <strong>{fullName(profile)}</strong>
    <div>{fields.heldLevel} · {showValue(profile.heldLevel)}</div>
    <div>{fields.qualifications} · {showValue(profile.qualifications)}</div>
    <div>{fields.lastCaci} · {showValue(profile.lastCaci)}</div>
    <div>{fields.caciValidUntil} · {showValue(profile.caciValidUntil)}</div>
    <div>{fields.caciValidatedAt} · {profile.caciValidatedAt ? "Validé" : "Non validé"}</div>
    <Warnings warnings={warnings} />
  </>;
}

function AddParticipant({ access, apply }: { access: Access; apply: (action: Action) => Promise<boolean> }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [message, setMessage] = useState("");
  const [searching, setSearching] = useState(false);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    setMessage("");
    setMembers([]);
    setSearching(true);
    try {
      const found = await request<Member[]>(access, undefined, `/adherents?nom=${encodeURIComponent(name)}`);
      setMembers(found);
      if (!found.length) setMessage("Aucun adhérent trouvé.");
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Recherche indisponible.");
    } finally {
      setSearching(false);
    }
  }

  async function addGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const text = (field: string) => String(values.get(field) ?? "").trim();
    const added = await apply({
      kind: "add_guest",
      verified: true,
      profile: {
        firstName: text("firstName"), lastName: text("lastName"),
        heldLevel: text("heldLevel") || null, lastCaci: text("lastCaci") || null,
        caciValidUntil: null, caciValidatedAt: null,
        qualifications: text("qualifications").split(",").map(value => value.trim()).filter(Boolean),
      },
    });
    if (added) form.reset();
  }

  return <section aria-labelledby="add-title">
    <h2 id="add-title">Ajouter un participant</h2>
    <details>
      <summary>Adhérent</summary>
      <form onSubmit={search}>
        <label>Nom ou prénom<input name="name" minLength={2} maxLength={100} required /></label>
        <button disabled={searching}>Rechercher</button>
      </form>
      {message && <p role="status">{message}</p>}
      {members.length > 0 && <ul>{members.map(member => <li key={member.id}>{fullName(member)}
        <button onClick={() => void apply({ kind: "add_member", memberId: member.id })}>Ajouter</button>
      </li>)}</ul>}
    </details>
    <details>
      <summary>Invité non adhérent</summary>
      <form onSubmit={addGuest}>
        <label>Prénom<input name="firstName" maxLength={100} required /></label>
        <label>Nom<input name="lastName" maxLength={100} required /></label>
        <label>Niveau de plongée<input name="heldLevel" maxLength={100} /></label>
        <label>Qualifications utiles (séparées par une virgule)<input name="qualifications" maxLength={500} /></label>
        <label>Date du dernier CACI<input type="date" name="lastCaci" /></label>
        <label className="checkbox"><input type="checkbox" required /> J’ai vérifié les informations renseignées pour cet invité.</label>
        <button>Ajouter l’invité</button>
      </form>
    </details>
  </section>;
}

function SheetPage({ access, initial, disconnect }: { access: Access; initial: SafetyView; disconnect: () => void }) {
  const [view, setView] = useState(initial);
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<Submission | null>(null);
  const [message, setMessage] = useState("");
  const [workStale, setWorkStale] = useState(false);

  async function reload() {
    try {
      setView(await request<SafetyView>(access));
      setWorkStale(false);
      return true;
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Actualisation indisponible. Réessayez après reconnexion.");
      setWorkStale(true);
      return false;
    }
  }

  async function submit(command: Submission) {
    setPending(true);
    setMessage("");
    try {
      await request(access, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": command.key },
        body: JSON.stringify({ token: command.token, action: command.action }),
      });
      setRetry(null);
      if (await reload()) setMessage("Modification enregistrée.");
      return true;
    } catch (error) {
      if (error instanceof RequestError && error.status < 500) {
        setRetry(null);
        if ([403, 409, 423].includes(error.status)) await reload();
        setMessage(error.message);
      } else {
        setRetry(command);
        setMessage("Enregistrement à confirmer. Réessayez la même demande après reconnexion.");
      }
      return false;
    } finally {
      setPending(false);
    }
  }

  const apply = (action: Action) => submit({ action, token: view.token, key: crypto.randomUUID() });

  return <>
    <div className="toolbar">
      <p>Sortie du <time dateTime={view.startsOn}>{view.startsOn}</time></p>
      <button onClick={disconnect}>Fermer la feuille</button>
    </div>
    <button disabled={pending || !!retry} onClick={async () => {
      setPending(true);
      setMessage("");
      await reload();
      setPending(false);
    }}>Actualiser</button>
    {message && <p role="status">{message}</p>}
    {retry && <button disabled={pending} onClick={() => void submit(retry)}>Réessayer la demande</button>}
    {!view.canWrite && <p>Feuille en lecture seule pour cette sortie.</p>}
    <fieldset disabled={pending || !!retry || workStale || !view.canWrite}>
      {view.revision === 0 ? <section>
        <h2>Inscrits confirmés</h2>
        {view.confirmed.length === 0 ? <p>Aucun inscrit confirmé.</p> : <ul className="participants">
          {view.confirmed.map(candidate => <li key={candidate.id}><ProfileDetails {...candidate} /></li>)}
        </ul>}
        <button disabled={view.confirmed.length === 0} onClick={() => void apply({ kind: "initialize" })}>Initialiser la feuille de sécurité</button>
      </section> : <>
        <section>
          <h2>Participants prévisionnels</h2>
          <ul className="participants">{view.participants.map(participant => <li key={participant.id}>
            <ProfileDetails profile={participant.snapshot.profile} warnings={participant.warnings} />
            {participant.origin === "guest" && <div>Invité · vérification DP consignée</div>}
            {participant.removed && <div>Retiré par le DP</div>}
            <button onClick={() => void apply({ kind: participant.removed ? "restore" : "remove", participantId: participant.id })}>
              {participant.removed ? "Rétablir" : "Retirer"}
            </button>
          </li>)}</ul>
        </section>
        <section>
          <h2>Écarts à examiner</h2>
          {view.changes.length === 0 ? <p>Aucun écart.</p> : <ul className="participants">{view.changes.map(change =>
            <Proposal key={`${change.candidate.id}:${change.kind}:${change.kind === "refresh" ? change.field : ""}`} change={change} apply={apply} />,
          )}</ul>}
        </section>
        <AddParticipant access={access} apply={apply} />
      </>}
    </fieldset>
  </>;
}

function SafetyApp() {
  const [session, setSession] = useState<{ access: Access; view: SafetyView } | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const access = { outing: String(form.get("outing")).trim(), token: String(form.get("token")).trim() };
    setMessage("");
    setPending(true);
    try {
      setSession({ access, view: await request<SafetyView>(access) });
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Connexion indisponible.");
    } finally {
      setPending(false);
    }
  }

  return <><AppIcon /><main>
    <header><nav className="safety-navigation"><a href="/" aria-label="Adhérents"><span className="nav-icon" aria-hidden="true">👥</span><span className="nav-label">Adhérents</span></a></nav><h1>Feuille de sécurité</h1></header>
    {session ? <SheetPage access={session.access} initial={session.view} disconnect={() => setSession(null)} />
      : <form onSubmit={connect}>
        <label>Identifiant de la sortie<input name="outing" autoComplete="off" required /></label>
        <label>Jeton d’accès DP<input name="token" type="password" autoComplete="off" required /></label>
        <button disabled={pending}>Ouvrir la sortie</button>
        {message && <p role="alert">{message}</p>}
      </form>}
  </main></>;
}

function App() {
  if (window.location.pathname.startsWith("/securite")) return <SafetyApp />;
  const registrationMatch = window.location.pathname.match(/^\/inscriptions\/([^/]+)/);
  return <AuthGate>{session => registrationMatch ? <RegistrationPage token={registrationMatch[1]} />
    : window.location.pathname.startsWith("/sorties") ? <OutingPage isAdmin={session.role === "admin"} /> : window.location.pathname.startsWith("/parametres") ? <SettingsPage isAdmin={session.role === "admin"} /> : <MemberPage />}</AuthGate>;
}

createRoot(document.getElementById("root")!).render(<App />);
