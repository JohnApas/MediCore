/**
 * API smoke test for Phases 1–6 (matches docs/usage/00-access.md).
 * Usage: node scripts/smoke-phases-1-4.mjs [baseUrl]
 */
const BASE = process.argv[2] ?? "http://localhost:3000";

const ts = Date.now();
const doctorEmail = `smoke.doctor.${ts}@example.test`;
const staffEmail = `smoke.staff.${ts}@example.test`;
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
    if (eq > 0) {
      cookies.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
    }
  }
  const single = res.headers.get("set-cookie");
  if (single && raw.length === 0) {
    const part = single.split(";")[0];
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
  if (!res.ok && expectStatus === undefined) {
    throw new Error(`${method} ${path} failed ${res.status}: ${text}`);
  }
  return { status: res.status, body };
}

function data(res) {
  return res.body?.data ?? res.body;
}

async function main() {
  const steps = [];
  const ok = (name) => {
    steps.push({ name, ok: true });
    console.log(`✓ ${name}`);
  };

  await api("GET", "/health");
  ok("health");

  await api("POST", "/api/v1/auth/register", {
    json: {
      email: doctorEmail,
      password,
      firstName: "Smoke",
      lastName: "Doctor",
      dateOfBirth: "1985-04-12",
      gender: "female",
      accountType: "doctor",
      licenseNumber: `LIC-${ts}`,
    },
    expectStatus: 201,
  });
  ok("register doctor");

  const meDoc = await api("GET", "/api/v1/auth/me");
  ok("doctor session /me");

  const practice = await api("POST", "/api/v1/practices", {
    json: { name: `Smoke Clinic ${ts}` },
    expectStatus: 201,
  });
  const practiceId = data(practice).practice.id;
  ok("create practice");

  const invite = await api("POST", `/api/v1/practices/${practiceId}/invitations`, {
    json: { email: staffEmail, intendedRoles: ["secretary"] },
    expectStatus: 201,
  });
  ok("invite staff");

  cookies.clear();
  await api("POST", "/api/v1/auth/register", {
    json: {
      email: staffEmail,
      password,
      firstName: "Smoke",
      lastName: "Staff",
      dateOfBirth: "1992-09-03",
      gender: "male",
      accountType: "staff",
    },
    expectStatus: 201,
  });
  ok("register staff");

  const mine = await api("GET", "/api/v1/invitations/mine");
  const pending = data(mine).invitations.find((row) => row.practiceId === practiceId);
  if (!pending?.id) throw new Error("Staff should see pending invitation in app");
  await api("POST", `/api/v1/invitations/${pending.id}/accept`, { expectStatus: 200 });
  ok("accept invitation");

  const patient = await api("POST", `/api/v1/practices/${practiceId}/patients`, {
    json: {
      firstName: "Ana",
      middleName: "Reyes",
      lastName: "Patient",
      gender: "female",
      addressLine1: "123 Sample St, Quezon City",
      dateOfBirth: "1990-01-15",
      email: "ana.patient@example.test",
      mobileNumber: "09171234567",
    },
    expectStatus: 201,
  });
  const patientId = data(patient).patient.id;
  ok("register patient");

  const staffView = data(await api("GET", `/api/v1/patients/${patientId}?practiceId=${practiceId}`));
  if (staffView.demographicsEditMode !== "draft") throw new Error("Staff should get the approval path");
  const approver = staffView.demographicsApprovers?.[0];
  if (staffView.demographicsApprovers?.length !== 1 || !approver?.isPrimary) {
    throw new Error(`Expected the practice doctor as the only approver: ${JSON.stringify(staffView.demographicsApprovers)}`);
  }
  ok("staff sees the practice doctor as approver");

  const demoReq = await api("POST", `/api/v1/patients/${patientId}/demographic-requests`, {
    json: {
      practiceId,
      changes: { mobileNumber: "09179999999" },
      changeSummary: "Smoke test mobile update",
      approverDoctorId: approver.doctorId,
    },
    expectStatus: 201,
  });
  const requestId = data(demoReq).request.id;
  ok("create demographic draft");

  await api("POST", `/api/v1/demographic-requests/${requestId}/submit?practiceId=${practiceId}`, {
    json: {},
    expectStatus: 200,
  });
  ok("submit demographic request");

  cookies.clear();
  await api("POST", "/api/v1/auth/login", {
    json: { email: doctorEmail, password },
    expectStatus: 200,
  });
  ok("doctor login for approval");

  const inbox = await api("GET", `/api/v1/approvals/demographics?practiceId=${practiceId}`);
  const inboxRequests = data(inbox).requests ?? [];
  if (!inboxRequests.some((r) => r.id === requestId)) {
    throw new Error("Request not in doctor approval inbox");
  }
  ok("approval inbox");

  await api("POST", `/api/v1/demographic-requests/${requestId}/approve?practiceId=${practiceId}`, {
    json: { reason: "Smoke approve" },
    expectStatus: 200,
  });
  ok("approve demographic request");

  const patientAfter = await api("GET", `/api/v1/patients/${patientId}?practiceId=${practiceId}`);
  if (data(patientAfter).demographics?.mobileNumber !== "09179999999") {
    throw new Error("Approved mobile not applied");
  }
  ok("approved demographics on patient");

  const doctorView = data(patientAfter);
  if (doctorView.demographicsEditMode !== "direct") throw new Error("Linked doctor should edit directly");
  await api("POST", `/api/v1/patients/${patientId}/demographic-changes`, {
    json: {
      practiceId,
      baseDemographicsVersionId: doctorView.demographics.id,
      proposedValues: { gender: "male", lastName: "Reyes" },
      changeSummary: "Typo at registration",
    },
    expectStatus: 201,
  });
  const afterDirect = data(await api("GET", `/api/v1/patients/${patientId}?practiceId=${practiceId}`));
  if (afterDirect.patient.gender !== "male" || afterDirect.demographics.lastName !== "Reyes") {
    throw new Error("Doctor's direct edit not applied");
  }
  ok("doctor direct edit of sex and last name");

  const trail = await api("GET", `/api/v1/patients/${patientId}/activity?practiceId=${practiceId}`);
  const summaries = data(trail).entries.map((entry) => `${entry.actorName} ${entry.summary}`);
  for (const expected of [
    "Smoke Staff registered the patient as",
    'Smoke Staff drafted a change to contact number from 09171234567 to 09179999999: "Smoke test mobile update"',
    "Smoke Staff sent the change to Dr. Smoke Doctor for approval",
    'Dr. Smoke Doctor approved the change to contact number from 09171234567 to 09179999999: "Smoke approve"',
    'Dr. Smoke Doctor changed last name from Patient to Reyes and sex from Female to Male: "Typo at registration"',
  ]) {
    if (!summaries.some((line) => line.startsWith(expected))) {
      throw new Error(`Patient log trail missing "${expected}": ${JSON.stringify(summaries)}`);
    }
  }
  ok("patient log trail");

  await api("GET", `/api/v1/icd10?q=I10&limit=5`);
  ok("icd10 search");

  const custom = await api("POST", "/api/v1/icd10", {
    json: {
      code: `ZSMOKE${String(ts).slice(-4)}`,
      description: "Smoke custom code",
      reason: "smoke",
    },
    expectStatus: 201,
  });
  if (!data(custom).code?.id) throw new Error("ICD-10 create failed");
  ok("create custom icd10");

  const medHist = await api("POST", `/api/v1/patients/${patientId}/medical-history`, {
    json: {
      practiceId,
      historyType: "allergy",
      content: { substance: "Penicillin", reaction: "Rash", source: "clinician" },
    },
    expectStatus: 201,
  });
  const historyId = data(medHist).item?.id;
  if (!historyId) throw new Error("Medical history create failed");
  ok("create medical history");

  await api("GET", `/api/v1/patients/${patientId}/medical-history?practiceId=${practiceId}`);
  ok("list medical history (doctor)");

  const encounterAt = new Date().toISOString();
  const clinical = await api("POST", `/api/v1/patients/${patientId}/clinical-records`, {
    json: {
      practiceId,
      encounterDate: encounterAt,
      recordType: "consultation",
      chiefComplaint: "Smoke headache",
      diagnoses: [{ code: "R51", description: "Headache", diagnosisType: "primary" }],
    },
    expectStatus: 201,
  });
  const recordId = data(clinical).record?.id;
  if (!recordId) throw new Error("Clinical record create failed");
  ok("create clinical draft");

  await api("POST", `/api/v1/clinical-records/${recordId}/sign`, {
    json: { practiceId },
    expectStatus: 200,
  });
  ok("sign clinical record");

  cookies.clear();
  await api("POST", "/api/v1/auth/login", {
    json: { email: staffEmail, password },
    expectStatus: 200,
  });
  ok("staff login for doctor-only checks");

  await api("GET", `/api/v1/patients/${patientId}/medical-history?practiceId=${practiceId}`, {
    expectStatus: 403,
  });
  ok("staff blocked from medical history");

  await api("GET", `/api/v1/patients/${patientId}/clinical-records?practiceId=${practiceId}`, {
    expectStatus: 403,
  });
  ok("staff blocked from clinical records");

  console.log("\nAll smoke steps passed (" + steps.length + ").");
}

main().catch((err) => {
  console.error("\nSmoke FAILED:", err.message);
  process.exit(1);
});