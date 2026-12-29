import { test, expect, testDoctor, testStaff, uniqueId, ApiHelper } from "../fixtures";

/**
 * Patient Directory E2E Regression Tests
 *
 * Tests the patient list page functionality including:
 * - Viewing patient directory
 * - Search by name, patient number, mobile
 * - Filter by status (active/inactive)
 * - Filter by recent (last 30 days)
 * - Pagination / infinite scroll
 */

test.describe("Patient Directory", () => {
  let api: ApiHelper;
  let doctor: ReturnType<typeof testDoctor>;
  let staff: ReturnType<typeof testStaff>;
  let practiceId: string;
  let practiceName: string;
  const registeredPatients: Array<{ id: string; patientNumber: string; firstName: string; lastName: string }> = [];

  test.beforeAll(async () => {
    // Set up test data via API
    api = new ApiHelper();
    const testId = uniqueId();
    doctor = testDoctor(`dir-${testId}`);
    staff = testStaff(`dir-${testId}`);
    practiceName = `Test Clinic ${testId}`;

    // Register doctor and create practice
    await api.registerUser(doctor);
    const practice = await api.createPractice(practiceName);
    practiceId = practice.id;

    // Invite and register staff
    await api.inviteStaff(practiceId, staff.email);
    api.clearSession();
    await api.registerUser(staff);
    await api.acceptInvitation(practiceId);

    // Register several test patients
    const patientsData = [
      { firstName: "Ana", middleName: "Marie", lastName: "Santos", gender: "female" as const, mobileNumber: "09171111111" },
      { firstName: "Juan", middleName: "Carlos", lastName: "Dela Cruz", gender: "male" as const, mobileNumber: "09172222222" },
      { firstName: "Maria", middleName: "Clara", lastName: "Reyes", gender: "female" as const, mobileNumber: "09173333333" },
    ];

    for (const p of patientsData) {
      const patient = await api.registerPatient(practiceId, {
        ...p,
        addressLine1: "123 Test St, Quezon City",
        dateOfBirth: "1990-01-15",
        email: `${p.firstName.toLowerCase()}.${p.lastName.toLowerCase()}@example.test`,
      });
      registeredPatients.push(patient);
    }
  });

  test.beforeEach(async ({ page, context }) => {
    // Set up browser session with doctor's cookies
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

  test("should display patient directory with registered patients", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Verify page title
    await expect(page.getByRole("heading", { name: "Patient directory" })).toBeVisible();

    // Verify register button is visible
    await expect(page.getByRole("button", { name: "Register patient" })).toBeVisible();

    // Verify patients are listed
    const patients = await helpers.getPatientRows();
    expect(patients.length).toBeGreaterThanOrEqual(registeredPatients.length);

    // Check that our test patients are in the list
    for (const p of registeredPatients) {
      const found = patients.some((row) => row.name.includes(p.lastName));
      expect(found).toBeTruthy();
    }
  });

  test("should search patients by name", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Search for a specific patient by last name
    await helpers.searchPatients("Santos");

    // Wait for filtered results
    await page.waitForTimeout(500);
    const patients = await helpers.getPatientRows();

    // Should find at least Ana Santos
    const found = patients.some((row) => row.name.includes("Santos"));
    expect(found).toBeTruthy();
  });

  test("should search patients by mobile number", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Search by mobile
    await helpers.searchPatients("09171111111");
    await page.waitForTimeout(500);

    const patients = await helpers.getPatientRows();
    // Should find Ana Santos with that mobile
    expect(patients.length).toBeGreaterThanOrEqual(1);
  });

  test("should filter patients by status", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Filter by active status
    await helpers.filterByStatus("Active");
    await page.waitForTimeout(300);

    const activePatients = await helpers.getPatientRows();
    // All visible patients should have active status
    for (const p of activePatients) {
      expect(p.status.toLowerCase()).toBe("active");
    }
  });

  test("should toggle recent filter", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Enable recent filter
    await helpers.toggleRecentFilter(true);

    // Check URL has recent=1
    await expect(page).toHaveURL(/recent=1/);

    // Disable recent filter
    await helpers.toggleRecentFilter(false);

    // URL should not have recent=1
    await expect(page).not.toHaveURL(/recent=1/);
  });

  test("should navigate to patient detail when clicking a row", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Click on first registered patient
    const targetPatient = registeredPatients[0];
    await helpers.clickPatientRow(targetPatient.lastName);

    // Should navigate to patient detail page
    await expect(page).toHaveURL(new RegExp(`/app/patients/${targetPatient.id}`));

    // Patient name should be visible
    await expect(page.getByRole("heading", { name: new RegExp(targetPatient.firstName) })).toBeVisible();
  });

  test("should show 'No patients' message when search has no results", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Search for non-existent patient
    await helpers.searchPatients("ZZZZNONEXISTENT12345");
    await page.waitForTimeout(500);

    // Should show no patients message
    await expect(page.getByText(/no patients match/i)).toBeVisible();
  });

  test("should display patient count", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Look for count indicator (e.g., "3 of 3")
    const countText = page.getByText(/\d+ of \d+/);
    await expect(countText).toBeVisible();
  });

  test("should require active practice to view patients", async ({ page }) => {
    // Clear cookies to simulate no practice selected
    await page.context().clearCookies();

    // Try to access patients page directly
    await page.goto("/app/patients");

    // Should redirect to login or show practice selection message
    const needsLogin = page.url().includes("/login");
    const needsPractice = await page.getByText(/select a practice/i).isVisible().catch(() => false);

    expect(needsLogin || needsPractice).toBeTruthy();
  });
});
