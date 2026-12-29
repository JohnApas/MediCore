import { test, expect, testDoctor, testStaff, uniqueId, ApiHelper } from "../fixtures";

/**
 * Link Doctor E2E Regression Tests
 *
 * Tests the doctor-patient relationship management including:
 * - Opening link doctor modal
 * - Selecting doctor and relationship type
 * - Linking a doctor to a patient
 * - Filtering out already-linked doctors
 * - Ending a relationship
 * - Log trail entries for relationship changes
 */

test.describe("Link Doctor", () => {
  let api: ApiHelper;
  let doctor1: ReturnType<typeof testDoctor>;
  let doctor2: ReturnType<typeof testDoctor>;
  let staff: ReturnType<typeof testStaff>;
  let practiceId: string;

  test.beforeAll(async () => {
    api = new ApiHelper();
    const testId = uniqueId();
    doctor1 = testDoctor(`link1-${testId}`);
    doctor2 = {
      ...testDoctor(`link2-${testId}`),
      firstName: "Second",
      lastName: `Doctor${testId.slice(0, 6)}`,
      licenseNumber: `LIC2-${testId}`,
    };
    staff = testStaff(`link-${testId}`);

    // Register first doctor and create practice
    await api.registerUser(doctor1);
    const practice = await api.createPractice(`Link Doctor Clinic ${testId}`);
    practiceId = practice.id;

    // Register second doctor via API (need to join the practice)
    api.clearSession();
    await api.registerUser(doctor2);
    // Doctor2 would need to be invited to the practice
    // For this test, we'll invite doctor2 as well
    api.clearSession();
    await api.login(doctor1.email, doctor1.password);
    await api.inviteStaff(practiceId, doctor2.email); // Invite as staff first, they can be doctors

    api.clearSession();
    await api.login(doctor2.email, doctor2.password);
    await api.acceptInvitation(practiceId);

    // Invite and register staff
    api.clearSession();
    await api.login(doctor1.email, doctor1.password);
    await api.inviteStaff(practiceId, staff.email);
    api.clearSession();
    await api.registerUser(staff);
    await api.acceptInvitation(practiceId);
  });

  test.describe("Link Doctor Modal", () => {
    let patient: { id: string; patientNumber: string; firstName: string; lastName: string };

    test.beforeAll(async () => {
      api.clearSession();
      await api.login(doctor1.email, doctor1.password);
      const testId = uniqueId();
      patient = await api.registerPatient(practiceId, {
        firstName: "LinkModal",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "Link Modal St",
        dateOfBirth: "1988-04-15",
        email: `linkmodal.${testId}@example.test`,
        mobileNumber: "09171234567",
      });
    });

    test.beforeEach(async ({ page, context }) => {
      api.clearSession();
      await api.login(doctor1.email, doctor1.password);
      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);
    });

    test("should open link doctor modal", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      await helpers.openLinkDoctorModal();

      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.getByRole("heading", { name: /link doctor/i })).toBeVisible();
    });

    test("should show available doctors in dropdown", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);
      await helpers.openLinkDoctorModal();

      const dialog = page.getByRole("dialog");
      const doctorSelect = dialog.getByLabel("Doctor");

      await expect(doctorSelect).toBeVisible();

      // Should have at least one doctor option (doctor2 since doctor1 is already linked)
      const options = await doctorSelect.locator("option").count();
      expect(options).toBeGreaterThan(1); // Including "Select..." placeholder
    });

    test("should show relationship type options", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);
      await helpers.openLinkDoctorModal();

      const dialog = page.getByRole("dialog");
      const typeSelect = dialog.getByLabel("Relationship type");

      await expect(typeSelect).toBeVisible();

      // Check all relationship types are available
      await expect(typeSelect.getByRole("option", { name: "Primary" })).toBeVisible();
      await expect(typeSelect.getByRole("option", { name: "Consulting" })).toBeVisible();
      await expect(typeSelect.getByRole("option", { name: "Referred" })).toBeVisible();
      await expect(typeSelect.getByRole("option", { name: "Other" })).toBeVisible();
    });

    test("should show start date field", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);
      await helpers.openLinkDoctorModal();

      const dialog = page.getByRole("dialog");
      await expect(dialog.getByLabel("Start date")).toBeVisible();

      // Should default to today
      const today = new Date().toISOString().slice(0, 10);
      await expect(dialog.getByLabel("Start date")).toHaveValue(today);
    });

    test("should close modal on cancel", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);
      await helpers.openLinkDoctorModal();

      await page.getByRole("button", { name: "Cancel" }).click();

      await expect(page.getByRole("dialog")).not.toBeVisible();
    });

    test("should require doctor selection", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);
      await helpers.openLinkDoctorModal();

      // Try to submit without selecting doctor
      await page.getByRole("button", { name: "Link doctor" }).click();

      // Should show validation error
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText(/select a doctor/i)).toBeVisible();
    });
  });

  test.describe("Creating Relationships", () => {
    test("should successfully link a doctor", async ({ page, context, helpers }) => {
      api.clearSession();
      await api.login(doctor1.email, doctor1.password);

      const testId = uniqueId();
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "LinkSuccess",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "Link Success St",
        dateOfBirth: "1990-07-20",
        email: `linksuccess.${testId}@example.test`,
        mobileNumber: "09172345678",
      });

      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      await helpers.goToPatientDetail(testPatient.id);
      await helpers.openLinkDoctorModal();

      const dialog = page.getByRole("dialog");

      // Select doctor (pick any available)
      await dialog.getByLabel("Doctor").selectOption({ index: 1 });

      // Select relationship type
      await dialog.getByLabel("Relationship type").selectOption("Consulting");

      // Submit
      await page.getByRole("button", { name: "Link doctor" }).click();

      // Modal should close
      await expect(page.getByRole("dialog")).not.toBeVisible();

      // New relationship should appear in doctors card
      const doctorsCard = page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
      await expect(doctorsCard.getByText("consulting")).toBeVisible();
    });

    test("already-linked doctors should be filtered out", async ({ page, context, helpers }) => {
      api.clearSession();
      await api.login(doctor1.email, doctor1.password);

      const testId = uniqueId();
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "FilterLinked",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "Filter Linked St",
        dateOfBirth: "1992-11-30",
        email: `filterlinked.${testId}@example.test`,
        mobileNumber: "09173456789",
      });

      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      await helpers.goToPatientDetail(testPatient.id);

      // Doctor1 is already linked (registered the patient)
      await helpers.openLinkDoctorModal();

      const dialog = page.getByRole("dialog");
      const doctorSelect = dialog.getByLabel("Doctor");

      // Doctor1 should NOT be in the dropdown since they're already linked
      const optionsText = await doctorSelect.textContent();
      expect(optionsText).not.toContain(doctor1.firstName);
    });

    test("should show message when all doctors are linked", async ({ page, context, helpers }) => {
      // This test is tricky because we need a practice with only one doctor
      // and that doctor already linked to the patient
      // For now, we'll just verify the UI handles this case

      api.clearSession();
      await api.login(doctor1.email, doctor1.password);

      // Create a new practice with only one doctor
      const testId = uniqueId();
      const soloDoctor = testDoctor(`solo-${testId}`);
      api.clearSession();
      await api.registerUser(soloDoctor);
      const soloPractice = await api.createPractice(`Solo Practice ${testId}`);

      // Register a patient
      const testPatient = await api.registerPatient(soloPractice.id, {
        firstName: "AllLinked",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "All Linked St",
        dateOfBirth: "1985-05-10",
        email: `alllinked.${testId}@example.test`,
        mobileNumber: "09174567890",
      });

      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      await helpers.goToPatientDetail(testPatient.id);
      await helpers.openLinkDoctorModal();

      // Should show message that all doctors are already linked
      await expect(page.getByText(/all doctors.*already linked/i)).toBeVisible();
    });
  });

  test.describe("Ending Relationships", () => {
    test("doctor can end their own relationship", async ({ page, context, helpers }) => {
      api.clearSession();
      await api.login(doctor1.email, doctor1.password);

      const testId = uniqueId();
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "EndRel",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "End Relationship St",
        dateOfBirth: "1991-02-14",
        email: `endrel.${testId}@example.test`,
        mobileNumber: "09175678901",
      });

      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      await helpers.goToPatientDetail(testPatient.id);

      // Find and click End button
      const doctorsCard = page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
      await doctorsCard.getByRole("button", { name: "End" }).click();

      // Wait for update
      await page.waitForTimeout(1000);

      // Relationship should now show as ended
      await expect(doctorsCard.getByText("ended")).toBeVisible();
    });

    test("ended relationship appears in log trail", async ({ page, context, helpers }) => {
      api.clearSession();
      await api.login(doctor1.email, doctor1.password);

      const testId = uniqueId();
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "EndTrail",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "End Trail St",
        dateOfBirth: "1993-08-25",
        email: `endtrail.${testId}@example.test`,
        mobileNumber: "09176789012",
      });

      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      await helpers.goToPatientDetail(testPatient.id);

      // End the relationship
      const doctorsCard = page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
      await doctorsCard.getByRole("button", { name: "End" }).click();

      await page.waitForTimeout(1000);

      // Reload to see updated log trail
      await page.reload();
      await page.waitForLoadState("networkidle");

      // Log trail should show the ended relationship
      // Note: exact text depends on implementation
      await expect(page.getByText(/ended|relationship/i)).toBeVisible();
    });

    test("staff cannot end relationships", async ({ page, context, helpers }) => {
      api.clearSession();
      await api.login(staff.email, staff.password);

      // Create patient via staff
      const testId = uniqueId();
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "StaffNoEnd",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "female",
        addressLine1: "Staff No End St",
        dateOfBirth: "1994-12-01",
        email: `staffnoend.${testId}@example.test`,
        mobileNumber: "09177890123",
      });

      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      await helpers.goToPatientDetail(testPatient.id);

      // Staff should NOT see End button
      const doctorsCard = page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
      await expect(doctorsCard.getByRole("button", { name: "End" })).not.toBeVisible();
    });
  });

  test.describe("Staff Linking Doctors", () => {
    test("staff can link doctors to patients", async ({ page, context, helpers }) => {
      api.clearSession();
      await api.login(staff.email, staff.password);

      const testId = uniqueId();
      const testPatient = await api.registerPatient(practiceId, {
        firstName: "StaffLink",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "Staff Link St",
        dateOfBirth: "1995-06-15",
        email: `stafflink.${testId}@example.test`,
        mobileNumber: "09178901234",
      });

      const cookies = api.getCookies().map((c) => ({
        name: c.name,
        value: c.value,
        domain: "localhost",
        path: "/",
      }));
      await context.addCookies(cookies);

      await helpers.goToPatientDetail(testPatient.id);

      // Staff should see Link doctor button
      await expect(page.getByRole("button", { name: "Link doctor" })).toBeVisible();

      await helpers.openLinkDoctorModal();

      const dialog = page.getByRole("dialog");

      // Staff can select a doctor (the practice doctor who isn't yet linked)
      const doctorSelect = dialog.getByLabel("Doctor");
      const options = await doctorSelect.locator("option").allTextContents();

      // Filter out "Select..." placeholder
      const doctorOptions = options.filter((o) => !o.match(/select/i));
      expect(doctorOptions.length).toBeGreaterThan(0);

      // Select first available doctor
      await doctorSelect.selectOption({ index: 1 });
      await dialog.getByLabel("Relationship type").selectOption("Consulting");

      await page.getByRole("button", { name: "Link doctor" }).click();

      await expect(page.getByRole("dialog")).not.toBeVisible();

      // New relationship should appear
      const doctorsCard = page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
      await expect(doctorsCard.getByText("consulting")).toBeVisible();
    });
  });
});
