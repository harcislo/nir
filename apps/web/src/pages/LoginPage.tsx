import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import {
  Alert,
  Button,
  CircularProgress,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router";
import { ApiError } from "../shared/api/client";
import { TextLink } from "../shared/ui/TextLink";
import { AuthPageLayout } from "../features/auth/AuthPageLayout";
import { useCurrentUser, useLogin } from "../features/auth/use-auth";
import layoutStyles from "../features/auth/AuthPageLayout.module.css";
import styles from "./LoginPage.module.css";

export function LoginPage() {
  const navigate = useNavigate();
  const currentUser = useCurrentUser();
  const loginMutation = useLogin();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (loginMutation.isSuccess) navigate("/measurements", { replace: true });
  }, [loginMutation.isSuccess, navigate]);

  if (currentUser.data?.data) return <Navigate to="/measurements" replace />;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    loginMutation.mutate({ login, password });
  };

  const errorMessage =
    loginMutation.error instanceof ApiError
      ? loginMutation.error.message
      : loginMutation.isError
        ? "Не удалось связаться с сервером"
        : null;

  return (
    <AuthPageLayout cardClassName={styles.card}>
      <form onSubmit={handleSubmit} className={styles.form}>
        <Typography component="h1" className={styles.subtitle}>
          Войдите в аккаунт
        </Typography>

        {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

        <TextField
          label="Логин"
          autoComplete="username"
          autoFocus
          required
          fullWidth
          value={login}
          onChange={(event) => setLogin(event.target.value)}
        />
        <TextField
          label="Пароль"
          type="password"
          autoComplete="current-password"
          required
          fullWidth
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <div className={layoutStyles.actions}>
          <Button
            type="submit"
            size="large"
            variant="contained"
            disabled={!login || !password || loginMutation.isPending}
            startIcon={loginMutation.isPending ? <CircularProgress size={18} color="inherit" /> : <LockOutlinedIcon />}
          >
            {loginMutation.isPending ? "Входим…" : "Войти"}
          </Button>
          <TextLink to="/registration" className={layoutStyles.secondaryAction}>
            Запросить доступ
          </TextLink>
        </div>
      </form>
    </AuthPageLayout>
  );
}
