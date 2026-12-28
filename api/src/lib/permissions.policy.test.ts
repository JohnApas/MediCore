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
import {
  canMakePracticeChanges,
  canProposeDemographicChanges,
  hasAnyStaffRole,
  type PracticeAccess,
} from "./permissions.js";
import { normalizeRoles, practiceStaffRolesSchema, rolesOverlap } from "./practice-staff-roles.js";
import { resolveAuditSearchScope } from "../routes/audit.js";

function access(partial: Partial<PracticeAccess> & { practiceId: string }): PracticeAccess {
  return {
    asDoctor: false,
    asStaff: false,
    staffRoles: [],
    practiceActive: true,
    ...partial,
  };
}

describe("canMakePracticeChanges", () => {
  it("blocks staff only when the practice is inactive", () => {
    const staff = { practiceId: "p", asStaff: true, staffRoles: ["secretary"] };
    assert.equal(canMakePracticeChanges(access(staff)), true);
    assert.equal(canMakePracticeChanges(access({ ...staff, practiceActive: false })), false);
  });

  it("lets doctors keep working in an inactive practice", () => {
    assert.equal(
      canMakePracticeChanges(access({ practiceId: "p", asDoctor: true, practiceActive: false })),
      true,
    );
  });
});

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
        canProposeDemographicChanges(access({ practiceId: "p", asStaff: true, staffRoles: [role] })),
        true,
      );
    }
  });

  it("allows pharmacist plus secretary because secretary is allowed", () => {
    assert.equal(
      canProposeDemographicChanges(
        access({ practiceId: "p", asStaff: true, staffRoles: ["pharmacist", "secretary"] }),
      ),
      true,
    );
  });

  it("denies pharmacist alone, an empty role list, and non-members", () => {
    assert.equal(
      canProposeDemographicChanges(access({ practiceId: "p", asStaff: true, staffRoles: ["pharmacist"] })),
      false,
    );
    assert.equal(
      canProposeDemographicChanges(access({ practiceId: "p", asStaff: true, staffRoles: [] })),
      false,
    );
    assert.equal(canProposeDemographicChanges(access({ practiceId: "p" })), false);
  });
});

describe("hasAnyStaffRole", () => {
  it("requires active staff access, not just a matching role", () => {
    assert.equal(
      hasAnyStaffRole(access({ practiceId: "p", asStaff: false, staffRoles: ["nurse"] }), ["nurse"]),
      false,
    );
    assert.equal(
      hasAnyStaffRole(access({ practiceId: "p", asStaff: true, staffRoles: ["nurse"] }), ["nurse"]),
      true,
    );
  });
});

describe("staff role lists", () => {
  it("normalizeRoles removes duplicates and uses the fixed order", () => {
    assert.deepEqual(normalizeRoles(["pharmacist", "secretary", "pharmacist"]), ["secretary", "pharmacist"]);
    assert.deepEqual(normalizeRoles(["encoder", "nurse"]), ["nurse", "encoder"]);
  });

  it("schema rejects empty lists and unknown roles", () => {
    assert.equal(practiceStaffRolesSchema.safeParse([]).success, false);
    assert.equal(practiceStaffRolesSchema.safeParse(["doctor"]).success, false);
    assert.deepEqual(practiceStaffRolesSchema.parse(["encoder", "secretary", "encoder"]), [
      "secretary",
      "encoder",
    ]);
  });

  it("rolesOverlap is true when any role is shared", () => {
    assert.equal(rolesOverlap(["secretary"], ["secretary"]), true);
    assert.equal(rolesOverlap(["secretary", "nurse"], ["nurse", "encoder"]), true);
    assert.equal(rolesOverlap(["secretary"], ["pharmacist"]), false);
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
      resolveAuditSearchScope(access({ practiceId: "p", asStaff: true, staffRoles: ["secretary"] })),
      "staff_own",
    );
    assert.equal(resolveAuditSearchScope(access({ practiceId: "p" })), null);
  });
});
