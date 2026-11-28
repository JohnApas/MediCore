import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canPatchIcd10Description, icd10StatusChangeAction } from "./icd10-policy.js";

describe("canPatchIcd10Description", () => {
  it("blocks description edits on official rows", () => {
    assert.equal(canPatchIcd10Description(false, true), false);
  });

  it("allows custom row description edits", () => {
    assert.equal(canPatchIcd10Description(true, true), true);
  });

  it("allows status-only patches on official rows", () => {
    assert.equal(canPatchIcd10Description(false, false), true);
  });
});

describe("icd10StatusChangeAction", () => {
  it("labels lifecycle transitions", () => {
    assert.equal(icd10StatusChangeAction("inactive", "active"), "reactivated");
    assert.equal(icd10StatusChangeAction("active", "retired"), "retired");
    assert.equal(icd10StatusChangeAction("active", "active"), "updated");
  });
});