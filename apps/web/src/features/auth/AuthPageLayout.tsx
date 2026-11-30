import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import { Avatar, Paper, Typography } from "@mui/material";
import type { PropsWithChildren } from "react";
import styles from "./AuthPageLayout.module.css";

export function AuthPageLayout({ cardClassName, children }: PropsWithChildren<{ cardClassName: string | undefined }>) {
  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.brand}>
          <Avatar className={styles.avatar} aria-hidden="true">
            <ScienceOutlinedIcon />
          </Avatar>
          <Typography component="span" className={styles.brandName}>ЛабЛог</Typography>
        </div>
        <Paper elevation={0} className={`${styles.card} ${cardClassName ?? ""}`}>{children}</Paper>
      </div>
    </main>
  );
}
