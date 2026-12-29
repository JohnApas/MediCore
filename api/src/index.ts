import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { getDb } from "./db/client.js";
import { loadEnv } from "./env.js";
import { jsonError } from "./lib/errors.js";
import type { AuthBindings } from "./middleware/auth.js";
import { approvalsRoutes } from "./routes/approvals.js";
import { auditLogsRoutes } from "./routes/audit.js";
import { authRoutes } from "./routes/auth.js";
import { clinicalRecordsRoutes } from "./routes/clinical-records.js";
import { demographicsRoutes } from "./routes/demographics.js";
import { icd10Routes } from "./routes/icd10.js";
import { medicalHistoryRoutes } from "./routes/medical-history.js";
import { patientActivityRoutes } from "./routes/patient-activity.js";
import { patientRoutes } from "./routes/patients.js";
import { practiceActivityRoutes } from "./routes/practice-activity.js";
import { profileActivityRoutes } from "./routes/profile-activity.js";
import { practiceRoutes } from "./routes/practices.js";
import { relationshipRoutes } from "./routes/relationships.js";
import { staffRoutes } from "./routes/staff.js";

const env = loadEnv();
const db = getDb(env.DATABASE_URL);

const app = new Hono<AuthBindings>();

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
);

app.use("*", async (c, next) => {
  c.set("db", db);
  c.set("env", env);
  await next();
});

app.onError((err, c) => jsonError(c, err));

app.get("/health", (c) => c.json({ data: { ok: true } }));

const v1 = new Hono<AuthBindings>();
v1.route("/auth", authRoutes());
v1.route("/practices", practiceRoutes());
v1.route("/", staffRoutes());
v1.route("/", patientRoutes());
v1.route("/", relationshipRoutes());
v1.route("/", demographicsRoutes());
v1.route("/", approvalsRoutes());
v1.route("/", icd10Routes());
v1.route("/", medicalHistoryRoutes());
v1.route("/", clinicalRecordsRoutes());
v1.route("/", auditLogsRoutes());
v1.route("/", practiceActivityRoutes());
v1.route("/", profileActivityRoutes());
v1.route("/", patientActivityRoutes());

app.route("/api/v1", v1);

serve({ fetch: app.fetch, port: env.API_PORT }, (info) => {
  console.log(`MEDICORE API listening on http://localhost:${info.port}`);
});