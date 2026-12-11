import type { UserRepository } from "../repositories/user-repository.js";

export type EligibilityFailure = "ACCOUNT_SUSPENDED" | "AGE_VERIFICATION_REQUIRED";

export async function resolveEligibleUser(
  users: UserRepository,
  uid: string,
): Promise<EligibilityFailure | null> {
  const user = await users.findById(uid);

  if (user?.isSuspended) {
    return "ACCOUNT_SUSPENDED";
  }

  if (user === null || user.birthDate === null) {
    return "AGE_VERIFICATION_REQUIRED";
  }

  return null;
}
