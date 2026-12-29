import { test as base, expect, type Page, type BrowserContext } from "@playwright/test";

/**
 * Shared fixtures and helpers for MediCore Playwright tests.
 *
 * Usage:
 *   import { test, expect, TestHelpers } from '../fixtures';
 */

const API_BASE = "http://localhost:3000";

export interface TestUser {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  accountType: "doctor" | "staff";
  licenseNumber?: string;
}

export interface TestPractice {
  id: string;
  name: string;
}

export interface TestPatient {
  id: string;
  patientNumber: string;
  firstName: string;
  lastName: string;
}

/**
 * API helper for test setup (register, login, create resources).
 * Bypasses the UI for faster test fixture creation.
 */
export class ApiHelper {
  private cookies: Map<string, string> = new Map();

  constructor(private baseUrl = API_BASE) {}

  private getCookieHeader(): string {
    if (this.cookies.size === 0) return "";
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  private absorbSetCookie(res: Response): void {
    const raw = (res.headers as any).getSetCookie?.() ?? [];
    for (const line of raw) {
      const part = line.split(";")[0];
      const eq = part.indexOf("=");
      if (eq > 0) {
        this.cookies.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
      }
    }
    const single = res.headers.get("set-cookie");
    if (single && raw.length === 0) {
      const part = single.split(";")[0];
      const eq = part.indexOf("=");
      if (eq > 0) this.cookies.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
    }
  }

  async request<T = unknown>(
    method: string,
    path: string,
    options?: { json?: unknown; expectStatus?: number }
  ): Promise<{ status: number; body: T }> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (options?.json !== undefined) headers["Content-Type"] = "application/json";
    const ch = this.getCookieHeader();
    if (ch) headers.Cookie = ch;

    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: options?.json !== undefined ? JSON.stringify(options.json) : undefined,
    });
    this.absorbSetCookie(res);

    const text = await res.text();
    let body: T;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { raw: text } as T;
    }

    if (options?.expectStatus !== undefined && res.status !== options.expectStatus) {
      throw new Error(`${method} ${path} expected ${options.expectStatus}, got ${res.status}: ${text}`);
    }
    if (!res.ok && options?.expectStatus === undefined) {
      throw new Error(`${method} ${path} failed ${res.status}: ${text}`);
    }
    return { status: res.status, body };
  }

  clearSession(): void {
    this.cookies.clear();
  }

  async registerUser(user: TestUser): Promise<void> {
    await this.request("POST", "/api/v1/auth/register", {
      json: {
        email: user.email,
        password: user.password,
        firstName: user.firstName,
        lastName: user.lastName,
        dateOfBirth: "1985-04-12",
        gender: "female",
        accountType: user.accountType,
        ...(user.licenseNumber ? { licenseNumber: user.licenseNumber } : {}),
      },
      expectStatus: 201,
    });
  }

  async login(email: string, password: string): Promise<void> {
    await this.request("POST", "/api/v1/auth/login", {
      json: { email, password },
      expectStatus: 200,
    });
  }

  async createPractice(name: string): Promise<TestPractice> {
    const res = await this.request<{ data: { practice: { id: string; name: string } } }>(
      "POST",
      "/api/v1/practices",
      { json: { name }, expectStatus: 201 }
    );
    return { id: res.body.data.practice.id, name: res.body.data.practice.name };
  }

  async inviteStaff(practiceId: string, email: string): Promise<string> {
    const res = await this.request<{ data: { invitation: { id: string } } }>(
      "POST",
      `/api/v1/practices/${practiceId}/invitations`,
      { json: { email, intendedRoles: ["secretary"] }, expectStatus: 201 }
    );
    return res.body.data.invitation.id;
  }

  async acceptInvitation(practiceId: string): Promise<void> {
    const res = await this.request<{ data: { invitations: Array<{ id: string; practiceId: string }> } }>(
      "GET",
      "/api/v1/invitations/mine"
    );
    const pending = res.body.data.invitations.find((i) => i.practiceId === practiceId);
    if (!pending) throw new Error("No pending invitation found");
    await this.request("POST", `/api/v1/invitations/${pending.id}/accept`, { expectStatus: 200 });
  }

  async registerPatient(
    practiceId: string,
    data: {
      firstName: string;
      middleName: string;
      lastName: string;
      gender: "male" | "female";
      addressLine1: string;
      dateOfBirth: string;
      email: string;
      mobileNumber: string;
    }
  ): Promise<TestPatient> {
    const res = await this.request<{ data: { patient: { id: string; patientNumber: string } } }>(
      "POST",
      `/api/v1/practices/${practiceId}/patients`,
      { json: data, expectStatus: 201 }
    );
    return {
      id: res.body.data.patient.id,
      patientNumber: res.body.data.patient.patientNumber,
      firstName: data.firstName,
      lastName: data.lastName,
    };
  }

  getCookies(): Array<{ name: string; value: string }> {
    return [...this.cookies.entries()].map(([name, value]) => ({ name, value }));
  }
}

