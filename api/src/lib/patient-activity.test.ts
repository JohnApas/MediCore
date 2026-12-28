import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describePatientActivity, type PatientActivityRow } from "./patient-activity.js";

function row(partial: Partial<PatientActivityRow>): PatientActivityRow {
  return {
    entityType: "patient",
    action: "created",
    oldValues: null,
    newValues: null,
    reason: null,
    doctorName: null,
    ...partial,
  };
}

describe("describePatientActivity", () => {
  it("describes registration with the patient number", () => {
    assert.equal(
      describePatientActivity(row({ newValues: { patientNumber: "P-000123" } })),
      "registered the patient as P-000123",
    );
  });

  it("names the changed demographic fields", () => {
    assert.equal(
      describePatientActivity(
        row({
          entityType: "demographic_request",
          action: "approved",
          newValues: { fields: ["mobileNumber", "addressLine1", "dateOfBirth"] },
        }),
      ),
      "approved the change to contact number, address and birthdate",
    );
  });

  it("falls back to a field count for older entries", () => {
    assert.equal(
      describePatientActivity(
        row({ entityType: "demographic_request", action: "created", newValues: { fieldCount: 1 } }),
      ),
      "drafted a change to 1 field",
    );
  });

  it("includes the denial reason", () => {
    assert.equal(
      describePatientActivity(
        row({
          entityType: "demographic_request",
          action: "denied",
          newValues: { fields: ["email"] },
          reason: "Typo in address",
        }),
      ),
      'denied the change to email address: "Typo in address"',
    );
  });

  it("describes linking and ending a doctor relationship", () => {
    const linked = row({
      entityType: "doctor_patient_relationship",
      newValues: { relationshipType: "consulting" },
      doctorName: "Dr. Ana Reyes",
    });
    assert.equal(describePatientActivity(linked), "linked Dr. Ana Reyes as consulting doctor");
    assert.equal(
      describePatientActivity({ ...linked, action: "updated", newValues: { status: "ended" } }),
      "ended the patient's relationship with Dr. Ana Reyes",
    );
  });
});
