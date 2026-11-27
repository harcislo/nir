import type { PropsWithChildren } from "react";
import { Navigate } from "react-router";
import { useCurrentUser } from "./use-auth";

export function AdminGate({ children }: PropsWithChildren) {
  const currentUser = useCurrentUser();
  return currentUser.data?.data.role === "ADMIN" ? children : <Navigate to="/measurements" replace />;
}
