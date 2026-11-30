import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, IconButton, MenuItem, Paper, Switch, TextField, Tooltip, Typography,
} from "@mui/material";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useMemo, useState, type FormEvent } from "react";
import { ApiError } from "../shared/api/client";
import {
  addGroupMember, createGroup, getGroup, listGroups, removeGroupMember,
  updateGroup, updateGroupMember,
} from "../shared/api/groups";
import { listUsers } from "../shared/api/users";
import { PortalHeader } from "../shared/ui/PortalHeader";
import type { Group } from "../types";
import styles from "./AdminPages.module.css";

type GroupDraft = { name: string; description: string; status: Group["status"] };
const emptyDraft: GroupDraft = { name: "", description: "", status: "ACTIVE" };

export function GroupsPage() {
  const queryClient = useQueryClient();
  const groupsQuery = useQuery({ queryKey: ["groups", "admin"], queryFn: () => listGroups() });
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: listUsers });
  const [editing, setEditing] = useState<Group | "create" | null>(null);
  const [draft, setDraft] = useState<GroupDraft>(emptyDraft);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newMemberId, setNewMemberId] = useState("");
  const [newMemberOwner, setNewMemberOwner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveAttempted, setSaveAttempted] = useState(false);
  const detailQuery = useQuery({ queryKey: ["groups", "detail", selectedId], queryFn: () => getGroup(selectedId!), enabled: Boolean(selectedId) });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["groups"] }),
      queryClient.invalidateQueries({ queryKey: ["users"] }),
    ]);
  };
  const save = useMutation({
    mutationFn: () => editing === "create"
      ? createGroup({ name: draft.name, description: draft.description || null, status: draft.status })
      : updateGroup((editing as Group).id, { name: draft.name, description: draft.description || null, status: draft.status }),
    onSuccess: async () => { await invalidate(); setEditing(null); },
    onError: (saveError) => setError(saveError instanceof ApiError ? saveError.message : "Не удалось сохранить группу"),
  });
  const memberMutation = useMutation({
    mutationFn: async (action: { type: "add"; userId: string; isOwner: boolean } | { type: "owner"; userId: string; isOwner: boolean } | { type: "remove"; userId: string }) => {
      if (!selectedId) return;
      if (action.type === "add") await addGroupMember(selectedId, action.userId, action.isOwner);
      if (action.type === "owner") await updateGroupMember(selectedId, action.userId, action.isOwner);
      if (action.type === "remove") await removeGroupMember(selectedId, action.userId);
    },
    onSuccess: async () => { setNewMemberId(""); setNewMemberOwner(false); await invalidate(); },
  });

  const openEditor = (target: Group | "create") => {
    setDraft(target === "create" ? emptyDraft : { name: target.name, description: target.description ?? "", status: target.status });
    setError(null);
    setSaveAttempted(false);
    setEditing(target);
  };
  const columns = useMemo<GridColDef<Group>[]>(() => [
    { field: "name", headerName: "Название", minWidth: 220, flex: 1 },
    { field: "description", headerName: "Описание", minWidth: 280, flex: 2 },
    { field: "memberCount", headerName: "Участников", width: 130 },
    { field: "status", headerName: "Статус", width: 130, renderCell: ({ value }) => <Chip size="small" color={value === "ACTIVE" ? "success" : "default"} label={value === "ACTIVE" ? "Активна" : "В архиве"} /> },
    { field: "actions", headerName: "Действия", width: 120, sortable: false, renderCell: ({ row }) => <>
      <Tooltip title="Участники"><IconButton size="small" onClick={() => setSelectedId(row.id)}><VisibilityOutlinedIcon fontSize="small" /></IconButton></Tooltip>
      <Tooltip title="Редактировать"><IconButton size="small" onClick={() => openEditor(row)}><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip>
    </> },
  ], []);

  const detail = detailQuery.data?.data;
  const availableUsers = (usersQuery.data?.data ?? []).filter((user) => user.status === "ACTIVE" && !detail?.members.some((member) => member.id === user.id));
  const nameError = draft.name.trim() ? undefined : "Укажите название группы";

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (save.isPending) return;

    setSaveAttempted(true);
    setError(null);

    if (nameError) {
      event.currentTarget.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
      return;
    }

    save.mutate();
  };

  return <div className={styles.page}>
    <PortalHeader />
    <main className={styles.container}>
      <div className={styles.heading}>
        <div><Typography variant="h4">Группы</Typography><Typography color="text.secondary" className={styles.subtitle}>Доступ к измерениям и владельцы групп</Typography></div>
        <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => openEditor("create")}>Добавить группу</Button>
      </div>
      <Paper variant="outlined" className={styles.table}>
        {groupsQuery.isError ? <Alert severity="error">Не удалось загрузить группы</Alert> : <DataGrid rows={groupsQuery.data?.data ?? []} columns={columns} loading={groupsQuery.isLoading} disableRowSelectionOnClick disableColumnMenu onRowDoubleClick={({ row }) => setSelectedId(row.id)} pageSizeOptions={[20, 50]} initialState={{ pagination: { paginationModel: { pageSize: 20 } } }} />}
      </Paper>
    </main>

    <Dialog open={editing !== null} onClose={() => !save.isPending && setEditing(null)} fullWidth maxWidth="sm">
      <DialogTitle>{editing === "create" ? "Новая группа" : "Редактирование группы"}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" className={styles.dialogError}>{error}</Alert>}
        <form id="group-editor-form" className={styles.dialogGrid} noValidate onSubmit={handleSave}>
          <TextField name="name" className={styles.fullWidth} label="Название" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} error={saveAttempted && Boolean(nameError)} helperText={saveAttempted ? nameError : undefined} />
          <TextField className={styles.fullWidth} label="Описание" multiline minRows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          <TextField select label="Статус" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Group["status"] })}><MenuItem value="ACTIVE">Активна</MenuItem><MenuItem value="ARCHIVED">В архиве</MenuItem></TextField>
        </form>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setEditing(null)} disabled={save.isPending}>Отмена</Button>
        <Button type="submit" form="group-editor-form" variant="contained" disabled={save.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить"}</Button>
      </DialogActions>
    </Dialog>

    <Dialog open={selectedId !== null} onClose={() => setSelectedId(null)} fullWidth maxWidth="md">
      <DialogTitle>{detail ? `Группа «${detail.name}»` : "Группа"}</DialogTitle>
      <DialogContent>
        {detailQuery.isError && <Alert severity="error">Не удалось загрузить группу</Alert>}
        {detail && <>
          <Typography color="text.secondary">{detail.description || "Описание не указано"}</Typography>
          <Typography variant="h6" className={styles.detailSection}>Участники</Typography>
          <div className={styles.addMember}>
            <TextField select label="Добавить пользователя" value={newMemberId} onChange={(e) => setNewMemberId(e.target.value)}>
              {availableUsers.map((user) => <MenuItem key={user.id} value={user.id}>{user.fullName} ({user.login})</MenuItem>)}
            </TextField>
            <FormControlLabel control={<Switch checked={newMemberOwner} onChange={(_, checked) => setNewMemberOwner(checked)} />} label="Владелец" />
            <Button variant="outlined" disabled={!newMemberId || memberMutation.isPending} onClick={() => memberMutation.mutate({ type: "add", userId: newMemberId, isOwner: newMemberOwner })}>Добавить</Button>
          </div>
          <div className={styles.memberships}>
            {detail.members.map((member) => <div key={member.id} className={styles.memberRow}>
              <div className={styles.memberName}><div>{member.fullName}</div><div className={styles.memberSecondary}>{member.login} · {member.role === "ADMIN" ? "Администратор" : member.role === "OPERATOR" ? "Оператор" : "Пользователь"}</div></div>
              <FormControlLabel control={<Switch checked={member.isOwner} disabled={memberMutation.isPending} onChange={(_, checked) => memberMutation.mutate({ type: "owner", userId: member.id, isOwner: checked })} />} label="Владелец" />
              <Tooltip title="Убрать из группы"><IconButton color="error" disabled={memberMutation.isPending} onClick={() => memberMutation.mutate({ type: "remove", userId: member.id })}><DeleteOutlineIcon /></IconButton></Tooltip>
            </div>)}
          </div>
        </>}
      </DialogContent>
      <DialogActions><Button onClick={() => setSelectedId(null)}>Закрыть</Button></DialogActions>
    </Dialog>
  </div>;
}
