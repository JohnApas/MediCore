import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canDoctorDecideDemographic,
  canEditDemographicDraft,
  canSubmitDemographicDraft,
} from "./demographic-policy.js";
import {
  canAmendClinicalRecord,
  canMutateClinicalDraft,
} from "./clinical-record-policy.js";
import { canProposeDemographicChanges, type PracticeAccess } from "./permissions.js";
import { resolveAuditSearchScope } from "../routes/audit.js";

function access(partial: Partial<PracticeAccess> & { practiceId: string }): PracticeAccess {
  return {
    asDoctor: false,
    asStaff: false,
    ...partial,
  };
}

describe("canProposeDemographicChanges", () => {
  it("allows doctors", () => {
    assert.equal(
      canProposeDemographicChanges(access({ practiceId: "p", asDoctor: true })),
      true,
    );
  });

  it("allows secretary, nurse, encoder", () => {
    for (const role of ["secretary", "nurse", "encoder"] as const) {
      assert.equal(
        canProposeDemographicChanges(access({ practiceId: "p", asStaff: true, staffRole: role })),
        true,
      );
    }
  });

  it("denies pharmacist and unknown staff roles", () => {
    assert.equal(
      canProposeDemographicChanges(access({ practiceId: "p", asStaff: true, staffRole: "pharmacist" })),
      false,
    );
    assert.equal(canProposeDemographicChanges(access({ practiceId: "p" })), false);
  });
});

describe("demographic policy", () => {
  it("draft-only edit and submit", () => {
    assert.equal(canEditDemographicDraft("draft"), true);
    assert.equal(canEditDemographicDraft("for_approval"), false);
    assert.equal(canSubmitDemographicDraft("draft"), true);
    assert.equal(canSubmitDemographicDraft("approved"), false);
  });

  it("doctor decides only for_approval", () => {
    assert.equal(canDoctorDecideDemographic("for_approval"), true);
    assert.equal(canDoctorDecideDemographic("draft"), false);
    assert.equal(canDoctorDecideDemographic("denied"), false);
  });
});

describe("clinical record policy", () => {
  const doctorA = "11111111-1111-4111-8111-111111111111";
  const doctorB = "22222222-2222-4222-8222-222222222222";

  it("draft mutations require draft status and authoring doctor", () => {
    assert.equal(canMutateClinicalDraft("draft", doctorA, doctorA), "allowed");
    assert.equal(canMutateClinicalDraft("signed", doctorA, doctorA), "invalid_state");
    assert.equal(canMutateClinicalDraft("draft", doctorA, doctorB), "forbidden_author");
  });

  it("amend signed or amended records", () => {
    assert.equal(canAmendClinicalRecord("signed"), true);
    assert.equal(canAmendClinicalRecord("amended"), true);
    assert.equal(canAmendClinicalRecord("draft"), false);
  });
});

describe("audit search scope", () => {
  it("maps role to scope", () => {
    assert.equal(
      resolveAuditSearchScope(access({ practiceId: "p", asDoctor: true })),
      "doctor_practice",
    );
    assert.equal(
      resolveAuditSearchScope(access({ practiceId: "p", asStaff: true, staffRole: "secretary" })),
      "staff_own",
    );
    assert.equal(resolveAuditSearchScope(access({ practiceId: "p" })), null);
  });
});
