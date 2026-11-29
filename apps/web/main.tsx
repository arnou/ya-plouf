import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { createRoot } from "react-dom/client";
import type { Action, SafetyView } from "../../packages/application/safety-sheets.ts";
import { FFESSM_LEVELS, MEMBER_COMPETENCIES } from "../../packages/domain/member.ts";
import type { Profile } from "../../packages/domain/safety-sheet.ts";
import "./style.css";

type Access = { outing: string; token: string };
type Submission = { action: Action; token: string; key: string };
type Member = { id: string; firstName: string; lastName: string };
type MemberRecord = Member & {
  email: string | null;
  phone: string | null;
  heldLevel: string | null;
  qualifications: string[];
  lastCaci: string | null;
  photoData: string | null;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
};
type CommissionSummary = { id: string; name: string; description: string; memberCount: number; createdAt: string; updatedAt: string };
type CommissionDetail = CommissionSummary & { members: Array<{ memberId: string; firstName: string; lastName: string; role: string; joinedAt: string }> };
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
};

const alerts: Record<string, string> = {
  held_level_missing: "Niveau détenu manquant",
  caci_missing: "CACI manquant",
  caci_after_outing: "CACI daté après le début de la sortie",
  caci_unverified: "Validité du CACI à vérifier",
};

const fields = { heldLevel: "Niveau détenu", qualifications: "Qualifications", lastCaci: "Dernier CACI" };
const fullName = (profile: { firstName: string; lastName: string }) => `${profile.firstName} ${profile.lastName}`;
const showValue = (value: string | string[] | null) => (Array.isArray(value) ? value.join(", ") : value) || "Non renseigné";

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
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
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
  firstName: "", lastName: "", email: "", phone: "", heldLevel: "", qualifications: [], lastCaci: "", photoData: null,
};

function memberFormValues(member: MemberRecord | null): MemberFormValues {
  return member ? { ...member } : emptyMember;
}

