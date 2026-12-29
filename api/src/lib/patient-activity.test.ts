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
      'denied the change to email address. Remarks: "Typo in address"',
    );
  });

  it("shows old and new values with the remarks on a doctor's direct edit", () => {
    assert.equal(
      describePatientActivity(
        row({
          entityType: "demographic_request",
          action: "applied",
          newValues: {
            fields: ["gender", "lastName"],
            changes: [
              { field: "gender", from: "female", to: "male" },
              { field: "lastName", from: "Santos", to: "Reyes" },
            ],
            remarks: "Typo at registration",
          },
        }),
      ),
      'changed sex from Female to Male and last name from Santos to Reyes. Remarks: "Typo at registration"',
    );
  });

  it("shows blank values and the requester's remarks on a draft", () => {
    assert.equal(
      describePatientActivity(
        row({
          entityType: "demographic_request",
          action: "created",
          newValues: { changes: [{ field: "gender", from: null, to: "female" }], remarks: "Patient asked" },
        }),
      ),
      'drafted a change to sex from blank to Female. Remarks: "Patient asked"',
    );
  });

  it("names the chosen approver on submit", () => {
    assert.equal(
      describePatientActivity(
        row({
          entityType: "demographic_request",
          action: "submitted",
          newValues: { approverName: "Dr. Ana Cruz" },
        }),
      ),
      "sent the change to Dr. Ana Cruz for approval",
    );
    assert.equal(
      describePatientActivity(row({ entityType: "demographic_request", action: "submitted", newValues: {} })),
      "submitted the demographics change for approval",
    );
  });

  it("quotes the approver's reason, not the requester's remarks, on approval", () => {
    assert.equal(
      describePatientActivity(
        row({
          entityType: "demographic_request",
          action: "approved",
          newValues: {
            changes: [{ field: "addressLine1", from: "12 Rizal St", to: "4 Mabini St" }],
            remarks: "Patient moved",
          },
          reason: "Verified ID",
        }),
      ),
      'approved the change to address from 12 Rizal St to 4 Mabini St. Remarks: "Verified ID"',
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
