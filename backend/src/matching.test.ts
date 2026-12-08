import assert from "node:assert/strict";
import test from "node:test";
import { areCompanionsCompatible, Gender, GenderPreference } from "./matching.js";

test("allows a mutually compatible male-host and female-companion match", () => {
  assert.equal(areCompanionsCompatible(Gender.MALE, GenderPreference.FEMALE, Gender.FEMALE, GenderPreference.MALE), true);
});

test("allows same-gender matching when both users request it", () => {
  assert.equal(areCompanionsCompatible(Gender.FEMALE, GenderPreference.FEMALE, Gender.FEMALE, GenderPreference.FEMALE), true);
});

test("allows an any-gender preference only when the other participant also accepts the match", () => {
  assert.equal(areCompanionsCompatible(Gender.MALE, GenderPreference.ANY, Gender.FEMALE, GenderPreference.ANY), true);
  assert.equal(areCompanionsCompatible(Gender.MALE, GenderPreference.FEMALE, Gender.FEMALE, GenderPreference.MALE), true);
});

test("rejects a match if either participant's preference is incompatible", () => {
  assert.equal(areCompanionsCompatible(Gender.MALE, GenderPreference.MALE, Gender.FEMALE, GenderPreference.MALE), false);
  assert.equal(areCompanionsCompatible(Gender.FEMALE, GenderPreference.ANY, Gender.MALE, GenderPreference.MALE), false);
});
