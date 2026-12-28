import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActivePractice } from "@/hooks/use-active-practice";
import { usePracticeStore } from "@/stores/practice-store";
import type { PatientListItem } from "@/types/patient";
import { apiRequest } from "@/utilities/api-client";
import { RegisterPatientDialog } from "./RegisterPatientDialog";

const PAGE_SIZE = 25;

export function PatientListPage() {
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { readOnly } = useActivePractice();
  const [registering, setRegistering] = useState(false);
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "";
  const recent = params.get("recent") === "1";
  const page = Math.max(Number.parseInt(params.get("page") ?? "1", 10) || 1, 1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["patients", practiceId, q, status, recent, page],
    enabled: Boolean(practiceId),
    queryFn: () => {
      const search = new URLSearchParams();
      if (q) search.set("q", q);
      if (status) search.set("status", status);
      if (recent) search.set("recent", "1");
      search.set("limit", String(PAGE_SIZE));
      search.set("offset", String((page - 1) * PAGE_SIZE));
      return apiRequest<{ patients: PatientListItem[]; total: number }>(
        `/api/v1/practices/${practiceId}/patients?${search.toString()}`,
      );
    },
  });

  function updateParams(next: { q?: string; status?: string; recent?: boolean; page?: number }) {
    const updated = new URLSearchParams(params);
    const query = next.q ?? q;
    const nextStatus = next.status ?? status;
    const nextRecent = next.recent ?? recent;
    const nextPage = next.page ?? 1;
    if (query) updated.set("q", query);
    else updated.delete("q");
    if (nextStatus) updated.set("status", nextStatus);
    else updated.delete("status");
    if (nextRecent) updated.set("recent", "1");
    else updated.delete("recent");
    if (nextPage > 1) updated.set("page", String(nextPage));
    else updated.delete("page");
    setParams(updated);
  }

  if (!practiceId) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Select a practice from the header to view patients.
        </CardContent>
      </Card>
    );
  }

  const total = data?.total ?? 0;
  const pageCount = Math.max(Math.ceil(total / PAGE_SIZE), 1);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Patient directory</h1>
          <p className="text-sm text-muted-foreground">Scoped to your active practice.</p>
        </div>
        {!readOnly && (
          <Button type="button" onClick={() => setRegistering(true)}>
            Register patient
          </Button>
        )}
      </div>
      {registering && <RegisterPatientDialog practiceId={practiceId} onClose={() => setRegistering(false)} />}

      <form
        className="grid gap-4 md:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          updateParams({
            q: String(form.get("q") ?? "").trim(),
            status: String(form.get("status") ?? ""),
            recent: form.get("recent") === "on",
          });
        }}
      >
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="patient-search">Search</Label>
          <Input
            id="patient-search"
            name="q"
            defaultValue={q}
            placeholder="Name, patient number, or mobile"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="patient-status">Status</Label>
          <select
            id="patient-status"
            name="status"
            defaultValue={status}
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="flex items-end gap-3">
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input type="checkbox" name="recent" defaultChecked={recent} />
            Last 30 days
          </label>
          <Button type="submit">Filter</Button>
        </div>
      </form>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isError && <p className="text-sm text-medicore-blue">Could not load patients.</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Patients</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border text-sm">
            {(data?.patients ?? []).map((p) => (
              <li key={p.patientId}>
                <Link
                  to={`/app/patients/${p.patientId}`}
                  className="-mx-3 block rounded-md px-3 py-3 transition-colors hover:bg-medicore-teal/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medicore-cyan"
                >
                  <p className="font-medium text-medicore-navy">
                    {p.firstName} {p.lastName}
                  </p>
                  <p className="text-muted-foreground">
                    {p.patientNumber}
                    {p.dateOfBirth ? ` · DOB ${p.dateOfBirth}` : ""}
                    {p.mobileNumber ? ` · ${p.mobileNumber}` : ""}
                    {` · ${p.patientStatus}`}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          {!isLoading && (data?.patients.length ?? 0) === 0 && (
            <p className="py-6 text-center text-muted-foreground">No patients match these filters.</p>
          )}
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between pt-4 text-sm">
              <span className="text-muted-foreground">
                Page {page} of {pageCount}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => updateParams({ q, status, recent, page: page - 1 })}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={page >= pageCount}
                  onClick={() => updateParams({ q, status, recent, page: page + 1 })}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
