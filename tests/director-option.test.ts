import assert from "node:assert/strict";
import test from "node:test";
import { directorOption } from "../apps/web/director-option.ts";

const member = { firstName: "Lou", lastName: "Martin", heldLevel: "N4-GP", teachingLevel: null };

test("DP : N5 et N5-DP affichent P5 sans modifier le nom enregistré", () => {
  for (const heldLevel of ["N5", "N5-DP"]) {
    assert.deepEqual(directorOption({ ...member, heldLevel }), {
      value: "Lou Martin", label: "Lou Martin — P5 (Exploration)",
    });
  }
});

test("DP : MF1 et MF2 permettent la formation, même en cas de cumul avec N5", () => {
  for (const teachingLevel of ["MF1", "MF2"]) {
    for (const heldLevel of ["N4-GP", "N5-DP"]) {
      assert.deepEqual(directorOption({ ...member, heldLevel, teachingLevel }), {
        value: "Lou Martin", label: `Lou Martin — ${teachingLevel} (Exploration & Formation)`,
      });
    }
  }
});

test("DP : un N4 initiateur reste inéligible", () => {
  assert.equal(directorOption({ ...member, teachingLevel: "Initiateur" }), null);
});
