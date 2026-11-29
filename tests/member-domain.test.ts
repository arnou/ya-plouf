import assert from "node:assert/strict";
import test from "node:test";
import { normalizeMemberInput, validateMemberInput } from "../packages/domain/member.ts";

const input = {
  firstName: "  Camille ", lastName: " Exemple ", email: " camille@example.test ", phone: " 0600000000 ",
  heldLevel: " N2 ", qualifications: [" PA20 ", "", "PE40"], lastCaci: "2030-06-01", photoData: null,
};

test("normalise une fiche adhérent sans confondre le niveau détenu", () => {
  const normalized = normalizeMemberInput(input);
  assert.deepEqual(normalized, {
    firstName: "Camille", lastName: "Exemple", email: "camille@example.test", phone: "0600000000",
    heldLevel: "N2", qualifications: ["PA20", "PE40"], lastCaci: "2030-06-01", photoData: null,
  });
  assert.deepEqual(validateMemberInput(normalized), []);
});

test("refuse une identité incomplète et une date de CACI invalide", () => {
  assert.deepEqual(validateMemberInput({ ...input, firstName: " ", lastCaci: "hier" }), ["first_name_required", "invalid_last_caci"]);
  assert.deepEqual(validateMemberInput({ ...input, lastCaci: "2026-02-31" }), ["invalid_last_caci"]);
});

test("refuse un niveau qui ne fait pas partie de la liste FFESSM", () => {
  assert.deepEqual(validateMemberInput({ ...input, heldLevel: "N99" }), ["invalid_held_level"]);
});

test("refuse les compétences exclusives sélectionnées ensemble", () => {
  assert.deepEqual(validateMemberInput({ ...input, qualifications: ["RIFAP", "ANTEOR", "Nitrox", "Nitrox confirmé"] }), [
    "exclusive_first_aid_competencies", "exclusive_nitrox_competencies",
  ]);
  assert.deepEqual(validateMemberInput({ ...input, qualifications: ["E1", "MF1"] }), ["exclusive_supervision_competencies"]);
});
