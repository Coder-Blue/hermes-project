export type AuthPrincipal = {
  uid: string;
  email: string | null;
  phoneNumber: string | null;
  signInProvider: string;
};

export type TokenVerifier = {
  verifyIdToken(idToken: string): Promise<AuthPrincipal | null>;
};