function MemberForm({ member, onSaved, onCancel }: { member: MemberRecord | null; onSaved: (member: MemberRecord) => void; onCancel: () => void }) {
  const [values, setValues] = useState<MemberFormValues>(() => memberFormValues(member));
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => setValues(memberFormValues(member)), [member]);

  function change(field: keyof MemberFormValues, value: string) {
    setValues(current => ({ ...current, [field]: value }));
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

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    const input = {
      ...values,
      email: values.email || null,
      phone: values.phone || null,
      heldLevel: values.heldLevel || null,
      qualifications: values.qualifications,
      lastCaci: values.lastCaci || null,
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
    <h2 id="member-form-title">{member ? "Modifier un adhérent" : "Nouvel adhérent"}</h2>
    <form onSubmit={save}>
      <label>Prénom<input value={values.firstName} onChange={event => change("firstName", event.target.value)} maxLength={100} required /></label>
      <label>Nom<input value={values.lastName} onChange={event => change("lastName", event.target.value)} maxLength={100} required /></label>
      <label>Adresse électronique<input type="email" value={values.email ?? ""} onChange={event => change("email", event.target.value)} maxLength={320} /></label>
      <label>Téléphone<input value={values.phone ?? ""} onChange={event => change("phone", event.target.value)} maxLength={50} /></label>
      <label>Niveau FFESSM détenu<select value={values.heldLevel ?? ""} onChange={event => change("heldLevel", event.target.value)}><option value="">Aucun niveau renseigné</option>{FFESSM_LEVELS.map(level => <option key={level} value={level}>{level}</option>)}</select></label>
      <fieldset className="competencies"><legend>Compétences complémentaires</legend>{MEMBER_COMPETENCIES.map(competency => {
        const incompatible = (competency === "RIFAP" && values.qualifications.includes("ANTEOR"))
          || (competency === "ANTEOR" && values.qualifications.includes("RIFAP"))
          || (competency === "Nitrox" && values.qualifications.includes("Nitrox confirmé"))
          || (competency === "Nitrox confirmé" && values.qualifications.includes("Nitrox"))
          || (["E1", "E2", "MF1", "MF2"].includes(competency) && ["E1", "E2", "MF1", "MF2"].some(value => value !== competency && values.qualifications.includes(value)));
        return <label className="checkbox" key={competency}><input type="checkbox" checked={values.qualifications.includes(competency)} disabled={incompatible} onChange={() => toggleCompetency(competency)} /> {competency}</label>;
      })}</fieldset>
      <label>Dernier CACI<input type="date" value={values.lastCaci ?? ""} onChange={event => change("lastCaci", event.target.value)} /></label>
      <label>Photo<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={choosePhoto} /></label>
      {values.photoData && <img className="member-photo-preview" src={values.photoData} alt="Aperçu de la photo de l’adhérent" />}
      <div className="form-actions"><button disabled={pending}>{member ? "Enregistrer" : "Créer l’adhérent"}</button>{member && <button type="button" onClick={onCancel}>Annuler</button>}</div>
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

  function saved(member: MemberRecord) {
    setSelected(member);
    setCreating(false);
    void load();
  }

  async function selectMember(member: MemberRecord) {
    try {
      setSelected(await memberRequest<MemberRecord>(`/api/members/${member.id}`));
      setCreating(false);
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Chargement indisponible.");
    }
  }

  return <main>
    <header><nav><a href="/">Adhérents</a><a href="/commissions">Commissions</a></nav><h1>Adhérents</h1><p>Référentiel du club</p></header>
    <div className="member-toolbar">
      <form onSubmit={event => { event.preventDefault(); void load(); }}>
        <label>Rechercher<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Nom, prénom ou e-mail" /></label>
        <button>Rechercher</button>
      </form>
      <label className="checkbox"><input type="checkbox" checked={includeArchived} onChange={event => setIncludeArchived(event.target.checked)} /> Inclure les archivés</label>
      <button onClick={() => { setSelected(null); setCreating(true); }}>Nouvel adhérent</button>
    </div>
    {message && <p role="alert">{message}</p>}
    <div className="member-layout">
      <section aria-labelledby="member-list-title"><h2 id="member-list-title">Liste des adhérents</h2>
        {members.length === 0 ? <p>Aucun adhérent trouvé.</p> : <ul className="member-list">{members.map(member =>
          <li key={member.id} className={member.status === "archived" ? "archived" : ""}>
            <button className="member-link" onClick={() => void selectMember(member)}><strong>{member.firstName} {member.lastName}</strong><span>{member.email || "E-mail non renseigné"}</span>{member.status === "archived" && <em>Archivé</em>}</button>
          </li>)}
        </ul>}
      </section>
      {(creating || selected) && <div><MemberForm member={selected} onSaved={saved} onCancel={() => { setSelected(null); setCreating(false); }} />{selected && <button className="secondary-action" onClick={() => void archive(selected)}>{selected.status === "active" ? "Archiver" : "Réactiver"}</button>}</div>}
    </div>
  </main>;
}

function CommissionForm({ commission, onSaved, onCancel }: { commission: CommissionSummary | null; onSaved: (commission: CommissionSummary) => void; onCancel: () => void }) {
  const [name, setName] = useState(commission?.name ?? "");
  const [description, setDescription] = useState(commission?.description ?? "");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => { setName(commission?.name ?? ""); setDescription(commission?.description ?? ""); }, [commission]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const saved = await memberRequest<CommissionSummary>(commission ? `/api/commissions/${commission.id}` : "/api/commissions", {
        method: commission ? "PATCH" : "POST", body: JSON.stringify({ name, description: description || null }),
      });
      onSaved(saved);
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Enregistrement indisponible.");
    } finally {
      setPending(false);
    }
  }

  return <section className="member-form" aria-labelledby="commission-form-title">
    <h2 id="commission-form-title">{commission ? "Modifier la commission" : "Nouvelle commission"}</h2>
    <form onSubmit={save}>
      <label>Nom<input value={name} onChange={event => setName(event.target.value)} maxLength={150} required /></label>
      <label>Description<textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={2_000} rows={4} /></label>
      <div className="form-actions"><button disabled={pending}>{commission ? "Enregistrer" : "Créer la commission"}</button>{commission && <button type="button" onClick={onCancel}>Annuler</button>}</div>
      {message && <p role="alert">{message}</p>}
    </form>
  </section>;
}

