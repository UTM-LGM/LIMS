// Shapes from docs/sharedContract.md §5 and §7. Keep in step with the contract.

export type UserType = 'Customer' | 'Staff';

export type RoleName = 'Customer' | 'Admin' | 'Operator' | 'Supervisor' | 'Signatory' | 'SystemManager';

export interface UnitDto {
  id: number;
  code: string;
  name: string;
}

export interface CustomerProfile {
  myLesenId: string | null;
  company: string;
  addressLine1: string;
  addressLine2: string | null;
  postcode: string;
  city: string;
  state: string;
  countryIso: string;
  dialCode: string;
  contactNumber: string;
}

export interface MeResponse {
  id: string;
  /** Shown in the portal header as the user ID. */
  userName: string;
  email: string;
  firstName: string;
  lastName: string;
  userType: UserType;
  roles: RoleName[];
  units: UnitDto[];
  mustChangePassword: boolean;
  isOverseas: boolean;
  profile: CustomerProfile | null;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  mustChangePassword: boolean;
  user: MeResponse;
}

export interface CustomerLoginRequest {
  email: string;
  password: string;
  recaptchaToken: string;
  rememberMe: boolean;
}

export interface StaffLoginRequest {
  /** LGM email or staff ID. */
  login: string;
  password: string;
  rememberMe: boolean;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  countryIso: string;
  dialCode: string;
  contactNumber: string;
  company: string;
  addressLine1: string;
  addressLine2: string | null;
  postcode: string;
  city: string;
  state: string;
  myLesenId: string | null;
}

export interface RegisterResponse {
  userId: string;
  email: string;
  verificationEmailSent: boolean;
}

/** Company details from MyLesen (docs/sharedContract.md §7 MyLesenRecord). No contact person, email or phone. */
export interface MyLesenRecord {
  /** Licence number as MyLesen stores it, e.g. U/06/12750. */
  myLesenId: string;
  company: string;
  addressLine1: string;
  addressLine2: string | null;
  /** 5 digits, or "" when none was found in the address. */
  postcode: string;
  city: string;
  /** Malaysian state name (e.g. "Pulau Pinang"), or "". */
  state: string;
  countryIso: string;
  /** The address exactly as MyLesen returned it; the other fields are the backend's split of it. */
  fullAddress: string;
}
