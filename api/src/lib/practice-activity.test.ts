import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describePracticeActivity, formatActorName, type PracticeActivityRow } from "./practice-activity.js";

function row(partial: Partial<PracticeActivityRow>): PracticeActivityRow {
  return {
    entityType: "practice",
    action: "created",
    oldValues: null,
    newValues: null,
    practiceName: "Sampaguita Clinic",
    subjectName: null,
    ...partial,
  };
}

describe("describePracticeActivity", () => {
  it("describes practice creation", () => {
    assert.equal(
      describePracticeActivity(row({ newValues: { name: "Sampaguita Clinic" } })),
      "created the practice Sampaguita Clinic",
    );
  });

  it("lists every changed practice setting", () => {
    assert.equal(
      describePracticeActivity(
        row({
          action: "updated",
          oldValues: { name: "Old Clinic", timezone: "Asia/Manila", status: "active" },
          newValues: { name: "New Clinic", timezone: "Asia/Singapore", status: "inactive" },
        }),
      ),
      'renamed the practice from "Old Clinic" to "New Clinic", changed the timezone from Asia/Manila to Asia/Singapore and set the practice to inactive',
    );
  });

  it("notes settings saved without changes", () => {
    assert.equal(
      describePracticeActivity(
        row({
          action: "updated",
          oldValues: { name: "Clinic", timezone: "Asia/Manila", status: "active" },
          newValues: { name: "Clinic", timezone: "Asia/Manila", status: "active" },
        }),
      ),
      "saved the practice settings with no changes",
    );
  });

  it("describes invitations with email and role labels", () => {
    const invite = { email: "maria@example.test", roles: ["secretary", "nurse"] };
    assert.equal(
      describePracticeActivity(row({ entityType: "practice_invitation", newValues: invite })),
      "invited maria@example.test as Secretary, Nurse",
    );
    assert.equal(
      describePracticeActivity(row({ entityType: "practice_invitation", action: "cancelled", oldValues: invite })),
      "cancelled the invitation to maria@example.test (Secretary, Nurse)",
    );
    assert.equal(
      describePracticeActivity(row({ entityType: "practice_invitation", action: "declined", newValues: invite })),
      "declined the invitation to join Sampaguita Clinic as Secretary, Nurse",
    );
  });

  it("describes joining and membership changes", () => {
    assert.equal(
      describePracticeActivity(
        row({ entityType: "practice_staff_membership", newValues: { roles: ["secretary"], status: "active" } }),
      ),
      "accepted the invitation and joined Sampaguita Clinic as Secretary",
    );
    assert.equal(
      describePracticeActivity(
        row({
          entityType: "practice_staff_membership",
          action: "updated",
          subjectName: "Maria Santos",
          oldValues: { roles: ["secretary"], status: "active" },
          newValues: { roles: ["secretary", "nurse"] },
        }),
      ),
      "changed Maria Santos's roles from Secretary to Secretary, Nurse",
    );
    assert.equal(
      describePracticeActivity(
        row({
          entityType: "practice_staff_membership",
          action: "updated",
          subjectName: "Maria Santos",
          oldValues: { roles: ["secretary"], status: "active" },
          newValues: { status: "revoked" },
        }),
      ),
      "revoked Maria Santos's access",
    );
  });
});

describe("formatActorName", () => {
  it("prefixes doctors and falls back to System", () => {
    assert.equal(formatActorName("Ana", "Reyes", true), "Dr. Ana Reyes");
    assert.equal(formatActorName("Maria", "Santos", false), "Maria Santos");
    assert.equal(formatActorName(null, null, false), "System");
  });
});