function CommissionPage() {
  const [commissions, setCommissions] = useState<CommissionSummary[]>([]);
  const [selected, setSelected] = useState<CommissionDetail | null>(null);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState<Member[]>([]);
  const [role, setRole] = useState("");

  async function load() {
    try {
      setCommissions(await memberRequest<CommissionSummary[]>("/api/commissions"));
      setMessage("");
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Chargement indisponible.");
    }
  }

  useEffect(() => { void load(); }, []);

  async function openCommission(commission: CommissionSummary) {
    try {
      setSelected(await memberRequest<CommissionDetail>(`/api/commissions/${commission.id}`));
      setCreating(false);
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Chargement indisponible.");
    }
  }

  async function searchMembers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setMemberResults(await memberRequest<Member[]>(`/api/members?q=${encodeURIComponent(memberQuery)}&includeArchived=false`));
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Recherche indisponible.");
    }
  }

  async function addMember(memberId: string) {
    if (!selected) return;
    try {
      await memberRequest(`/api/commissions/${selected.id}/members`, { method: "POST", body: JSON.stringify({ memberId, role: role || null }) });
      setRole("");
      setMemberResults([]);
      await openCommission(selected);
      await load();
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Ajout indisponible.");
    }
  }

  async function removeMember(memberId: string) {
    if (!selected) return;
    try {
      await memberRequest(`/api/commissions/${selected.id}/members/${memberId}`, { method: "DELETE" });
      await openCommission(selected);
      await load();
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Suppression indisponible.");
    }
  }

  function saved(commission: CommissionSummary) {
    setCreating(false);
    void load();
    void openCommission(commission);
  }

  return <main>
    <header><nav><a href="/">Adhérents</a><a href="/commissions">Commissions</a></nav><h1>Commissions</h1><p>Organisation du club</p></header>
    <div className="member-toolbar"><button onClick={() => { setSelected(null); setCreating(true); }}>Nouvelle commission</button></div>
    {message && <p role="alert">{message}</p>}
    <div className="member-layout">
      <section aria-labelledby="commission-list-title"><h2 id="commission-list-title">Liste des commissions</h2>
        {commissions.length === 0 ? <p>Aucune commission.</p> : <ul className="member-list">{commissions.map(commission => <li key={commission.id}><button className="member-link" onClick={() => void openCommission(commission)}><strong>{commission.name}</strong><span>{commission.memberCount} membre{commission.memberCount > 1 ? "s" : ""}</span></button></li>)}</ul>}
      </section>
      {(creating || selected) && <div>
        <CommissionForm commission={selected} onSaved={saved} onCancel={() => { setSelected(null); setCreating(false); }} />
        {selected && <section className="member-form"><h2>Membres de la commission</h2>
          {selected.members.length === 0 ? <p>Aucun membre.</p> : <ul className="member-list">{selected.members.map(member => <li key={member.memberId}><div className="member-link"><strong>{member.firstName} {member.lastName}</strong><span>{member.role}</span><button className="secondary-action" onClick={() => void removeMember(member.memberId)}>Retirer</button></div></li>)}</ul>}
          <form onSubmit={searchMembers}><label>Rechercher un adhérent<input value={memberQuery} onChange={event => setMemberQuery(event.target.value)} minLength={2} required /></label><button>Rechercher</button></form>
          {memberResults.length > 0 && <><label>Rôle dans la commission (facultatif)<input value={role} onChange={event => setRole(event.target.value)} maxLength={150} placeholder="Membre" /></label><ul className="member-list">{memberResults.map(member => <li key={member.id}><button className="member-link" onClick={() => void addMember(member.id)}><strong>{member.firstName} {member.lastName}</strong><span>Ajouter</span></button></li>)}</ul></>}
        </section>}
      </div>}
    </div>
  </main>;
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
        <label>Niveau détenu<input name="heldLevel" maxLength={100} /></label>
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

  return <main>
    <header><h1>Feuille de sécurité</h1></header>
    {session ? <SheetPage access={session.access} initial={session.view} disconnect={() => setSession(null)} />
      : <form onSubmit={connect}>
        <label>Identifiant de la sortie<input name="outing" autoComplete="off" required /></label>
        <label>Jeton d’accès DP<input name="token" type="password" autoComplete="off" required /></label>
        <button disabled={pending}>Ouvrir la sortie</button>
        {message && <p role="alert">{message}</p>}
      </form>}
  </main>;
}

function App() {
  if (window.location.pathname.startsWith("/securite")) return <SafetyApp />;
  if (window.location.pathname.startsWith("/commissions")) return <CommissionPage />;
  return <MemberPage />;
}

createRoot(document.getElementById("root")!).render(<App />);
