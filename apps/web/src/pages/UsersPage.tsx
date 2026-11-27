import AddIcon from "@mui/icons-material/Add";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, IconButton, MenuItem, Paper, Switch, TextField, Tooltip, Typography,
} from "@mui/material";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useMemo, useState } from "react";
import { ApiError } from "../shared/api/client";
import { listGroups } from "../shared/api/groups";
import { createUser, listUsers, updateUser, type ManagedUserInput } from "../shared/api/users";
import { PortalHeader } from "../shared/ui/PortalHeader";
import type { ManagedUser } from "../types";
import styles from "./AdminPages.module.css";

type UserDraft = ManagedUserInput & { password: string };
const emptyDraft: UserDraft = {
  fullName: "", organization: null, position: null, phone: null, email: null,
  login: "", password: "", role: "USER", status: "ACTIVE", memberships: [],
};

function toDraft(user: ManagedUser): UserDraft {
  return {
    fullName: user.fullName, organization: user.organization, position: user.position,
    phone: user.phone, email: user.email, login: user.login, password: "",
    role: user.role === "ADMIN" ? "USER" : user.role, status: user.status,
    memberships: user.memberships.map(({ groupId, isOwner }) => ({ groupId, isOwner })),
  };
}

export function UsersPage() {
  const queryClient = useQueryClient();
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: listUsers });
  const groupsQuery = useQuery({ queryKey: ["groups", "admin"], queryFn: () => listGroups() });
  const [editing, setEditing] = useState<ManagedUser | "create" | null>(null);
  const [draft, setDraft] = useState<UserDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      if (editing === "create") return createUser({ ...draft, password: draft.password });
      const { password, ...fields } = draft;
      return updateUser((editing as ManagedUser).id, password ? { ...fields, password } : fields);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      setEditing(null);
    },
    onError: (saveError) => setError(saveError instanceof ApiError ? saveError.message : "Не удалось сохранить пользователя"),
  });

  const openCreate = () => { setDraft(emptyDraft); setError(null); setEditing("create"); };
  const openEdit = (user: ManagedUser) => { setDraft(toDraft(user)); setError(null); setEditing(user); };
  const updateText = (field: keyof UserDraft, value: string) => setDraft((current) => ({ ...current, [field]: value || null }));
  const toggleMembership = (groupId: string, checked: boolean) => setDraft((current) => ({
    ...current,
    memberships: checked
      ? [...current.memberships, { groupId, isOwner: false }]
      : current.memberships.filter((membership) => membership.groupId !== groupId),
  }));
  const toggleOwner = (groupId: string, isOwner: boolean) => setDraft((current) => ({
    ...current,
    memberships: current.memberships.map((membership) => membership.groupId === groupId ? { ...membership, isOwner } : membership),
  }));

  const columns = useMemo<GridColDef<ManagedUser>[]>(() => [
    { field: "fullName", headerName: "ФИО", minWidth: 210, flex: 1 },
    { field: "login", headerName: "Логин", width: 150 },
    { field: "role", headerName: "Роль", width: 130, renderCell: ({ value }) => ({ ADMIN: "Администратор", OPERATOR: "Оператор", USER: "Пользователь" })[String(value)] },
    { field: "organization", headerName: "Организация", minWidth: 180, flex: 1 },
    { field: "memberships", headerName: "Группы", minWidth: 230, flex: 1, sortable: false, renderCell: ({ row }) => row.memberships.length ? row.memberships.map((m) => `${m.groupName}${m.isOwner ? " ★" : ""}`).join(", ") : "—" },
    { field: "status", headerName: "Статус", width: 120, renderCell: ({ value }) => <Chip size="small" color={value === "ACTIVE" ? "success" : "default"} label={value === "ACTIVE" ? "Активен" : "Заблокирован"} /> },
    { field: "actions", headerName: "", width: 70, sortable: false, renderCell: ({ row }) => row.role === "ADMIN" ? null : <Tooltip title="Редактировать"><IconButton size="small" onClick={() => openEdit(row)}><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip> },
  ], []);

  const isCreate = editing === "create";
  const canSave = draft.fullName.trim() && draft.login.trim() && (!isCreate || draft.password.length >= 8);

  return <div className={styles.page}>
    <PortalHeader />
    <main className={styles.container}>
      <div className={styles.heading}>
        <div><Typography variant="h4">Пользователи</Typography><Typography color="text.secondary" className={styles.subtitle}>Учётные записи, роли и участие в группах</Typography></div>
        <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={openCreate}>Добавить пользователя</Button>
      </div>
      <Paper variant="outlined" className={styles.table}>
        {usersQuery.isError ? <Alert severity="error">Не удалось загрузить пользователей</Alert> : <DataGrid rows={usersQuery.data?.data ?? []} columns={columns} loading={usersQuery.isLoading} disableRowSelectionOnClick disableColumnMenu pageSizeOptions={[20, 50]} initialState={{ pagination: { paginationModel: { pageSize: 20 } } }} />}
      </Paper>
    </main>

    <Dialog open={editing !== null} onClose={() => !save.isPending && setEditing(null)} fullWidth maxWidth="md">
      <DialogTitle>{isCreate ? "Новый пользователь" : "Редактирование пользователя"}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" className={styles.dialogError}>{error}</Alert>}
        <div className={styles.dialogGrid}>
          <TextField label="ФИО" required value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} />
          <TextField label="Логин" required value={draft.login} onChange={(e) => setDraft({ ...draft, login: e.target.value })} />
          <TextField label={isCreate ? "Временный пароль" : "Новый пароль (необязательно)"} required={isCreate} type="password" value={draft.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })} helperText="Не менее 8 символов" />
          <TextField select label="Роль" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as UserDraft["role"] })}><MenuItem value="USER">Пользователь</MenuItem><MenuItem value="OPERATOR">Оператор</MenuItem></TextField>
          <TextField label="Организация" value={draft.organization ?? ""} onChange={(e) => updateText("organization", e.target.value)} />
          <TextField label="Должность" value={draft.position ?? ""} onChange={(e) => updateText("position", e.target.value)} />
          <TextField label="Телефон" value={draft.phone ?? ""} onChange={(e) => updateText("phone", e.target.value)} />
          <TextField label="Email" type="email" value={draft.email ?? ""} onChange={(e) => updateText("email", e.target.value)} />
          <TextField select label="Статус" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as UserDraft["status"] })}><MenuItem value="ACTIVE">Активен</MenuItem><MenuItem value="BLOCKED">Заблокирован</MenuItem></TextField>
          <div />
          <div className={styles.fullWidth}>
            <Typography variant="h6" className={styles.sectionHeading}>Группы</Typography>
            <div className={styles.memberships}>
              {(groupsQuery.data?.data ?? []).map((group) => {
                const membership = draft.memberships.find((item) => item.groupId === group.id);
                return <div key={group.id} className={styles.membershipRow}>
                  <FormControlLabel className={styles.membershipName} control={<Checkbox checked={Boolean(membership)} onChange={(_, checked) => toggleMembership(group.id, checked)} />} label={group.name} />
                  <FormControlLabel control={<Switch checked={membership?.isOwner ?? false} disabled={!membership} onChange={(_, checked) => toggleOwner(group.id, checked)} />} label="Владелец" />
                </div>;
              })}
            </div>
          </div>
        </div>
      </DialogContent>
      <DialogActions><Button onClick={() => setEditing(null)}>Отмена</Button><Button variant="contained" disabled={!canSave || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Сохраняем…" : "Сохранить"}</Button></DialogActions>
    </Dialog>
  </div>;
}
