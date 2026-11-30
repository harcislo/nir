import type { ManagedUser, User } from "../../types";
import { apiFetch } from "./client";

export interface ManagedUserInput {
  fullName: string;
  organization: string | null;
  position: string | null;
  phone: string | null;
  email: string | null;
  login: string;
  password?: string;
  role: Exclude<User["role"], "ADMIN">;
  status: User["status"];
  memberships: { groupId: string; isOwner: boolean }[];
}

export async function listUsers() {
  return apiFetch<{ data: ManagedUser[] }>("/api/users");
}

export async function getUser(id: string) {
  return apiFetch<{ data: ManagedUser }>(`/api/users/${id}`);
}

export async function createUser(input: ManagedUserInput & { password: string }) {
  return apiFetch<{ data: ManagedUser }>("/api/users", { method: "POST", body: JSON.stringify(input) });
}

export async function updateUser(id: string, input: ManagedUserInput) {
  return apiFetch<{ data: ManagedUser }>(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(input) });
}

export async function deleteUser(id: string) {
  return apiFetch<void>(`/api/users/${id}`, { method: "DELETE" });
}
