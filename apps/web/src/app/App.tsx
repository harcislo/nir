import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthGate } from "../features/auth/AuthGate";
import { AdminGate } from "../features/auth/AdminGate";
import { GroupsPage } from "../pages/GroupsPage";
import { LoginPage } from "../pages/LoginPage";
import { MeasurementsPage } from "../pages/MeasurementsPage";
import { RegistrationPage } from "../pages/RegistrationPage";
import { UsersPage } from "../pages/UsersPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registration" element={<RegistrationPage />} />
        <Route
          path="/measurements"
          element={
            <AuthGate>
              <MeasurementsPage />
            </AuthGate>
          }
        />
        <Route path="/admin/users" element={<AuthGate><AdminGate><UsersPage /></AdminGate></AuthGate>} />
        <Route path="/admin/groups" element={<AuthGate><AdminGate><GroupsPage /></AdminGate></AuthGate>} />
        <Route path="*" element={<Navigate to="/measurements" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
