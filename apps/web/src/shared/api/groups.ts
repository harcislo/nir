import type { Group, GroupDetail } from "../../types";
import { apiFetch } from "./client";

export async function listGroups(input: { query?: string; status?: Group["status"] } = {}) {
  const parameters = new URLSearchParams();
  if (input.query) parameters.set("query", input.query);
  if (input.status) parameters.set("status", input.status);
  return apiFetch<{ data: Group[] }>(`/api/groups?${parameters.toString()}`);
}

export async function getGroup(id: string) {
  return apiFetch<{ data: GroupDetail }>(`/api/groups/${id}`);
}

export async function createGroup(input: { name: string; description: string | null; status: Group["status"] }) {
  return apiFetch<{ data: Group }>("/api/groups", { method: "POST", body: JSON.stringify(input) });
}

export async function updateGroup(id: string, input: { name: string; description: string | null; status: Group["status"] }) {
  return apiFetch<{ data: Group }>(`/api/groups/${id}`, { method: "PATCH", body: JSON.stringify(input) });
}

export async function addGroupMember(groupId: string, userId: string, isOwner: boolean) {
  return apiFetch(`/api/groups/${groupId}/members`, {
    method: "POST",
    body: JSON.stringify({ userId, isOwner }),
  });
}

export async function updateGroupMember(groupId: string, userId: string, isOwner: boolean) {
  return apiFetch(`/api/groups/${groupId}/members/${userId}`, {
    method: "PATCH",
    body: JSON.stringify({ isOwner }),
  });
}

export async function removeGroupMember(groupId: string, userId: string) {
  return apiFetch<void>(`/api/groups/${groupId}/members/${userId}`, { method: "DELETE" });
}

