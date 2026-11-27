import { z } from "zod";

export const groupIdParameterSchema = z.object({ id: z.uuid() });
export const groupMemberParameterSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
});

export const groupListQuerySchema = z.object({
  query: z.string().trim().max(255).optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});

export const groupCreateSchema = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(2000).nullable().optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).default("ACTIVE"),
});

export const groupUpdateSchema = groupCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "Нужно передать хотя бы одно поле",
);

export const groupMemberCreateSchema = z.object({
  userId: z.uuid(),
  isOwner: z.boolean().default(false),
});

export const groupMemberUpdateSchema = z.object({ isOwner: z.boolean() });

export type GroupCreateInput = z.infer<typeof groupCreateSchema>;
export type GroupUpdateInput = z.infer<typeof groupUpdateSchema>;
export type GroupListQuery = z.infer<typeof groupListQuerySchema>;

