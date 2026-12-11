export interface User {
  id: string;
  login: string;
  fullName: string;
  role: "ADMIN" | "OPERATOR" | "USER";
  status: "ACTIVE" | "BLOCKED";
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
  memberCount: number;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GroupMember {
  id: string;
  fullName: string;
  login: string;
  role: User["role"];
  status: User["status"];
  isOwner: boolean;
}

export interface GroupDetail extends Group {
  members: GroupMember[];
}

export interface UserMembership {
  groupId: string;
  groupName: string;
  groupStatus: Group["status"];
  isOwner: boolean;
}

export interface ManagedUser extends User {
  organization: string | null;
  position: string | null;
  phone: string | null;
  email: string | null;
  memberships: UserMembership[];
  createdAt: string;
  updatedAt: string;
}

export interface MeasurementFile {
  id: string;
  originalName: string;
  size: number;
  createdAt?: string;
}

export interface Measurement {
  id: string;
  sampleName: string;
  sampleNumber: string;
  organization: string | null;
  customer: string | null;
  mode1: string | null;
  mode2: string | null;
  mode3: string | null;
  mode4: string | null;
  mode5: string | null;
  mode6: string | null;
  measurementDate: string;
  measurementTime: string | null;
  isReference: boolean;
  isRepair: boolean;
  group: { id: string; name: string };
  creator: { id: string; fullName: string };
  operator: { id: string; fullName: string | null } | null;
  permissions: { canEdit: boolean; canDelete: boolean; canManageFile: boolean };
  file: MeasurementFile | null;
  createdAt: string;
  updatedAt: string;
}

export interface MeasurementInput {
  groupId: string;
  operatorId: string | null;
  sampleName: string;
  sampleNumber: string;
  organization: string | null;
  customer: string | null;
  mode1: string | null;
  mode2: string | null;
  mode3: string | null;
  mode4: string | null;
  mode5: string | null;
  mode6: string | null;
  measurementDate: string;
  measurementTime: string | null;
  isReference: boolean;
  isRepair: boolean;
}

export interface MeasurementFilters {
  groupId: string;
  dateFrom: string;
  dateTo: string;
  sampleName: string;
  sampleNumber: string;
  organization: string;
  customer: string;
  mode1: string;
  mode2: string;
  mode3: string;
  mode4: string;
  mode5: string;
  mode6: string;
  isReference: "" | "true" | "false";
  isRepair: "" | "true" | "false";
  hasFile: "" | "true" | "false";
}

export interface PaginatedMeasurements {
  data: Measurement[];
  pagination: {
    page: number;
    pageSize: 20 | 50 | 100;
    total: number;
    totalPages: number;
  };
}

export type PanelState =
  | { mode: "create" }
  | { mode: "view" | "edit"; measurementId: string }
  | null;
