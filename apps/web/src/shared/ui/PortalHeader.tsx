import LogoutIcon from "@mui/icons-material/Logout";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import { AppBar, Avatar, Box, IconButton, Toolbar, Tooltip, Typography } from "@mui/material";
import { NavLink, useNavigate } from "react-router";
import { useCurrentUser, useLogout } from "../../features/auth/use-auth";
import styles from "./PortalHeader.module.css";

export function PortalHeader() {
  const currentUser = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const user = currentUser.data?.data;
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`;

  return (
    <AppBar position="sticky" elevation={0} color="inherit" className={styles.appBar}>
      <Toolbar className={styles.toolbar}>
        <Avatar className={styles.avatar}><ScienceOutlinedIcon /></Avatar>
        <Box className={styles.brand}>
          <Typography className={styles.brandTitle}>Результаты измерений</Typography>
          <Typography variant="caption" color="text.secondary" className={styles.brandSubtitle}>
            Административный портал
          </Typography>
        </Box>
        <nav className={styles.nav}>
          <NavLink to="/measurements" className={linkClass}>Измерения</NavLink>
          {user?.role === "ADMIN" && <NavLink to="/admin/users" className={linkClass}>Пользователи</NavLink>}
          {user?.role === "ADMIN" && <NavLink to="/admin/groups" className={linkClass}>Группы</NavLink>}
        </nav>
        <Typography variant="body2" color="text.secondary" className={styles.userName}>
          {user?.fullName || user?.login}
        </Typography>
        <Tooltip title="Выйти">
          <IconButton
            onClick={() => logout.mutate(undefined, { onSettled: () => navigate("/login", { replace: true }) })}
            disabled={logout.isPending}
          >
            <LogoutIcon />
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}
