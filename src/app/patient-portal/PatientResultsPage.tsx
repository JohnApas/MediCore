import { Card, CardContent } from "@/components/ui/card";

export function PatientResultsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Results</h1>
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Your laboratory and imaging results will appear here soon.
        </CardContent>
      </Card>
    </div>
  );
}
