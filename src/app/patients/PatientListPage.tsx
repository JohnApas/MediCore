import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Mars, Pencil, Venus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActivePractice } from "@/hooks/use-active-practice";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { cn } from "@/lib/utils";
import { usePracticeStore } from "@/stores/practice-store";
import type { PatientListItem } from "@/types/patient";
import { apiRequest } from "@/utilities/api-client";
import { PatientDemographicsEditModal } from "./PatientDemographicsEditModal";
import { RegisterPatientDialog } from "./RegisterPatientDialog";

const PAGE_SIZE = 25;
const ADDRESS_PREVIEW_LENGTH = 20;

type PatientsPage = { patients: PatientListItem[]; total: number; limit: number; offset: number };

function formatListName(p: PatientListItem) {
  const given = [p.firstName, p.middleName].filter(Boolean).join(" ");
  return `${p.lastName}, ${given}`;
}

function formatAddress(p: PatientListItem) {
  return [p.addressLine1, p.cityMunicipality, p.province].filter(Boolean).join(", ");
}

function formatShortAddress(p: PatientListItem) {
  const address = formatAddress(p);
  return address.length > ADDRESS_PREVIEW_LENGTH
    ? `${address.slice(0, ADDRESS_PREVIEW_LENGTH).trimEnd()}…`
    : address;
}

function GenderIcon({ gender }: { gender: string | null }) {
  if (gender === "male") return <Mars className="size-4 shrink-0 text-medicore-blue" aria-label="Male" />;
  if (gender === "female") return <Venus className="size-4 shrink-0 text-pink-500" aria-label="Female" />;
  return null;
}

export function PatientListPage() {
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { readOnly } = useActivePractice();
  const [registering, setRegistering] = useState(false);
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "";
  const recent = params.get("recent") === "1";

  const listScrollRef = useRef<HTMLUListElement>(null);
  const listSentinelRef = useRef<HTMLDivElement>(null);

  const patientsQuery = useInfiniteQuery({
    queryKey: ["patients", practiceId, q, status, recent],
    enabled: Boolean(practiceId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const search = new URLSearchParams();
      if (q) search.set("q", q);
      if (status) search.set("status", status);
      if (recent) search.set("recent", "1");
      search.set("limit", String(PAGE_SIZE));
      search.set("offset", String(pageParam));
      return apiRequest<PatientsPage>(
        `/api/v1/practices/${practiceId}/patients?${search.toString()}`,
      );
    },
    getNextPageParam: (lastPage) => {
      const nextOffset = lastPage.offset + lastPage.patients.length;
      return nextOffset < lastPage.total ? nextOffset : undefined;
    },
  });

  const patients = patientsQuery.data?.pages.flatMap((page) => page.patients) ?? [];
  const total = patientsQuery.data?.pages[0]?.total ?? 0;

  useInfiniteScroll({
    sentinelRef: listSentinelRef,
    hasNextPage: patientsQuery.hasNextPage,
    isFetchingNextPage: patientsQuery.isFetchingNextPage,
    fetchNextPage: patientsQuery.fetchNextPage,
  });

  function updateParams(next: { q?: string; status?: string; recent?: boolean }) {
    const updated = new URLSearchParams(params);
    const query = next.q ?? q;
    const nextStatus = next.status ?? status;
    const nextRecent = next.recent ?? recent;
    if (query) updated.set("q", query);
    else updated.delete("q");
    if (nextStatus) updated.set("status", nextStatus);
    else updated.delete("status");
    if (nextRecent) updated.set("recent", "1");
    else updated.delete("recent");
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

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Patient directory</h1>
        </div>
        {!readOnly && (
          <Button type="button" onClick={() => setRegistering(true)}>
            Register patient
          </Button>
        )}
      </div>
      {registering && <RegisterPatientDialog practiceId={practiceId} onClose={() => setRegistering(false)} />}
      {editingPatientId && (
        <PatientDemographicsEditModal
          patientId={editingPatientId}
          practiceId={practiceId}
          onClose={() => setEditingPatientId(null)}
        />
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="patient-search">Search</Label>
          <Input
            id="patient-search"
            value={q}
            onChange={(event) => updateParams({ q: event.target.value })}
            placeholder="Name, patient number, or mobile"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="patient-status">Status</Label>
          <select
            id="patient-status"
            value={status}
            onChange={(event) => updateParams({ status: event.target.value })}
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={recent}
              onChange={(event) => updateParams({ recent: event.target.checked })}
            />
            Last 30 days
          </label>
        </div>
      </div>

      {patientsQuery.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {patientsQuery.isError && <p className="text-sm text-medicore-blue">Could not load patients.</p>}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Patients</CardTitle>
          {total > 0 && (
            <span className="text-sm text-muted-foreground">
              {patients.length} of {total}
            </span>
          )}
        </CardHeader>
        <CardContent>
          <ul ref={listScrollRef} className="divide-y divide-border text-sm">
            {patients.map((p) => (
              <li key={p.patientId} className="-mx-3 flex items-center gap-2 rounded-md px-3 py-3 transition-colors hover:bg-medicore-teal/5">
                <Link
                  to={`/app/patients/${p.patientId}`}
                  className="min-w-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medicore-cyan"
                >
                  <p className="flex items-center gap-1.5 font-medium text-medicore-navy">
                    {formatListName(p)}
                    <GenderIcon gender={p.gender} />
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                    {formatShortAddress(p) && <span title={formatAddress(p)}>{formatShortAddress(p)}</span>}
                    {p.mobileNumber && <span>{p.mobileNumber}</span>}
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs capitalize",
                        p.patientStatus === "inactive"
                          ? "bg-medicore-red text-medicore-white"
                          : "bg-accent text-accent-foreground",
                      )}
                    >
                      {p.patientStatus}
                    </span>
                  </p>
                </Link>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setEditingPatientId(p.patientId)}
                    className="shrink-0 rounded-md p-2 text-muted-foreground transition-colors hover:bg-medicore-teal/10 hover:text-medicore-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medicore-cyan"
                    aria-label={`Edit ${formatListName(p)}`}
                  >
                    <Pencil className="size-4" />
                  </button>
                )}
              </li>
            ))}
            <div ref={listSentinelRef} />
          </ul>
          {!patientsQuery.isLoading && patients.length === 0 && (
            <p className="py-6 text-center text-muted-foreground">No patients match these filters.</p>
          )}
          {patientsQuery.isFetchingNextPage && (
            <p className="py-4 text-center text-sm text-muted-foreground">Loading more…</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
