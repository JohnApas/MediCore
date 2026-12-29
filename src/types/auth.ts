export type MeResponse = {
  user: {
    id: string;
    email: string;
    accountType: "patient" | "doctor" | "staff";
    accountStatus: string;
    emailVerifiedAt: string | null;
    person: {
      firstName: string;
      middleName: string | null;
      lastName: string;
      dateOfBirth: string | null;
      gender: string | null;
    };
    licenseNumber: string | null;
    hasProfilePhoto: boolean;
    profilePhotoVersion: string | null;
    doctorProfile: {
      id: string;
      licenseNumber: string;
    } | null;
  };
  practiceIds: string[];
  staffMemberships: Array<{
    id: string;
    practiceId: string;
    roles: string[];
    status: string;
  }>;
};