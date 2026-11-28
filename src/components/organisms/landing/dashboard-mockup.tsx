import { Calendar, FileText, List } from "lucide-react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { BaseTable } from "@/components/molecules/base-table";
import type { ColumnDef } from "@tanstack/react-table";

type Appointment = {
  time: string;
  name: string;
  type: string;
  accent: "teal" | "cyan" | "blue";
};

const appointments: Appointment[] = [
  { time: "09:30 AM", name: "Maria Santos", type: "Follow-up", accent: "teal" },
  { time: "11:00 AM", name: "Ana Reyes", type: "Consultation", accent: "cyan" },
  { time: "02:15 PM", name: "Carlos Perez", type: "Review", accent: "blue" },
];

const accentClass: Record<Appointment["accent"], string> = {
  teal: "bg-medicore-teal",
  cyan: "bg-medicore-cyan",
  blue: "bg-medicore-blue",
};

const columns: ColumnDef<Appointment, unknown>[] = [
  { accessorKey: "time", header: "Time" },
  {
    accessorKey: "name",
    header: "Patient",
    cell: ({ row }) => (
      <div>
        <motion.div className="font-semibold">{row.original.name}</motion.div>
        <motion.div className="text-xs text-muted-foreground">{row.original.type}</motion.div>
      </div>
    ),
  },
  {
    id: "status",
    header: "",
    cell: ({ row }) => (
      <span className={`inline-block size-2 rounded-full ${accentClass[row.original.accent]}`} />
    ),
  },
];

export function DashboardMockup() {
  return (
    <motion.div
      className="relative px-2 py-6"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <motion.aside
        className="absolute left-0 top-[28%] z-10 flex max-w-44 gap-2.5 rounded-md border border-border bg-medicore-white p-3 text-xs shadow-[0_4px_24px_color-mix(in_srgb,var(--color-medicore-navy)_8%,transparent)]"
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Calendar className="size-[18px] shrink-0 text-medicore-teal" />
        <div>
          <strong className="block text-medicore-navy">Appointments</strong>
          <p className="text-muted-foreground">Organized in one place</p>
        </div>
      </motion.aside>

      <Card className="relative z-[1] p-5 shadow-[0_12px_40px_color-mix(in_srgb,var(--color-medicore-navy)_12%,transparent)]">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="font-semibold text-medicore-navy">Good morning, Doctor.</p>
            <p className="text-sm text-muted-foreground">Thursday overview</p>
          </div>
          <span className="rounded-full bg-[color-mix(in_srgb,var(--color-medicore-teal)_14%,white)] px-2.5 py-1 text-[0.7rem] font-semibold text-medicore-teal">
            Clinic dashboard
          </span>
        </div>
        <div className="mb-5 grid grid-cols-2 gap-3">
          {[
            { label: "Total patients", value: "2,840" },
            { label: "Appointments", value: "24" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-md border border-border bg-[color-mix(in_srgb,var(--color-medicore-navy)_4%,white)] p-3.5"
            >
              <span className="block text-xs text-muted-foreground">{stat.label}</span>
              <span className="text-2xl font-bold text-medicore-navy">{stat.value}</span>
            </div>
          ))}
        </div>
        <motion.div
          className="mb-3 flex items-center gap-2 text-sm font-semibold text-medicore-navy"
        >
          <List className="size-4 text-medicore-cyan" />
          Upcoming appointments
        </motion.div>
        <BaseTable data={appointments} columns={columns} className="border-0" />
      </Card>

      <motion.aside
        className="absolute bottom-[12%] right-0 z-10 flex max-w-44 gap-2.5 rounded-md border border-border bg-medicore-white p-3 text-xs shadow-[0_4px_24px_color-mix(in_srgb,var(--color-medicore-navy)_8%,transparent)]"
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.25 }}
      >
        <FileText className="size-[18px] shrink-0 text-medicore-teal" />
        <div>
          <strong className="block text-medicore-navy">Patient records</strong>
          <p className="text-muted-foreground">Structured and accessible</p>
        </div>
      </motion.aside>
    </motion.div>
  );
}