/**
 * Page helpers for common UI interactions.
 */
export class TestHelpers {
  constructor(private page: Page) {}

  /** Wait for page to fully load (network idle + DOM ready). */
  async waitForPageLoad(): Promise<void> {
    await this.page.waitForLoadState("networkidle");
  }

  /** Navigate to patient list page. */
  async goToPatients(): Promise<void> {
    await this.page.goto("/app/patients");
    await this.waitForPageLoad();
  }

  /** Navigate to patient detail page. */
  async goToPatientDetail(patientId: string): Promise<void> {
    await this.page.goto(`/app/patients/${patientId}`);
    await this.waitForPageLoad();
  }

  /** Fill the login form and submit. */
  async login(email: string, password: string): Promise<void> {
    await this.page.goto("/login");
    await this.page.getByLabel("Email address").fill(email);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Sign in" }).click();
    await this.page.waitForURL(/\/app/);
    await this.waitForPageLoad();
  }

  /** Select a practice from the header dropdown. */
  async selectPractice(practiceName: string): Promise<void> {
    const header = this.page.locator("header");
    // Look for a practice selector - may be a button or select
    const practiceSelector = header.getByRole("combobox").or(header.getByRole("button", { name: /practice/i }));
    if (await practiceSelector.isVisible()) {
      await practiceSelector.click();
      await this.page.getByRole("option", { name: practiceName }).click();
    }
  }

  /** Open the register patient dialog. */
  async openRegisterPatientDialog(): Promise<void> {
    await this.page.getByRole("button", { name: "Register patient" }).click();
    await expect(this.page.getByRole("dialog")).toBeVisible();
  }

  /** Fill patient registration form fields. */
  async fillPatientForm(data: {
    firstName: string;
    middleName: string;
    lastName: string;
    gender: "Male" | "Female";
    addressLine1: string;
    birthMonth: string;
    birthDay: string;
    birthYear: string;
    email: string;
    mobileNumber: string;
  }): Promise<void> {
    const dialog = this.page.getByRole("dialog");
    await dialog.getByLabel("First name").fill(data.firstName);
    await dialog.getByLabel("Middle name").fill(data.middleName);
    await dialog.getByLabel("Last name").fill(data.lastName);
    await dialog.getByRole("radio", { name: data.gender }).check();
    await dialog.getByLabel("Address").fill(data.addressLine1);
    await dialog.locator("#birthMonth").selectOption({ label: data.birthMonth });
    await dialog.locator("#birthDay").selectOption(data.birthDay);
    await dialog.locator("#birthYear").selectOption(data.birthYear);
    await dialog.getByLabel("Email address").fill(data.email);
    await dialog.getByLabel("Contact number").fill(data.mobileNumber);
  }

  /** Submit patient registration form. */
  async submitPatientForm(): Promise<void> {
    await this.page.getByRole("button", { name: "Create patient profile" }).click();
  }

  /** Search for patients in the directory. */
  async searchPatients(query: string): Promise<void> {
    await this.page.getByLabel("Search").fill(query);
    // Wait for debounced search to trigger
    await this.page.waitForTimeout(500);
    await this.waitForPageLoad();
  }

  /** Filter patients by status. */
  async filterByStatus(status: "Any status" | "Active" | "Inactive"): Promise<void> {
    await this.page.getByLabel("Status").selectOption(status);
    await this.waitForPageLoad();
  }

  /** Toggle the "Last 30 days" filter. */
  async toggleRecentFilter(checked: boolean): Promise<void> {
    const checkbox = this.page.getByRole("checkbox", { name: /last 30 days/i });
    if (checked) {
      await checkbox.check();
    } else {
      await checkbox.uncheck();
    }
    await this.waitForPageLoad();
  }

