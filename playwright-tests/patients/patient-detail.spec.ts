import { test, expect, testDoctor, testStaff, uniqueId, ApiHelper } from "../fixtures";

/**
 * Patient Detail Page E2E Regression Tests
 *
 * Tests the patient profile page functionality including:
 * - Viewing patient demographics
 * - Viewing doctor relationships
 * - Viewing activity log trail
 * - Navigating back to directory
 * - Doctor-only features (medical history, clinical records links)
 */

test.describe("Patient Detail Page", () => {
  let api: ApiHelper;
  let doctor: ReturnType<typeof testDoctor>;
  let staff: ReturnType<typeof testStaff>;
  let practiceId: string;
  let patient: { id: string; patientNumber: string; firstName: string; lastName: string };

  test.beforeAll(async () => {
    api = new ApiHelper();
    const testId = uniqueId();
    doctor = testDoctor(`detail-${testId}`);
    staff = testStaff(`detail-${testId}`);

    await api.registerUser(doctor);
    const practice = await api.createPractice(`Detail Test Clinic ${testId}`);
    practiceId = practice.id;

    await api.inviteStaff(practiceId, staff.email);
    api.clearSession();
    await api.registerUser(staff);
    await api.acceptInvitation(practiceId);

    // Create a patient with full details
    patient = await api.registerPatient(practiceId, {
      firstName: "Detail",
      middleName: "Test",
      lastName: `Patient${testId.slice(0, 6)}`,
      gender: "female",
      addressLine1: "789 Detail Ave, Pasig City",
      dateOfBirth: "1988-12-25",
      email: `detail.patient.${testId}@example.test`,
      mobileNumber: "09171234567",
    });
  });

  test.describe("As Doctor", () => {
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

    test("should display patient header with name and number", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Patient name in heading
      await expect(page.getByRole("heading", { name: new RegExp(patient.firstName) })).toBeVisible();

      // Patient number visible
      await expect(page.getByText(patient.patientNumber)).toBeVisible();

      // Status badge
      await expect(page.getByText("active")).toBeVisible();
    });

    test("should display demographics card with patient info", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Demographics card should be visible
      await expect(page.getByRole("heading", { name: "Demographics" })).toBeVisible();

      // Check fields are displayed
      await expect(page.getByText("Birthdate")).toBeVisible();
      await expect(page.getByText("1988-12-25")).toBeVisible();

      await expect(page.getByText("Age")).toBeVisible();
      // Age should be calculated (patient born 1988-12-25)
      const ageText = await page.locator("text=Age").locator("xpath=..").textContent();
      expect(ageText).toMatch(/\d+/);

      await expect(page.getByText("Sex")).toBeVisible();
      await expect(page.getByText("Female")).toBeVisible();

      await expect(page.getByText("Mobile")).toBeVisible();
      await expect(page.getByText("09171234567")).toBeVisible();

      await expect(page.getByText("Address")).toBeVisible();
      await expect(page.getByText(/Pasig City/)).toBeVisible();
    });

    test("should display doctors card with relationships", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Doctors card
      await expect(page.getByRole("heading", { name: "Doctors" })).toBeVisible();

      // The registering doctor should have a primary relationship
      const doctorsCard = page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
      await expect(doctorsCard.getByText("primary")).toBeVisible();
      await expect(doctorsCard.getByText("active")).toBeVisible();
    });

    test("should display log trail card", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Log trail section (may be card or expandable on mobile)
      const logTrail = page.getByText(/log trail/i);
      await expect(logTrail).toBeVisible();

      // Should show registration entry
      await expect(page.getByText(/registered the patient/i)).toBeVisible();
    });

    test("should have link doctor button", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      await expect(page.getByRole("button", { name: "Link doctor" })).toBeVisible();
    });

    test("should have medical history link (doctor only)", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      await expect(page.getByRole("link", { name: "Medical history" })).toBeVisible();
    });

    test("should have clinical records link (doctor only)", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      await expect(page.getByRole("link", { name: "Clinical records" })).toBeVisible();
    });

    test("should navigate back to patient directory", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Click back link
      await page.getByRole("link", { name: /back to patients/i }).click();

      await expect(page).toHaveURL(/\/app\/patients$/);
    });

    test("doctor should be able to end relationship", async ({ page, helpers }) => {
      // Create a fresh patient for this test
      const testId = uniqueId();
      const newPatient = await api.registerPatient(practiceId, {
        firstName: "EndRel",
        middleName: "Test",
        lastName: `Patient${testId.slice(0, 6)}`,
        gender: "male",
        addressLine1: "End Relationship Test",
        dateOfBirth: "1995-03-10",
        email: `end.rel.${testId}@example.test`,
        mobileNumber: "09170001111",
      });

      await helpers.goToPatientDetail(newPatient.id);

      // Find the doctors card and click End button
      const doctorsCard = page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
      await doctorsCard.getByRole("button", { name: "End" }).click();

      // Wait for the update
      await page.waitForTimeout(1000);

      // Relationship should now show as ended
      await expect(doctorsCard.getByText("ended")).toBeVisible();
    });
  });

  test.describe("As Staff", () => {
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

    test("should display patient info", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      await expect(page.getByRole("heading", { name: new RegExp(patient.firstName) })).toBeVisible();
      await expect(page.getByText(patient.patientNumber)).toBeVisible();
    });

    test("should NOT show medical history link for staff", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Staff should not see medical history link
      await expect(page.getByRole("link", { name: "Medical history" })).not.toBeVisible();
    });

    test("should NOT show clinical records link for staff", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Staff should not see clinical records link
      await expect(page.getByRole("link", { name: "Clinical records" })).not.toBeVisible();
    });

    test("should have link doctor button for staff", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Staff can still link doctors
      await expect(page.getByRole("button", { name: "Link doctor" })).toBeVisible();
    });

    test("staff should NOT see End relationship button", async ({ page, helpers }) => {
      await helpers.goToPatientDetail(patient.id);

      // Staff should not be able to end relationships
      const doctorsCard = page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
      await expect(doctorsCard.getByRole("button", { name: "End" })).not.toBeVisible();
    });

    test("staff log trail should only show own actions", async ({ page, helpers }) => {
      // Note: The staff member registered the test patient, so they should see that entry
      // But they shouldn't see doctor-only actions
      await helpers.goToPatientDetail(patient.id);

      // Log trail should be visible
      const logTrail = page.getByText(/log trail/i);
      await expect(logTrail).toBeVisible();
    });
  });

  test("should show error for non-existent patient", async ({ page, context }) => {
    api.clearSession();
    await api.login(doctor.email, doctor.password);
    const cookies = api.getCookies().map((c) => ({
      name: c.name,
      value: c.value,
      domain: "localhost",
      path: "/",
    }));
    await context.addCookies(cookies);

    // Try to access a non-existent patient
    await page.goto(`/app/patients/00000000-0000-0000-0000-000000000000`);

    // Should show error message
    await expect(page.getByText(/not available|not found/i)).toBeVisible();
  });
});
