import type { UserRecord } from "../domain/user.js";

export type UserRepository = {
  findById(id: string): Promise<UserRecord | null>;
  findByIds(ids: readonly string[]): Promise<UserRecord[]>;
  save(user: UserRecord): Promise<void>;
};

export function createInMemoryUserRepository(
  initialUsers: readonly UserRecord[] = [],
): UserRepository {
  const store = new Map<string, UserRecord>(initialUsers.map((user) => [user.id, { ...user }]));

  return {
    async findById(id: string): Promise<UserRecord | null> {
      const found = store.get(id);

      return found === undefined ? null : { ...found };
    },

    async findByIds(ids: readonly string[]): Promise<UserRecord[]> {
      const uniqueIds = [...new Set(ids)];

      return uniqueIds.flatMap((id) => {
        const user = store.get(id);

        return user === undefined ? [] : [{ ...user }];
      });
    },

    async save(user: UserRecord): Promise<void> {
      store.set(user.id, { ...user });
    },
  };
}
