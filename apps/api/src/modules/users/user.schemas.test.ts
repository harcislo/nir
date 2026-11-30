import { describe, expect, it } from "vitest";
import { userCreateSchema, userUpdateSchema } from "./user.schemas.js";

describe("user schemas", () => {
  const validUser = {
    fullName: "Иван Иванов",
    login: "ivanov",
    password: "temporary-password",
    role: "OPERATOR" as const,
    status: "ACTIVE" as const,
    memberships: [
      { groupId: "11111111-1111-4111-8111-111111111111", isOwner: true },
      { groupId: "22222222-2222-4222-8222-222222222222", isOwner: false },
    ],
  };

  it("accepts several memberships and ownerships", () => {
    expect(userCreateSchema.parse(validUser).memberships).toHaveLength(2);
  });

  it.each([{ memberships: undefined }, { memberships: [] }])("requires a group when creating a user (%j)", ({ memberships }) => {
    const result = userCreateSchema.safeParse({ ...validUser, memberships });
    expect(result.error?.issues).toContainEqual(expect.objectContaining({
      path: ["memberships"],
      message: "Выберите хотя бы одну группу",
    }));
  });

  it("does not allow creating a second administrator", () => {
    expect(() => userCreateSchema.parse({ ...validUser, role: "ADMIN" })).toThrow();
  });

  it("rejects duplicate group memberships", () => {
    expect(() => userCreateSchema.parse({
      ...validUser,
      memberships: [validUser.memberships[0], validUser.memberships[0]],
    })).toThrow();
  });

  it("allows a password reset without replacing memberships", () => {
    expect(userUpdateSchema.parse({ password: "another-password" })).toEqual({
      password: "another-password",
    });
  });
});

