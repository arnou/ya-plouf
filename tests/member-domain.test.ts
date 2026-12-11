import assert from "node:assert/strict";
import test from "node:test";
import { effectiveTeachingLevel, normalizeMemberInput, validateMemberInput } from "../packages/domain/member.ts";

const input = {
  firstName: "  Camille ", lastName: " Exemple ", email: " camille@example.test ", phone: " 0600000000 ",
  heldLevel: " N2 ", teachingLevel: " Initiateur ", qualifications: [" PA20 ", "", "PE40"], lastCaci: "2030-06-01", caciValidUntil: null, caciObservations: null, photoData: null,
};

test("normalise une fiche adhérent sans confondre le niveau détenu", () => {
  const normalized = normalizeMemberInput(input);
  assert.deepEqual(normalized, {
    firstName: "Camille", lastName: "Exemple", email: "camille@example.test", phone: "0600000000",
    heldLevel: "N2", teachingLevel: "Initiateur", qualifications: ["PA20", "PE40"], lastCaci: "2030-06-01", caciValidUntil: null, caciObservations: null, caciAttachmentData: null, caciAttachmentName: null, photoData: null,
  });
  assert.deepEqual(validateMemberInput(normalized), []);
});

test("refuse une identité incomplète et une date de CACI invalide", () => {
  assert.deepEqual(validateMemberInput({ ...input, firstName: " ", lastCaci: "hier" }), ["first_name_required", "invalid_last_caci"]);
  assert.deepEqual(validateMemberInput({ ...input, lastCaci: "2026-02-31" }), ["invalid_last_caci"]);
});

test("refuse une fiche sans niveau de plongée", () => {
  assert.deepEqual(validateMemberInput({ ...input, heldLevel: null }), ["held_level_required"]);
});

test("refuse un niveau qui ne fait pas partie de la liste FFESSM", () => {
  assert.deepEqual(validateMemberInput({ ...input, heldLevel: "N99" }), ["invalid_held_level"]);
});

test("accepte PA20 et PA40 comme niveaux détenus", () => {
  assert.deepEqual(validateMemberInput({ ...input, heldLevel: "PA20" }), []);
  assert.deepEqual(validateMemberInput({ ...input, heldLevel: "PA40" }), []);
});

test("calcule la prérogative d’un Initiateur selon son niveau détenu", () => {
  assert.equal(effectiveTeachingLevel("N2", "Initiateur"), "E1");
  assert.equal(effectiveTeachingLevel("PE60", "Initiateur"), "E1");
  assert.equal(effectiveTeachingLevel("PA40", "Initiateur"), "E1");
  assert.equal(effectiveTeachingLevel("N3", "Initiateur"), "E1");
  assert.equal(effectiveTeachingLevel("N4-GP", "Initiateur"), "E2");
  assert.equal(effectiveTeachingLevel("N5-DP", "Initiateur"), "E2");
  assert.equal(effectiveTeachingLevel("N1", "Initiateur"), null);
});

test("refuse les compétences exclusives sélectionnées ensemble", () => {
  assert.deepEqual(validateMemberInput({ ...input, qualifications: ["RIFAP", "ANTEOR", "Nitrox", "Nitrox confirmé"] }), [
    "exclusive_first_aid_competencies", "exclusive_nitrox_competencies",
  ]);
  assert.deepEqual(validateMemberInput({ ...input, teachingLevel: "E1" }), ["invalid_teaching_level"]);
  assert.deepEqual(validateMemberInput({ ...input, teachingLevel: "E3" }), ["invalid_teaching_level"]);
});
