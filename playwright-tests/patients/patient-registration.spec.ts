import { test, expect, testDoctor, testStaff, uniqueId, ApiHelper } from "../fixtures";

/**
 * Patient Registration E2E Regression Tests
 *
 * Tests the patient registration flow including:
 * - Opening/closing the registration dialog
 * - Form validation for required fields
 * - Birthday validation
 * - Successful patient registration
 * - Duplicate candidate warnings
 * - Navigation after successful registration
 */

test.describe("Patient Registration", () => {
  let api: ApiHelper;
  let doctor: ReturnType<typeof testDoctor>;
  let practiceId: string;
  let practiceName: string;

  test.beforeAll(async () => {
    api = new ApiHelper();
    const testId = uniqueId();
    doctor = testDoctor(`reg-${testId}`);
    practiceName = `Registration Test Clinic ${testId}`;

    await api.registerUser(doctor);
    const practice = await api.createPractice(practiceName);
    practiceId = practice.id;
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

  test("should open and close register patient dialog", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Open dialog
    await helpers.openRegisterPatientDialog();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Register patient" })).toBeVisible();

    // Close with Cancel button
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();

    // Open again and close with Escape
    await helpers.openRegisterPatientDialog();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).not.toBeVisible();
  });

  test("should show validation errors for required fields", async ({ page, helpers }) => {
    await helpers.goToPatients();
    await helpers.openRegisterPatientDialog();

    // Try to submit empty form
    await helpers.submitPatientForm();

    // Should show validation errors for all required fields
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("First name is required")).toBeVisible();
    await expect(dialog.getByText("Middle name is required")).toBeVisible();
    await expect(dialog.getByText("Last name is required")).toBeVisible();
    await expect(dialog.getByText("Select sex")).toBeVisible();
    await expect(dialog.getByText("Address is required")).toBeVisible();
    await expect(dialog.getByText(/birth month|birthday/i)).toBeVisible();
    await expect(dialog.getByText("Email address is required")).toBeVisible();
    await expect(dialog.getByText("Contact number is required")).toBeVisible();
  });

  test("should validate email format", async ({ page, helpers }) => {
    await helpers.goToPatients();
    await helpers.openRegisterPatientDialog();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email address").fill("not-a-valid-email");
    await dialog.getByLabel("First name").click(); // Blur email field

    await helpers.submitPatientForm();

    await expect(dialog.getByText(/valid email/i)).toBeVisible();
  });

  test("should validate birthday (invalid date)", async ({ page, helpers }) => {
    await helpers.goToPatients();
    await helpers.openRegisterPatientDialog();

    const dialog = page.getByRole("dialog");

    // Fill other required fields
    await dialog.getByLabel("First name").fill("Test");
    await dialog.getByLabel("Middle name").fill("Middle");
    await dialog.getByLabel("Last name").fill("Patient");
    await dialog.getByRole("radio", { name: "Male" }).check();
    await dialog.getByLabel("Address").fill("123 Test St");
    await dialog.getByLabel("Email address").fill("test@example.test");
    await dialog.getByLabel("Contact number").fill("09171234567");

    // Try invalid date: February 30
    await dialog.locator("#birthMonth").selectOption({ label: "February" });
    await dialog.locator("#birthDay").selectOption("30");
    await dialog.locator("#birthYear").selectOption("1990");

    await helpers.submitPatientForm();

    // Should show birthday validation error
    await expect(dialog.getByText(/invalid|does not exist/i)).toBeVisible();
  });

  test("should successfully register a new patient", async ({ page, helpers }) => {
    await helpers.goToPatients();
    await helpers.openRegisterPatientDialog();

    const testId = uniqueId();

    await helpers.fillPatientForm({
      firstName: "New",
      middleName: "Test",
      lastName: `Patient${testId.slice(0, 8)}`,
      gender: "Female",
      addressLine1: "456 New St, Manila",
      birthMonth: "March",
      birthDay: "15",
      birthYear: "1995",
      email: `new.patient.${testId}@example.test`,
      mobileNumber: "09179876543",
    });

    await helpers.submitPatientForm();

    // Should navigate to patient detail page
    await page.waitForURL(/\/app\/patients\/[a-f0-9-]+$/);

    // Patient name should be visible
    await expect(page.getByRole("heading", { name: /New.*Patient/i })).toBeVisible();

    // Patient number should be assigned
    await expect(page.getByText(/P-\d+/)).toBeVisible();
  });

  test("should show duplicate candidate warning", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // First, register a patient via API
    const testId = uniqueId();
    const duplicateName = {
      firstName: "Duplicate",
      middleName: "Test",
      lastName: `Candidate${testId.slice(0, 6)}`,
    };

    await api.registerPatient(practiceId, {
      ...duplicateName,
      gender: "male",
      addressLine1: "123 Dup St",
      dateOfBirth: "1988-06-20",
      email: `dup1.${testId}@example.test`,
      mobileNumber: "09171112222",
    });

    // Now try to register another patient with similar name
    await page.reload();
    await helpers.openRegisterPatientDialog();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("First name").fill(duplicateName.firstName);
    await dialog.getByLabel("Last name").fill(duplicateName.lastName);

    // Wait for duplicate check to fire
    await page.waitForTimeout(1000);

    // Should show duplicate warning
    await expect(dialog.getByText(/possible duplicates/i)).toBeVisible();
    await expect(dialog.getByText(/similar.*review before creating/i)).toBeVisible();
  });

  test("should allow registration despite duplicate warning", async ({ page, helpers }) => {
    await helpers.goToPatients();

    // Create initial patient
    const testId = uniqueId();
    const name = {
      firstName: "Similar",
      middleName: "Name",
      lastName: `Person${testId.slice(0, 6)}`,
    };

    await api.registerPatient(practiceId, {
      ...name,
      gender: "female",
      addressLine1: "789 Similar St",
      dateOfBirth: "1992-08-10",
      email: `similar1.${testId}@example.test`,
      mobileNumber: "09173334444",
    });

    // Register another with same name
    await page.reload();
    await helpers.openRegisterPatientDialog();

    await helpers.fillPatientForm({
      firstName: name.firstName,
      middleName: name.middleName,
      lastName: name.lastName,
      gender: "Female",
      addressLine1: "Different Address, Makati",
      birthMonth: "October",
      birthDay: "5",
      birthYear: "1992",
      email: `similar2.${testId}@example.test`,
      mobileNumber: "09175556666",
    });

    // Despite warning, should still be able to submit
    await helpers.submitPatientForm();

    // Should successfully create and navigate to new patient
    await page.waitForURL(/\/app\/patients\/[a-f0-9-]+$/);
    await expect(page.getByRole("heading", { name: new RegExp(name.firstName) })).toBeVisible();
  });

  test("should show required field indicators (red asterisk)", async ({ page, helpers }) => {
    await helpers.goToPatients();
    await helpers.openRegisterPatientDialog();

    const dialog = page.getByRole("dialog");

    // Check that required labels have red asterisk
    const requiredFields = ["First name", "Middle name", "Last name", "Address", "Email address", "Contact number"];

    for (const field of requiredFields) {
      const label = dialog.locator(`label:has-text("${field}")`);
      // The asterisk should be visible (via CSS or span)
      const hasRequired = await label.locator("span, text=*").isVisible().catch(() => false);
      // Or check for the required attribute
      const input = dialog.getByLabel(field);
      const isRequired = await input.getAttribute("aria-required") === "true" ||
                          await input.getAttribute("required") !== null ||
                          hasRequired;
      expect(isRequired).toBeTruthy();
    }
  });

  test("staff should be able to register patients", async ({ page, context, helpers }) => {
    // Set up staff session
    const testId = uniqueId();
    const staff = {
      email: `staff.reg.${testId}@example.test`,
      password: "StaffPass1234!",
      firstName: "Staff",
      lastName: "Member",
      accountType: "staff" as const,
    };

    await api.inviteStaff(practiceId, staff.email);
    api.clearSession();
    await api.registerUser(staff);
    await api.acceptInvitation(practiceId);

    // Login as staff
    await context.clearCookies();
    api.clearSession();
    await api.login(staff.email, staff.password);
    const cookies = api.getCookies().map((c) => ({
      name: c.name,
      value: c.value,
      domain: "localhost",
      path: "/",
    }));
    await context.addCookies(cookies);

    await helpers.goToPatients();

    // Staff should see register button
    await expect(page.getByRole("button", { name: "Register patient" })).toBeVisible();

    // Staff can register
    await helpers.openRegisterPatientDialog();

    await helpers.fillPatientForm({
      firstName: "Staff",
      middleName: "Created",
      lastName: `Patient${testId.slice(0, 6)}`,
      gender: "Male",
      addressLine1: "Staff Registration Test",
      birthMonth: "July",
      birthDay: "22",
      birthYear: "1998",
      email: `staff.created.${testId}@example.test`,
      mobileNumber: "09177778888",
    });

    await helpers.submitPatientForm();

    // Should navigate to patient detail
    await page.waitForURL(/\/app\/patients\/[a-f0-9-]+$/);
  });
});
