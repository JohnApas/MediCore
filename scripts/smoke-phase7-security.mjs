/**
 * Phase 7 negative / isolation API smoke (plan §6 Phase 7, §9).
 * Usage: node scripts/smoke-phase7-security.mjs [baseUrl]
 * Prerequisite: API on :3000, DB pushed.
 */
const BASE = process.argv[2] ?? "http://localhost:3000";

const ts = Date.now();
const doctorAEmail = `sec.doc.a.${ts}@example.test`;
const doctorBEmail = `sec.doc.b.${ts}@example.test`;
const staffEmail = `sec.staff.${ts}@example.test`;
const password = "SmokeTest1234!";

/** @type {Map<string, string>} */
const cookies = new Map();

function getCookieHeader() {
  if (cookies.size === 0) return "";
  return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function absorbSetCookie(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  for (const line of raw) {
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
  return { status: res.status, body };
}

function data(res) {
  return res.body?.data ?? res.body;
}

async function main() {
  const ok = (name) => console.log(`✓ ${name}`);

  cookies.clear();
  await api("POST", "/api/v1/auth/register", {
    json: {
      email: doctorAEmail,
      password,
      firstName: "Sec",
      lastName: "DoctorA",
      dateOfBirth: "1985-04-12",
      gender: "female",
      accountType: "doctor",
      licenseNumber: `LICA-${ts}`,
    },
    expectStatus: 201,
  });
  ok("register doctor A");

  const practiceA = await api("POST", "/api/v1/practices", {
    json: { name: `Security Clinic A ${ts}` },
    expectStatus: 201,
  });
  const practiceAId = data(practiceA).practice.id;

  const invite = await api("POST", `/api/v1/practices/${practiceAId}/invitations`, {
    json: { email: staffEmail, intendedRoles: ["secretary"] },
    expectStatus: 201,
  });
  const patient = await api("POST", `/api/v1/practices/${practiceAId}/patients`, {
    json: {
      firstName: "Sec",
      middleName: "Cruz",
      lastName: "Patient",
      gender: "male",
      addressLine1: "45 Test Ave, Makati City",
      dateOfBirth: "1985-06-01",
      email: "sec.patient@example.test",
      mobileNumber: "09171112222",
    },
    expectStatus: 201,
  });
  const patientId = data(patient).patient.id;

  const clinical = await api("POST", `/api/v1/patients/${patientId}/clinical-records`, {
    json: {
      practiceId: practiceAId,
      encounterDate: new Date().toISOString(),
      recordType: "consultation",
      chiefComplaint: "Security smoke",
      diagnoses: [{ code: "R51", description: "Headache", diagnosisType: "primary" }],
    },
    expectStatus: 201,
  });
  const recordId = data(clinical).record?.id;

  await api("POST", `/api/v1/clinical-records/${recordId}/sign`, {
    json: { practiceId: practiceAId },
    expectStatus: 200,
  });
  ok("signed record for patch-negative test");

  const demoReq = await api("POST", `/api/v1/patients/${patientId}/demographic-requests`, {
    json: {
      practiceId: practiceAId,
      changes: { cityMunicipality: "Quezon City" },
      changeSummary: "Security smoke city",
      approverDoctorId: data(await api("GET", "/api/v1/auth/me")).user.doctorProfile.id,
    },
    expectStatus: 201,
  });
  const requestId = data(demoReq).request.id;
  await api("POST", `/api/v1/demographic-requests/${requestId}/submit?practiceId=${practiceAId}`, {
    json: {},
    expectStatus: 200,
  });
  ok("submitted demographic for staff-approve test");

  await api("PATCH", `/api/v1/clinical-records/${recordId}`, {
    json: { practiceId: practiceAId, chiefComplaint: "Tamper attempt" },
    expectStatus: 400,
  });
  ok("signed record not patchable as draft");

  cookies.clear();
  await api("POST", "/api/v1/auth/register", {
    json: {
      email: doctorBEmail,
      password,
      firstName: "Sec",
      lastName: "DoctorB",
      dateOfBirth: "1979-11-30",
      gender: "male",
      accountType: "doctor",
      licenseNumber: `LICB-${ts}`,
    },
    expectStatus: 201,
  });
  const practiceB = await api("POST", "/api/v1/practices", {
    json: { name: `Security Clinic B ${ts}` },
    expectStatus: 201,
  });
  const practiceBId = data(practiceB).practice.id;
  ok("doctor B and unrelated practice B");

  await api("GET", `/api/v1/patients/${patientId}?practiceId=${practiceBId}`, {
    expectStatus: 403,
  });
  ok("cross-practice patient overview denied");

  await api("GET", `/api/v1/patients/${patientId}/clinical-records?practiceId=${practiceBId}`, {
    expectStatus: 403,
  });
  ok("unrelated doctor denied clinical list");

  const fakePatientId = "00000000-0000-4000-8000-000000000099";
  await api("GET", `/api/v1/patients/${fakePatientId}/medical-history?practiceId=${practiceAId}`, {
    expectStatus: 403,
  });
  ok("guessed patient UUID denied for medical history");

  cookies.clear();
  await api("POST", "/api/v1/auth/register", {
    json: {
      email: staffEmail,
      password,
      firstName: "Sec",
      lastName: "Staff",
      dateOfBirth: "1992-09-03",
      gender: "female",
      accountType: "staff",
    },
    expectStatus: 201,
  });
  const mine = await api("GET", "/api/v1/invitations/mine");
  const pending = data(mine).invitations.find((row) => row.practiceId === practiceAId);
  if (!pending?.id) throw new Error("Staff should see pending invitation");
  await api("POST", `/api/v1/invitations/${pending.id}/accept`, { expectStatus: 200 });

  await api("POST", `/api/v1/demographic-requests/${requestId}/approve?practiceId=${practiceAId}`, {
    json: { reason: "Staff should not approve" },
    expectStatus: 403,
  });
  ok("staff cannot approve demographics");

  cookies.clear();
  await api("POST", "/api/v1/auth/login", {
    json: { email: doctorAEmail, password },
    expectStatus: 200,
  });

  const audit = await api("GET", `/api/v1/audit-logs?practiceId=${practiceAId}&limit=5`);
  const entries = data(audit).entries ?? [];
  if (!Array.isArray(entries)) throw new Error("audit-logs missing entries array");
  ok("doctor can query practice audit logs");

  console.log("\nPhase 7 security smoke passed.");
}

main().catch((err) => {
  console.error("\nSecurity smoke FAILED:", err.message);
  process.exit(1);
});