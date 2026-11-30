import { z } from "zod";

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value === "" ? null : value));

const membershipSchema = z.object({
  groupId: z.uuid(),
  isOwner: z.boolean().default(false),
});

const membershipsSchema = z.array(membershipSchema).max(100).superRefine((memberships, context) => {
  const ids = new Set<string>();
  memberships.forEach((membership, index) => {
    if (ids.has(membership.groupId)) {
      context.addIssue({
        code: "custom",
        message: "Группа указана несколько раз",
        path: [index, "groupId"],
      });
    }
    ids.add(membership.groupId);
  });
});

export const userIdParameterSchema = z.object({ id: z.uuid() });

export const userListQuerySchema = z.object({
  query: z.string().trim().max(255).optional(),
  role: z.enum(["ADMIN", "OPERATOR", "USER"]).optional(),
  status: z.enum(["ACTIVE", "BLOCKED"]).optional(),
});

export const userCreateSchema = z.object({
  fullName: z.string().trim().min(1).max(255),
  organization: nullableText(255),
  position: nullableText(255),
  phone: nullableText(50),
  email: z.string().trim().email().max(255).nullable().optional().or(z.literal("")),
  login: z.string().trim().min(3).max(100).regex(/^[a-zA-Z0-9._@-]+$/),
  password: z.string().min(8).max(200),
  role: z.enum(["OPERATOR", "USER"]),
  status: z.enum(["ACTIVE", "BLOCKED"]).default("ACTIVE"),
  memberships: membershipsSchema.min(1, "Выберите хотя бы одну группу").prefault([]),
});

export const userUpdateSchema = z
  .object({
    fullName: z.string().trim().min(1).max(255).optional(),
    organization: nullableText(255),
    position: nullableText(255),
    phone: nullableText(50),
    email: z.string().trim().email().max(255).nullable().optional().or(z.literal("")),
    login: z.string().trim().min(3).max(100).regex(/^[a-zA-Z0-9._@-]+$/).optional(),
    password: z.string().min(8).max(200).optional(),
    role: z.enum(["OPERATOR", "USER"]).optional(),
    status: z.enum(["ACTIVE", "BLOCKED"]).optional(),
    memberships: membershipsSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Нужно передать хотя бы одно поле");

export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
export type UserMembershipInput = z.infer<typeof membershipSchema>;

