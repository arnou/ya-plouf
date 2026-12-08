import { randomBytes, randomUUID } from "node:crypto";
import { members } from "../packages/application/members.ts";
import { outings } from "../packages/application/outings.ts";
import { registrations } from "../packages/application/registrations.ts";
import { migrateSqliteDatabase, openSqliteDatabase, sqliteDatabasePath } from "../packages/persistence-sqlite/database.ts";
import { sqliteMemberStore } from "../packages/persistence-sqlite/member-store.ts";
import { sqliteOutingStore } from "../packages/persistence-sqlite/outing-store.ts";
import { sqliteRegistrationStore } from "../packages/persistence-sqlite/registration-store.ts";
import { sqliteSessionAuth } from "../packages/persistence-sqlite/session-auth.ts";

const database = openSqliteDatabase(sqliteDatabasePath(process.env.DATABASE_PATH));
await migrateSqliteDatabase(database, new URL("../migrations/sqlite/", import.meta.url));
const memberStore = sqliteMemberStore(database);
const outingStore = sqliteOutingStore(database);
const registrationStore = sqliteRegistrationStore(database);
const memberService = members(memberStore, () => new Date().toISOString(), randomUUID);
const outingService = outings(outingStore, randomUUID, "00000000-0000-0000-0000-000000000001");
const registrationService = registrations(registrationStore, randomUUID);

const existingMembers = await memberService.list(true);
let member = existingMembers.find(value => value.email === "camille@example.test");
if (!member) {
  member = await memberService.create({
    firstName: "Camille", lastName: "Exemple", email: "camille@example.test", phone: null,
    heldLevel: "N2", teachingLevel: null, qualifications: ["RIFAP"], lastCaci: "2030-01-01",
    caciValidUntil: "2030-12-31", caciObservations: null, caciAttachmentData: null,
    caciAttachmentName: null, photoData: null,
  });
}

const startsOn = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
let outing = (await outingService.list()).find(value => value.location === "Sortie fictive — Houat" && value.startsOn === startsOn);
if (!outing) outing = await outingService.create({
  location: "Sortie fictive — Houat", startsOn, meetingTime: "07:30", diveTime: "09:00",
  capacity: null, registrationDeadline: null, status: "published",
  description: "Données de démonstration, à supprimer avant utilisation réelle.",
  organizer: "Équipe fictive", divingDirector: "DP fictif",
});
await registrationService.register(outing.id, member.id, { blocks: "12 litres", travel: "À définir", comment: "Donnée de démonstration" });

const token = randomBytes(32).toString("base64url");
await sqliteSessionAuth(database).login(member.email!, token);
console.log(`Sortie fictive : /inscriptions/${outing.registrationToken}`);
console.log(`Connexion locale : http://localhost:${process.env.PORT ?? 3000} — jeton de session : ${token}`);
database.close();
