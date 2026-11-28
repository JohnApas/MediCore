export type MeResponse = {
  user: {
    id: string;
    email: string;
    accountStatus: string;
    emailVerifiedAt: string | null;
    person: {
      firstName: string;
      middleName: string | null;
      lastName: string;
    };
    doctorProfile: {
      id: string;
      licenseNumber: string;
    } | null;
  };
  practiceIds: string[];
  staffMemberships: Array<{
    id: string;
    practiceId: string;
    role: string;
    status: string;
  }>;
};