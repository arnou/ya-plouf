import assert from "node:assert/strict";
import test from "node:test";
import { validateOutingInput } from "../packages/domain/outing.ts";

const valid = {
  location: "La carrière",
  startsOn: "2030-06-01",
  meetingTime: "08:00",
  diveTime: "09:00",
  capacity: 20,
  registrationDeadline: "2030-05-30",
  status: "draft" as const,
};

test("valide une sortie et ses champs principaux", () => {
  assert.deepEqual(validateOutingInput(valid), []);
});

test("refuse une sortie sans lieu, date ou capacité valide", () => {
  assert.deepEqual(validateOutingInput({ ...valid, location: "", startsOn: "2030-02-31", capacity: 0 }), [
    "location_required", "invalid_starts_on", "invalid_capacity",
  ]);
});
