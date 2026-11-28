import { useMe } from "@/hooks/use-me";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AccountSettingsPage() {
  const { data: me, isLoading } = useMe();

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  if (!me) return null;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">Account</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">Name</span>
            <br />
            {me.user.person.firstName} {me.user.person.lastName}
          </p>
          <p>
            <span className="text-muted-foreground">Email</span>
            <br />
            {me.user.email}
          </p>
          {me.user.doctorProfile && (
            <p>
              <span className="text-muted-foreground">License</span>
              <br />
              {me.user.doctorProfile.licenseNumber}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}