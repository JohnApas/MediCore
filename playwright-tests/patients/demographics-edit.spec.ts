import { test, expect, testDoctor, testStaff, uniqueId, ApiHelper } from "../fixtures";

/**
 * Demographics Edit E2E Regression Tests
 *
 * Tests the demographics editing functionality including:
 * - Opening edit modal from patient list
 * - Opening edit modal from patient detail (conceptual - via edit button)
 * - Doctor direct edit mode
 * - Staff draft mode with approval flow
 * - Form validation
 * - Remarks dialog
 * - Changes appearing in log trail
 */

test.describe("Demographics Edit", () => {
  let api: ApiHelper;
  let doctor: ReturnType<typeof testDoctor>;
  let staff: ReturnType<typeof testStaff>;
  let practiceId: string;

  test.beforeAll(async () => {
    api = new ApiHelper();
    const testId = uniqueId();
    doctor = testDoctor(`demo-edit-${testId}`);
    staff = testStaff(`demo-edit-${testId}`);

    await api.registerUser(doctor);
    const practice = await api.createPractice(`Demo Edit Clinic ${testId}`);
    practiceId = practice.id;

    await api.inviteStaff(practiceId, staff.email);
    api.clearSession();
    await api.registerUser(staff);
    await api.acceptInvitation(practiceId);
  });

  test.describe("Doctor Direct Edit Mode", () => {
    let patient: { id: string; patientNumber: string; firstName: string; lastName: string };

    test.beforeAll(async () => {
      api.clearSession();
      await api.login(doctor.email, doctor.password);

      // Create a patient for doctor edit tests
      const testId = uniqueId();
      patient = await api.registerPatient(practiceId, {
        firstName: "DocEdit",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "123 Original St",
        dateOfBirth: "1990-05-20",
        email: `docedit.${testId}@example.test`,
        mobileNumber: "09170001111",
      });
    });

    test.beforeEach(async ({ page, context }) => {
      api.clearSession();
      await api.login(doctor.email, doctor.password);
      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);
    });

    test("should open edit modal from patient list", async ({ page, helpers }) => {
      await helpers.goToPatients();

      // Click edit button on patient row
      await helpers.clickPatientEditButton(patient.lastName);

      // Modal should be visible
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.getByRole("heading", { name: /edit demographics/i })).toBeVisible();

      // Should indicate direct edit mode
      await expect(page.getByText(/changes apply immediately/i)).toBeVisible();
    });

    test("should show current demographics in edit form", async ({ page, helpers }) => {
      await helpers.goToPatients();
      await helpers.clickPatientEditButton(patient.lastName);

      const dialog = page.getByRole("dialog");

      // Check form is pre-filled with current values
      await expect(dialog.getByLabel("First name")).toHaveValue("DocEdit");
      await expect(dialog.getByLabel("Last name")).toHaveValue(patient.lastName);
      await expect(dialog.getByLabel("Mobile")).toHaveValue("09170001111");
    });

    test("should require remarks when saving changes", async ({ page, helpers }) => {
      await helpers.goToPatients();
      await helpers.clickPatientEditButton(patient.lastName);

      const dialog = page.getByRole("dialog");

      // Make a change
      await dialog.getByLabel("Mobile").clear();
      await dialog.getByLabel("Mobile").fill("09179999999");

      // Click save
      await page.getByRole("button", { name: /save changes/i }).click();

      // Remarks dialog should appear
      await expect(page.getByText(/explain why this is changing/i)).toBeVisible();
      await expect(page.getByLabel("Remarks")).toBeVisible();
    });

    test("should apply direct edit immediately with remarks", async ({ page, helpers }) => {
      // Create fresh patient for this test
      const testId = uniqueId();
      api.clearSession();
      await api.login(doctor.email, doctor.password);
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "DirectEdit",
        middleName: "Fresh",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "Direct Edit St",
        dateOfBirth: "1992-07-15",
        email: `direct.${testId}@example.test`,
        mobileNumber: "09171112222",
      });

      await helpers.goToPatients();
      await helpers.clickPatientEditButton(testPatient.lastName);

      const dialog = page.getByRole("dialog");

      // Change mobile number
      await dialog.getByLabel("Mobile").clear();
      await dialog.getByLabel("Mobile").fill("09178888888");

      // Save
      await page.getByRole("button", { name: /save changes/i }).click();

      // Fill remarks
      await page.getByLabel("Remarks").fill("Updated contact number");
      await page.getByRole("button", { name: /save changes/i }).click();

      // Modal should close
      await expect(page.getByRole("dialog")).not.toBeVisible();

      // Verify change was applied by navigating to detail
      await helpers.goToPatientDetail(testPatient.id);
      await expect(page.getByText("09178888888")).toBeVisible();
    });

    test("doctor can change sex", async ({ page, helpers }) => {
      const testId = uniqueId();
      api.clearSession();
      await api.login(doctor.email, doctor.password);
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "SexChange",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "Sex Change St",
        dateOfBirth: "1985-02-28",
        email: `sex.${testId}@example.test`,
        mobileNumber: "09173334444",
      });

      await helpers.goToPatients();
      await helpers.clickPatientEditButton(testPatient.lastName);

      const dialog = page.getByRole("dialog");

      // Change sex from Male to Female
      await dialog.getByRole("radio", { name: "Female" }).check();

      // Save
      await page.getByRole("button", { name: /save changes/i }).click();
      await page.getByLabel("Remarks").fill("Correction of sex");
      await page.getByRole("button", { name: /save changes/i }).click();

      await expect(page.getByRole("dialog")).not.toBeVisible();

      // Verify
      await helpers.goToPatientDetail(testPatient.id);
      await expect(page.getByText("Female")).toBeVisible();
    });
  });

  test.describe("Staff Draft Mode", () => {
    let patient: { id: string; patientNumber: string; firstName: string; lastName: string };

    test.beforeAll(async () => {
      api.clearSession();
      await api.login(staff.email, staff.password);

      // Create a patient for staff edit tests
      const testId = uniqueId();
      patient = await api.registerPatient(practiceId, {
        firstName: "StaffEdit",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "456 Staff St",
        dateOfBirth: "1993-11-10",
        email: `staffedit.${testId}@example.test`,
        mobileNumber: "09175556666",
      });
    });

    test.beforeEach(async ({ page, context }) => {
      api.clearSession();
      await api.login(staff.email, staff.password);
      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);
    });

    test("should show draft mode indicator for staff", async ({ page, helpers }) => {
      await helpers.goToPatients();
      await helpers.clickPatientEditButton(patient.lastName);

      // Should indicate draft mode
      await expect(page.getByText(/saved as a draft.*approval/i)).toBeVisible();
    });

    test("should require selecting an approver", async ({ page, helpers }) => {
      await helpers.goToPatients();
      await helpers.clickPatientEditButton(patient.lastName);

      const dialog = page.getByRole("dialog");

      // Approver field should be visible
      await expect(dialog.getByLabel("Approver")).toBeVisible();

      // Should have the doctor as an approver option
      await expect(dialog.getByLabel("Approver")).toContainText(/select/i);
    });

    test("should save draft and show submit button", async ({ page, helpers }) => {
      const testId = uniqueId();
      api.clearSession();
      await api.login(staff.email, staff.password);
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "DraftTest",
        middleName: "Submit",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "Draft Submit St",
        dateOfBirth: "1991-04-05",
        email: `draft.${testId}@example.test`,
        mobileNumber: "09177778888",
      });

      await helpers.goToPatients();
      await helpers.clickPatientEditButton(testPatient.lastName);

      const dialog = page.getByRole("dialog");

      // Change mobile
      await dialog.getByLabel("Mobile").clear();
      await dialog.getByLabel("Mobile").fill("09170000000");

      // Select approver
      await dialog.getByLabel("Approver").selectOption({ index: 1 }); // First available doctor

      // Save draft
      await page.getByRole("button", { name: /save draft/i }).click();

      // Fill remarks
      await page.getByLabel("Remarks").fill("Draft change for testing");
      await page.getByRole("button", { name: /save draft/i }).click();

      // After saving draft, submit button should appear
      await expect(page.getByRole("button", { name: /submit for approval/i })).toBeVisible();
    });

    test("should submit draft for approval", async ({ page, helpers }) => {
      const testId = uniqueId();
      api.clearSession();
      await api.login(staff.email, staff.password);
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "SubmitDraft",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "Submit Draft St",
        dateOfBirth: "1989-09-15",
        email: `submit.${testId}@example.test`,
        mobileNumber: "09171119999",
      });

      await helpers.goToPatients();
      await helpers.clickPatientEditButton(testPatient.lastName);

      const dialog = page.getByRole("dialog");

      // Make changes
      await dialog.getByLabel("Address").clear();
      await dialog.getByLabel("Address").fill("New Address After Submit");

      // Select approver
      await dialog.getByLabel("Approver").selectOption({ index: 1 });

      // Save draft
      await page.getByRole("button", { name: /save draft/i }).click();
      await page.getByLabel("Remarks").fill("Address update");
      await page.getByRole("button", { name: /save draft/i }).click();

      // Submit for approval
      await page.getByRole("button", { name: /submit for approval/i }).click();

      // Modal should close after submission
      await expect(page.getByRole("dialog")).not.toBeVisible();
    });
  });

  test.describe("Approval Flow", () => {
    test("doctor should see pending approval in inbox", async ({ page, context }) => {
      // Create staff submission
      const testId = uniqueId();
      api.clearSession();
      await api.login(staff.email, staff.password);
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "ApprovalTest",
        middleName: "Flow",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "Approval Flow St",
        dateOfBirth: "1987-06-20",
        email: `approval.${testId}@example.test`,
        mobileNumber: "09172223333",
      });

      // Get patient detail to find approver
      const patientRes = await api.request<{
        data: { demographicsApprovers: Array<{ doctorId: string }> };
      }>("GET", `/api/v1/patients/${testPatient.id}?practiceId=${practiceId}`);
      const approverDoctorId = patientRes.body.data.demographicsApprovers[0]?.doctorId;

      // Create and submit draft via API
      const draftRes = await api.request<{ data: { request: { id: string } } }>(
        "POST",
        `/api/v1/patients/${testPatient.id}/demographic-requests`,
        {
          json: {
            practiceId,
            changes: { mobileNumber: "09174445555" },
            changeSummary: "Mobile update for approval test",
            approverDoctorId,
          },
          expectStatus: 201,
        }
      );
      const requestId = draftRes.body.data.request.id;

      await api.request(
        "POST",
        `/api/v1/demographic-requests/${requestId}/submit?practiceId=${practiceId}`,
        { json: {}, expectStatus: 200 }
      );

      // Now login as doctor and check approvals
      api.clearSession();
      await api.login(doctor.email, doctor.password);
      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      // Go to approvals page
      await page.goto("/app/approvals");
      await page.waitForLoadState("networkidle");

      // Should see the pending request
      await expect(page.getByText(testPatient.firstName)).toBeVisible();
    });

    test("approved changes should appear in log trail", async ({ page, context, helpers }) => {
      const testId = uniqueId();

      // Setup: staff creates and submits change
      api.clearSession();
      await api.login(staff.email, staff.password);
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "LogTrail",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "Log Trail St",
        dateOfBirth: "1994-03-25",
        email: `logtrail.${testId}@example.test`,
        mobileNumber: "09176667777",
      });

      const patientRes = await api.request<{
        data: { demographicsApprovers: Array<{ doctorId: string }> };
      }>("GET", `/api/v1/patients/${testPatient.id}?practiceId=${practiceId}`);
      const approverDoctorId = patientRes.body.data.demographicsApprovers[0]?.doctorId;

      const draftRes = await api.request<{ data: { request: { id: string } } }>(
        "POST",
        `/api/v1/patients/${testPatient.id}/demographic-requests`,
        {
          json: {
            practiceId,
            changes: { addressLine1: "Updated Address For Trail" },
            changeSummary: "Address correction",
            approverDoctorId,
          },
          expectStatus: 201,
        }
      );
      const requestId = draftRes.body.data.request.id;

      await api.request(
        "POST",
        `/api/v1/demographic-requests/${requestId}/submit?practiceId=${practiceId}`,
        { json: {}, expectStatus: 200 }
      );

      // Doctor approves
      api.clearSession();
      await api.login(doctor.email, doctor.password);
      await api.request(
        "POST",
        `/api/v1/demographic-requests/${requestId}/approve?practiceId=${practiceId}`,
        { json: { reason: "Looks correct" }, expectStatus: 200 }
      );

      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      // Check log trail
      await helpers.goToPatientDetail(testPatient.id);

      // Should show the approval in log trail
      await expect(page.getByText(/approved.*address/i)).toBeVisible();
    });
  });

  test.describe("Validation", () => {
    test.beforeEach(async ({ page, context }) => {
      api.clearSession();
      await api.login(doctor.email, doctor.password);
      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);
    });

    test("should require first name", async ({ page, helpers }) => {
      const testId = uniqueId();
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "Validate",
        middleName: "Name",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "Validate St",
        dateOfBirth: "1996-08-12",
        email: `validate.${testId}@example.test`,
        mobileNumber: "09178889999",
      });

      await helpers.goToPatients();
      await helpers.clickPatientEditButton(testPatient.lastName);

      const dialog = page.getByRole("dialog");

      // Clear first name
      await dialog.getByLabel("First name").clear();

      // Try to save
      await page.getByRole("button", { name: /save/i }).first().click();

      // Should show validation (form won't submit with empty required field)
      // The button may become disabled or show error
      await expect(dialog.getByLabel("First name")).toHaveAttribute("aria-invalid", "true");
    });

    test("should require last name", async ({ page, helpers }) => {
      const testId = uniqueId();
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "Validate",
        middleName: "LastName",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "Validate Last St",
        dateOfBirth: "1997-01-30",
        email: `validatelast.${testId}@example.test`,
        mobileNumber: "09170001234",
      });

      await helpers.goToPatients();
      await helpers.clickPatientEditButton(testPatient.lastName);

      const dialog = page.getByRole("dialog");

      // Clear last name
      await dialog.getByLabel("Last name").clear();

      await page.getByRole("button", { name: /save/i }).first().click();

      await expect(dialog.getByLabel("Last name")).toHaveAttribute("aria-invalid", "true");
    });
  });
});
