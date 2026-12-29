import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assertAllowedDemographicPatch,
  buildChangeItems,
  changeAuditValues,
  mergeSnapshot,
  normalizeDemographicPatch,
} from "./demographics.js";
import type { DemographicSnapshot } from "./demographics.js";

describe("assertAllowedDemographicPatch", () => {
  it("rejects unknown fields", () => {
    assert.throws(() => assertAllowedDemographicPatch({ nickname: "x" }), /not editable/);
  });

  it("allows allowlisted fields", () => {
    assert.doesNotThrow(() => assertAllowedDemographicPatch({ mobileNumber: "0917" }));
  });

  it("accepts male and female and rejects other sex values", () => {
    assert.doesNotThrow(() => assertAllowedDemographicPatch({ gender: "female" }, { gender: "male" }));
    assert.throws(() => assertAllowedDemographicPatch({ gender: "other" }, { gender: null }), /male or female/);
  });

  it("lets sex stay blank only while nothing is recorded", () => {
    assert.doesNotThrow(() => assertAllowedDemographicPatch({ gender: null }, { gender: null }));
    assert.doesNotThrow(() => assertAllowedDemographicPatch({ gender: "" }, { gender: null }));
    assert.throws(() => assertAllowedDemographicPatch({ gender: null }, { gender: "male" }), /cannot be cleared/);
  });
});

describe("buildChangeItems", () => {
  const base: DemographicSnapshot = {
    firstName: "Ana",
    middleName: null,
    lastName: "R",
    suffix: null,
    dateOfBirth: "1990-01-01",
    gender: null,
    mobileNumber: "09171111111",
    email: null,
    addressLine1: null,
    cityMunicipality: null,
    province: null,
    countryCode: "PH",
  };

  it("detects a single field change", () => {
    const after = mergeSnapshot(base, { mobileNumber: "09172222222" });
    const items = buildChangeItems(base, after);
    assert.equal(items.length, 1);
    assert.equal(items[0].fieldName, "mobileNumber");
  });

  it("reports no items when snapshots match", () => {
    assert.equal(buildChangeItems(base, { ...base }).length, 0);
  });

  it("treats a blank sex as unchanged when none is recorded", () => {
    const after = mergeSnapshot(base, normalizeDemographicPatch({ gender: "" }));
    assert.equal(buildChangeItems(base, after).length, 0);
  });

  it("records old and new values for the audit log", () => {
    const after = mergeSnapshot(base, { gender: "female", lastName: "Reyes" });
    const values = changeAuditValues(buildChangeItems(base, after), "Typo at registration");
    assert.deepEqual(values.changes, [
      { field: "lastName", from: "R", to: "Reyes" },
      { field: "gender", from: null, to: "female" },
    ]);
    assert.equal(values.remarks, "Typo at registration");
  });
});
