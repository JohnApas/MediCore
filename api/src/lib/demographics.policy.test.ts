import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assertAllowedDemographicPatch,
  buildChangeItems,
  mergeSnapshot,
} from "./demographics.js";
import type { DemographicSnapshot } from "./demographics.js";

describe("assertAllowedDemographicPatch", () => {
  it("rejects unknown fields", () => {
    assert.throws(() => assertAllowedDemographicPatch({ nickname: "x" }), /not editable/);
  });

  it("allows allowlisted fields", () => {
    assert.doesNotThrow(() => assertAllowedDemographicPatch({ mobileNumber: "0917" }));
  });
});

describe("buildChangeItems", () => {
  const base: DemographicSnapshot = {
    firstName: "Ana",
    middleName: null,
    lastName: "R",
    suffix: null,
    dateOfBirth: "1990-01-01",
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
});