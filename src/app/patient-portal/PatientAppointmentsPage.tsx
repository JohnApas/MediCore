import { Card, CardContent } from "@/components/ui/card";

export function PatientAppointmentsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Appointments</h1>
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Your appointments will appear here soon.
        </CardContent>
      </Card>
    </div>
  );
}
