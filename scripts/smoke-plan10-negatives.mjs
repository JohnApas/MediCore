/**
 * Plan §10 essential negative API tests.
 * Usage: node scripts/smoke-plan10-negatives.mjs [baseUrl]
 */
const BASE = process.argv[2] ?? "http://localhost:3000";
const ts = Date.now();
const doctorEmail = `neg.doc.${ts}@example.test`;
const staffEmail = `neg.staff.${ts}@example.test`;
const password = "SmokeTest1234!";
const cookies = new Map();

function getCookieHeader() {
  return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function absorbSetCookie(res) {
  for (const line of res.headers.getSetCookie?.() ?? []) {
    const part = line.split(";")[0];
    const eq = part.indexOf("=");
    if (eq > 0) cookies.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
  }
}

async function api(method, path, { json, expectStatus } = {}) {
  const headers = { Accept: "application/json" };
  if (json !== undefined) headers["Content-Type"] = "application/json";
  const ch = getCookieHeader();
  if (ch) headers.Cookie = ch;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  absorbSetCookie(res);
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  if (expectStatus !== undefined && res.status !== expectStatus) {
    throw new Error(`${method} ${path} expected ${expectStatus}, got ${res.status}: ${text}`);
  }
  return { body };
}

const data = (res) => res.body?.data ?? res.body;
const ok = (name) => console.log(`✓ ${name}`);

async function main() {
  cookies.clear();
  await api("POST", "/api/v1/auth/register", {
    json: {
      email: doctorEmail,
      password,
      firstName: "Neg",
      lastName: "Doctor",
      dateOfBirth: "1985-04-12",
      gender: "female",
      accountType: "doctor",
      licenseNumber: `NEG-${ts}`,
    },
    expectStatus: 201,
  });

  const practice = await api("POST", "/api/v1/practices", {
    json: { name: `Neg Clinic ${ts}` },
    expectStatus: 201,
  });
  const practiceId = data(practice).practice.id;

  const invite = await api("POST", `/api/v1/practices/${practiceId}/invitations`, {
    json: { email: staffEmail, intendedRoles: ["secretary"] },
    expectStatus: 201,
  });
  await api("POST", `/api/v1/practices/${practiceId}/invitations`, {
    json: { email: staffEmail, intendedRoles: ["secretary", "nurse"] },
    expectStatus: 409,
  });
  ok("duplicate open invitation with a shared role rejected");

  const patient = await api("POST", `/api/v1/practices/${practiceId}/patients`, {
    json: {
      firstName: "Pat",
      middleName: "Santos",
      lastName: "Neg",
      gender: "female",
      addressLine1: "7 Demo Rd, Pasig City",
      dateOfBirth: "1992-03-03",
      email: "pat.neg@example.test",
      mobileNumber: "09173334444",
    },
    expectStatus: 201,
  });
  const patientId = data(patient).patient.id;
  const doctorProfileId = data(await api("GET", "/api/v1/auth/me")).user.doctorProfile.id;

  await api("POST", `/api/v1/patients/${patientId}/demographic-requests`, {
    json: { practiceId, changes: { province: "Metro Manila" }, changeSummary: "   ", approverDoctorId: doctorProfileId },
    expectStatus: 400,
  });
  ok("blank remarks rejected");

  await api("POST", `/api/v1/patients/${patientId}/demographic-requests`, {
    json: {
      practiceId,
      changes: { province: "Metro Manila" },
      changeSummary: "Province update",
      approverDoctorId: "00000000-0000-4000-8000-000000000002",
    },
    expectStatus: 400,
  });
  ok("approver who is not a linked doctor in this practice rejected");

  await api("POST", `/api/v1/patients/${patientId}/demographic-requests`, {
    json: { practiceId, changes: { gender: "other" }, changeSummary: "Bad sex value", approverDoctorId: doctorProfileId },
    expectStatus: 400,
  });
  await api("POST", `/api/v1/patients/${patientId}/demographic-requests`, {
    json: { practiceId, changes: { gender: null }, changeSummary: "Clear sex", approverDoctorId: doctorProfileId },
    expectStatus: 400,
  });
  ok("invalid or cleared sex rejected");

  const demoReq = await api("POST", `/api/v1/patients/${patientId}/demographic-requests`, {
    json: {
      practiceId,
      changes: { province: "Metro Manila" },
      changeSummary: "Province update",
      approverDoctorId: doctorProfileId,
    },
    expectStatus: 201,
  });
  const requestId = data(demoReq).request.id;
  await api("POST", `/api/v1/demographic-requests/${requestId}/submit?practiceId=${practiceId}`, {
    json: {},
    expectStatus: 200,
  });

  cookies.clear();
  await api("POST", "/api/v1/auth/register", {
    json: {
      email: staffEmail,
      password,
      firstName: "Neg",
      lastName: "Staff",
      dateOfBirth: "1992-09-03",
      gender: "male",
      accountType: "staff",
    },
    expectStatus: 201,
  });
  const mine = await api("GET", "/api/v1/invitations/mine");
  const pending = data(mine).invitations.find((row) => row.practiceId === practiceId);
  if (!pending?.id) throw new Error("Staff should see pending invitation");
  await api("POST", `/api/v1/invitations/${pending.id}/accept`, { expectStatus: 200 });
  await api("POST", "/api/v1/auth/login", { json: { email: staffEmail, password }, expectStatus: 200 });
  ok("staff session established");

  const staffView = data(await api("GET", `/api/v1/patients/${patientId}?practiceId=${practiceId}`));
  await api("POST", `/api/v1/patients/${patientId}/demographic-changes`, {
    json: {
      practiceId,
      baseDemographicsVersionId: staffView.demographics.id,
      proposedValues: { province: "Rizal" },
      changeSummary: "Staff trying to skip approval",
    },
    expectStatus: 403,
  });
  ok("staff cannot change demographics without approval");

  await api("POST", `/api/v1/patients/${patientId}/demographic-requests`, {
    json: { practiceId, changes: { province: "Rizal" }, changeSummary: "No approver chosen" },
    expectStatus: 400,
  });
  ok("staff draft without an approver rejected");

  cookies.clear();
  await api("POST", "/api/v1/auth/login", { json: { email: doctorEmail, password }, expectStatus: 200 });
  const staffList = await api("GET", `/api/v1/practices/${practiceId}/staff`);
  const membershipId = data(staffList).staff?.find((s) => s.email === staffEmail)?.id;
  if (!membershipId) throw new Error("Staff membership not found");

  await api("POST", `/api/v1/practices/${practiceId}/invitations`, {
    json: { email: staffEmail, intendedRoles: ["nurse"] },
    expectStatus: 409,
  });
  ok("invite for existing team member rejected");

  await api("PATCH", `/api/v1/staff-memberships/${membershipId}`, {
    json: { status: "suspended" },
    expectStatus: 200,
  });
  cookies.clear();
  await api("POST", "/api/v1/auth/login", { json: { email: staffEmail, password }, expectStatus: 200 });
  const suspendedPractices = await api("GET", "/api/v1/practices", { expectStatus: 200 });
  const listed = data(suspendedPractices).practices.find((p) => p.id === practiceId);
  if (listed?.accessStatus !== "suspended") throw new Error("Suspended staff should still see the practice as suspended");
  await api("GET", `/api/v1/practices/${practiceId}/patients`, { expectStatus: 403 });
  await api("GET", `/api/v1/patients/${patientId}?practiceId=${practiceId}`, { expectStatus: 403 });
  await api("POST", `/api/v1/practices/${practiceId}/patients`, {
    json: {
      firstName: "Sus",
      middleName: "Dela",
      lastName: "Pended",
      gender: "male",
      addressLine1: "9 Demo Rd, Pasig City",
      dateOfBirth: "1990-01-01",
      email: "sus.pended@example.test",
      mobileNumber: "09175556666",
    },
    expectStatus: 403,
  });
  ok("suspended staff sees the practice but no patients");

  cookies.clear();
  await api("POST", "/api/v1/auth/login", { json: { email: doctorEmail, password }, expectStatus: 200 });
  await api("PATCH", `/api/v1/staff-memberships/${membershipId}`, {
    json: { status: "revoked" },
    expectStatus: 200,
  });
  ok("revoked staff membership");

  cookies.clear();
  await api("POST", "/api/v1/auth/login", { json: { email: staffEmail, password }, expectStatus: 200 });
  await api("GET", `/api/v1/practices/${practiceId}/patients`, { expectStatus: 403 });
  ok("revoked staff re-login still denied practice data");

  await api("POST", "/api/v1/auth/login", { json: { email: doctorEmail, password }, expectStatus: 200 });

  const fakePractice = "00000000-0000-4000-8000-000000000001";
  await api("GET", `/api/v1/patients/${patientId}?practiceId=${fakePractice}`, { expectStatus: 403 });
  ok("tampered practice_id denied");

  await api("POST", `/api/v1/demographic-requests/${requestId}/approve?practiceId=${practiceId}`, {
    json: { reason: "First approve" },
    expectStatus: 200,
  });

  await api("POST", `/api/v1/demographic-requests/${requestId}/approve?practiceId=${practiceId}`, {
    json: { reason: "Double approve" },
    expectStatus: 400,
  });
  ok("second approval on decided request rejected");

  const beforeDirect = data(await api("GET", `/api/v1/patients/${patientId}?practiceId=${practiceId}`));
  await api("POST", `/api/v1/patients/${patientId}/demographic-changes`, {
    json: {
      practiceId,
      baseDemographicsVersionId: beforeDirect.demographics.id,
      proposedValues: { province: "Laguna" },
      changeSummary: "Patient moved",
    },
    expectStatus: 201,
  });
  await api("POST", `/api/v1/patients/${patientId}/demographic-changes`, {
    json: {
      practiceId,
      baseDemographicsVersionId: beforeDirect.demographics.id,
      proposedValues: { province: "Cavite" },
      changeSummary: "Edit from an outdated form",
    },
    expectStatus: 409,
  });
  ok("direct edit from an outdated form rejected");

  const search = await api("GET", `/api/v1/icd10?q=I10&limit=1`);
  const official = data(search).codes?.[0];
  if (official?.id) {
    await api("PATCH", `/api/v1/icd10/${official.id}`, {
      json: { description: "Tampered official" },
      expectStatus: 403,
    });
    ok("official ICD-10 description patch denied");
  }

  const custom = await api("POST", "/api/v1/icd10", {
    json: {
      code: `ZNEG${String(ts).slice(-4)}`,
      description: "Retire test code",
      reason: "neg smoke",
    },
    expectStatus: 201,
  });
  const customId = data(custom).code?.id;

  const clinical = await api("POST", `/api/v1/patients/${patientId}/clinical-records`, {
    json: {
      practiceId,
      encounterDate: new Date().toISOString(),
      recordType: "consultation",
      diagnoses: [
        {
          icd10CodeId: customId,
          code: data(custom).code.code,
          description: data(custom).code.description,
          diagnosisType: "primary",
        },
      ],
    },
    expectStatus: 201,
  });
  const recordId = data(clinical).record?.id;

  await api("PATCH", `/api/v1/icd10/${customId}`, {
    json: { status: "retired", reason: "Referenced in record — retire not delete" },
    expectStatus: 200,
  });
  ok("ICD-10 retire succeeds while referenced");

  await api("POST", `/api/v1/clinical-records/${recordId}/sign`, {
    json: { practiceId },
    expectStatus: 200,
  });
  await api("PATCH", `/api/v1/clinical-records/${recordId}`, {
    json: { practiceId, assessment: "Silent edit" },
    expectStatus: 400,
  });
  ok("signed record edit without amendment rejected");

  console.log("\nPlan §10 negative smoke passed.");
}

main().catch((err) => {
  console.error("\nNegative smoke FAILED:", err.message);
  process.exit(1);
});