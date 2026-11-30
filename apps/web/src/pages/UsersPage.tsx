import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  FormControlLabel, FormHelperText, FormLabel, IconButton, MenuItem, Paper, Switch, TextField, Tooltip, Typography,
} from "@mui/material";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useMemo, useState, type FormEvent } from "react";
import { ApiError } from "../shared/api/client";
import { listGroups } from "../shared/api/groups";
import { createUser, deleteUser, listUsers, updateUser, type ManagedUserInput } from "../shared/api/users";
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
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [draft, setDraft] = useState<UserDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [saveAttempted, setSaveAttempted] = useState(false);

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
  const remove = useMutation({
    mutationFn: deleteUser,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users"] }),
        queryClient.invalidateQueries({ queryKey: ["groups"] }),
      ]);
      setDeleteTarget(null);
    },
  });

  const closeDelete = () => {
    if (remove.isPending) return;
    remove.reset();
    setDeleteTarget(null);
  };

  const openEditor = (target: ManagedUser | "create") => {
    setDraft(target === "create" ? emptyDraft : toDraft(target));
    setError(null);
    setSaveAttempted(false);
    setEditing(target);
  };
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
    { field: "memberships", headerName: "Группы", minWidth: 230, flex: 1, sortable: false, renderCell: ({ row }) => row.memberships.length ? row.memberships.map((m) => `${m.groupName}${m.isOwner ? " ★" : ""}`).join(", ") : "-" },
    { field: "status", headerName: "Статус", width: 120, renderCell: ({ value }) => <Chip size="small" color={value === "ACTIVE" ? "success" : "default"} label={value === "ACTIVE" ? "Активен" : "Заблокирован"} /> },
    {
      field: "actions", headerName: "Действия", width: 110, sortable: false,
      renderCell: ({ row }) => row.role === "ADMIN" ? null : (
        <div className={styles.rowActions}>
          <Tooltip title="Редактировать">
            <IconButton size="small" onClick={() => openEditor(row)}><EditOutlinedIcon fontSize="small" /></IconButton>
          </Tooltip>
          <Tooltip title="Удалить">
            <IconButton aria-label={`Удалить пользователя ${row.fullName}`} size="small" color="error" onClick={() => setDeleteTarget(row)}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </div>
      ),
    },
  ], []);

  const isCreate = editing === "create";
  const fullNameError = draft.fullName.trim() ? undefined : "Укажите ФИО";
  const loginError = draft.login.trim() ? undefined : "Укажите логин";
  const passwordError = isCreate && !draft.password
    ? "Введите временный пароль"
    : draft.password && draft.password.length < 8 ? "Не менее 8 символов" : undefined;
  const groups = groupsQuery.data?.data ?? [];
  const membershipMissing = isCreate && draft.memberships.length === 0;
  let membershipError: string | undefined;
  if (saveAttempted && membershipMissing) {
    if (groups.length > 0) membershipError = "Выберите хотя бы одну группу";
    else if (groupsQuery.isPending) membershipError = "Дождитесь загрузки списка групп";
    else if (groupsQuery.isError) membershipError = "Не удалось загрузить группы. Обновите страницу";
    else membershipError = "Сначала создайте группу в разделе «Группы»";
  }

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (save.isPending) return;

    setSaveAttempted(true);
    setError(null);

    const invalidField = fullNameError ? "fullName" : loginError ? "login" : passwordError ? "password" : null;
    if (invalidField) {
      event.currentTarget.querySelector<HTMLInputElement>(`input[name="${invalidField}"]`)?.focus();
      return;
    }
    if (membershipMissing) {
      event.currentTarget.querySelector<HTMLFieldSetElement>('fieldset[name="memberships"]')?.focus();
      return;
    }

    save.mutate();
  };

  return <div className={styles.page}>
    <PortalHeader />
    <main className={styles.container}>
      <div className={styles.heading}>
        <div><Typography variant="h4">Пользователи</Typography><Typography color="text.secondary" className={styles.subtitle}>Учётные записи, роли и участие в группах</Typography></div>
        <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => openEditor("create")}>Добавить пользователя</Button>
      </div>
      <Paper variant="outlined" className={styles.table}>
        {usersQuery.isError ? <Alert severity="error">Не удалось загрузить пользователей</Alert> : <DataGrid rows={usersQuery.data?.data ?? []} columns={columns} loading={usersQuery.isLoading} disableRowSelectionOnClick disableColumnMenu pageSizeOptions={[20, 50]} initialState={{ pagination: { paginationModel: { pageSize: 20 } } }} />}
      </Paper>
    </main>

    <Dialog open={editing !== null} onClose={() => !save.isPending && setEditing(null)} fullWidth maxWidth="md">
      <DialogTitle>{isCreate ? "Новый пользователь" : "Редактирование пользователя"}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" className={styles.dialogError}>{error}</Alert>}
        <form id="user-editor-form" className={styles.dialogGrid} noValidate onSubmit={handleSave}>
          <TextField name="fullName" label="ФИО" required value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} error={saveAttempted && Boolean(fullNameError)} helperText={saveAttempted ? fullNameError : undefined} />
          <TextField name="login" label="Логин" required value={draft.login} onChange={(e) => setDraft({ ...draft, login: e.target.value })} error={saveAttempted && Boolean(loginError)} helperText={saveAttempted ? loginError : undefined} />
          <TextField name="password" label={isCreate ? "Временный пароль" : "Новый пароль (необязательно)"} required={isCreate} type="password" value={draft.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })} error={saveAttempted && Boolean(passwordError)} helperText={(saveAttempted && passwordError) || "Не менее 8 символов"} />
          <TextField select label="Роль" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as UserDraft["role"] })}><MenuItem value="USER">Пользователь</MenuItem><MenuItem value="OPERATOR">Оператор</MenuItem></TextField>
          <TextField label="Организация" value={draft.organization ?? ""} onChange={(e) => updateText("organization", e.target.value)} />
          <TextField label="Должность" value={draft.position ?? ""} onChange={(e) => updateText("position", e.target.value)} />
          <TextField label="Телефон" value={draft.phone ?? ""} onChange={(e) => updateText("phone", e.target.value)} />
          <TextField label="Email" type="email" value={draft.email ?? ""} onChange={(e) => updateText("email", e.target.value)} />
          <TextField select label="Статус" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as UserDraft["status"] })}><MenuItem value="ACTIVE">Активен</MenuItem><MenuItem value="BLOCKED">Заблокирован</MenuItem></TextField>
          <div />
          <fieldset
            name="memberships"
            className={`${styles.fullWidth} ${styles.membershipsFieldset}`}
            tabIndex={-1}
            aria-invalid={Boolean(membershipError)}
            aria-describedby={membershipError ? "user-memberships-error" : undefined}
          >
            <FormLabel component="legend" required={isCreate} error={Boolean(membershipError)} className={styles.membershipsLegend}>Группы</FormLabel>
            {membershipError && (
              <FormHelperText id="user-memberships-error" error role="alert" className={styles.membershipsMessage}>
                {membershipError}
              </FormHelperText>
            )}
            <div className={styles.memberships}>
              {groups.map((group) => {
                const membership = draft.memberships.find((item) => item.groupId === group.id);
                return <div key={group.id} className={styles.membershipRow}>
                  <FormControlLabel className={styles.membershipName} control={<Checkbox checked={Boolean(membership)} onChange={(_, checked) => toggleMembership(group.id, checked)} />} label={group.name} />
                  <FormControlLabel control={<Switch checked={membership?.isOwner ?? false} disabled={!membership} onChange={(_, checked) => toggleOwner(group.id, checked)} />} label="Владелец" />
                </div>;
              })}
            </div>
          </fieldset>
        </form>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setEditing(null)} disabled={save.isPending}>Отмена</Button>
        <Button type="submit" form="user-editor-form" variant="contained" disabled={save.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить"}</Button>
      </DialogActions>
    </Dialog>

    <Dialog open={deleteTarget !== null} onClose={closeDelete} aria-describedby="delete-user-description" fullWidth maxWidth="xs">
      <DialogTitle>Удалить пользователя?</DialogTitle>
      <DialogContent>
        <DialogContentText id="delete-user-description">
          Пользователь «{deleteTarget?.fullName}» ({deleteTarget?.login}) потеряет доступ к порталу и будет исключён из групп.
          Его измерения и прикреплённые файлы сохранятся.
        </DialogContentText>
        {remove.isError && <Alert severity="error">{remove.error instanceof ApiError ? remove.error.message : "Не удалось удалить пользователя"}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={closeDelete} disabled={remove.isPending}>Отмена</Button>
        <Button color="error" variant="contained" disabled={remove.isPending} onClick={() => deleteTarget && remove.mutate(deleteTarget.id)}>
          {remove.isPending ? "Удаляем…" : "Удалить"}
        </Button>
      </DialogActions>
    </Dialog>
  </div>;
}