  /** Get patient rows from the directory list. */
  async getPatientRows(): Promise<Array<{ name: string; status: string }>> {
    const rows = this.page.locator("ul li").filter({ has: this.page.locator("a[href*='/app/patients/']") });
    const count = await rows.count();
    const patients: Array<{ name: string; status: string }> = [];
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      const name = await row.locator("p.font-medium").textContent() ?? "";
      const status = await row.locator("span.capitalize").textContent() ?? "";
      patients.push({ name: name.trim(), status: status.trim() });
    }
    return patients;
  }

  /** Click on a patient row to navigate to detail page. */
  async clickPatientRow(patientName: string): Promise<void> {
    await this.page
      .locator("ul li")
      .filter({ hasText: patientName })
      .locator("a")
      .click();
    await this.waitForPageLoad();
  }

  /** Click the edit button for a patient in the list. */
  async clickPatientEditButton(patientName: string): Promise<void> {
    await this.page
      .locator("ul li")
      .filter({ hasText: patientName })
      .getByRole("button", { name: /edit/i })
      .click();
    await expect(this.page.getByRole("dialog")).toBeVisible();
  }

  /** Get demographics card values from patient detail page. */
  async getDemographicsValues(): Promise<Record<string, string>> {
    const card = this.page.locator("text=Demographics").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
    const content = card.locator("[class*='CardContent']").or(card.locator("div").filter({ hasText: /birthdate/i }).first());
    
    const values: Record<string, string> = {};
    const labels = ["Birthdate", "Age", "Sex", "Mobile", "Email", "Address"];
    for (const label of labels) {
      const field = content.locator(`text=${label}`).locator("xpath=following-sibling::*[1] | parent::*/following-sibling::*[1]/text()");
      try {
        const parent = content.locator("p", { has: this.page.locator(`text=${label}`) });
        const text = await parent.textContent({ timeout: 2000 });
        values[label.toLowerCase()] = text?.replace(label, "").trim() ?? "";
      } catch {
        values[label.toLowerCase()] = "";
      }
    }
    return values;
  }

  /** Open the link doctor modal. */
  async openLinkDoctorModal(): Promise<void> {
    await this.page.getByRole("button", { name: "Link doctor" }).click();
    await expect(this.page.getByRole("dialog")).toBeVisible();
  }

  /** Fill link doctor form and submit. */
  async linkDoctor(doctorName: string, relationshipType: string): Promise<void> {
    const dialog = this.page.getByRole("dialog");
    // Find the option that contains the doctor name and select it
    const doctorSelect = dialog.getByLabel("Doctor");
    const options = await doctorSelect.locator("option").allTextContents();
    const matchingOption = options.find((opt) => opt.includes(doctorName));
    if (matchingOption) {
      await doctorSelect.selectOption({ label: matchingOption });
    }
    await dialog.getByLabel("Relationship type").selectOption(relationshipType);
    await dialog.getByRole("button", { name: "Link doctor" }).click();
    await this.page.waitForTimeout(500);
  }

  /** End a doctor relationship (from patient detail doctors card). */
  async endDoctorRelationship(relationshipType: string): Promise<void> {
    const doctorsCard = this.page.locator("text=Doctors").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
    const row = doctorsCard.locator("li").filter({ hasText: relationshipType });
    await row.getByRole("button", { name: "End" }).click();
    await this.page.waitForTimeout(500);
  }

  /** Get the log trail entries from the patient detail page. */
  async getLogTrailEntries(): Promise<string[]> {
    const card = this.page.locator("text=Log trail").locator("xpath=ancestor::*[contains(@class, 'card')]").first();
    await card.waitFor({ state: "visible" });
    const entries = card.locator("li, [class*='entry']");
    const count = await entries.count();
    const texts: string[] = [];
    for (let i = 0; i < count; i++) {
      const text = await entries.nth(i).textContent();
      if (text) texts.push(text.trim());
    }
    return texts;
  }
}

/**
 * Unique ID generator for test data isolation.
 */
export function uniqueId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Generate test user data with unique email.
 */
export function testDoctor(prefix = "test"): TestUser {
  const id = uniqueId();
  return {
    email: `${prefix}.doctor.${id}@example.test`,
    password: "TestPass1234!",
    firstName: "Test",
    lastName: `Doctor${id.slice(0, 6)}`,
    accountType: "doctor",
    licenseNumber: `LIC-${id}`,
  };
}

export function testStaff(prefix = "test"): TestUser {
  const id = uniqueId();
  return {
    email: `${prefix}.staff.${id}@example.test`,
    password: "TestPass1234!",
    firstName: "Test",
    lastName: `Staff${id.slice(0, 6)}`,
    accountType: "staff",
  };
}

/**
 * Extended test fixture with API helper and page helpers.
 */
export const test = base.extend<{
  api: ApiHelper;
  helpers: TestHelpers;
}>({
  api: async ({}, use) => {
    const api = new ApiHelper();
    await use(api);
  },
  helpers: async ({ page }, use) => {
    const helpers = new TestHelpers(page);
    await use(helpers);
  },
});

export { expect };
