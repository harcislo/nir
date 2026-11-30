import MailOutlineIcon from "@mui/icons-material/MailOutlined";
import { Button, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { AuthPageLayout } from "../features/auth/AuthPageLayout";
import { TextLink } from "../shared/ui/TextLink";
import layoutStyles from "../features/auth/AuthPageLayout.module.css";
import styles from "./RegistrationPage.module.css";

const emailAddress = "lablog_help@mail.ru";
const subject = "Заявка на доступ к ЛабЛог";

const requestFields: { label: string; description?: ReactNode; placeholder?: string }[] = [
  { label: "ФИО" },
  {
    label: "Роль",
    description: (
      <ul className={styles.roles}>
        <li><strong>Пользователь</strong> просматривает записи своих групп и скачивает файлы.</li>
        <li><strong>Оператор</strong> также может создавать записи и редактировать те, которые создал сам.</li>
      </ul>
    ),
    placeholder: "[пользователь или оператор]",
  },
  { label: "Организация" },
  { label: "Должность" },
  { label: "Телефон" },
  { label: "Email", description: "Адрес для ответа на заявку." },
  {
    label: "Группы",
    description: "Для каждой группы укажите её название и статус (участник или владелец). Владелец может создавать, редактировать и удалять записи в своей группе.",
    placeholder: "[название группы и статус (участник или владелец), по одной группе на строку]",
  },
];

const mailBody = requestFields
  .map(({ label, placeholder }) => placeholder ? `${label}: ${placeholder}` : `${label}:`)
  .join("\r\n");
const requestMailLink = `mailto:${emailAddress}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailBody)}`;

export function RegistrationPage() {
  return (
    <AuthPageLayout cardClassName={styles.card}>
      <div className={styles.intro}>
        <Typography component="h1" variant="h4">Запросить доступ</Typography>
        <Typography>
          Отправьте заявку на <TextLink href={requestMailLink}>{emailAddress}</TextLink>
        </Typography>
      </div>

      <section>
        <Typography component="h2" variant="h6">Что указать в письме</Typography>
        <ol className={styles.fields}>
          {requestFields.map(({ label, description }) => (
            <li key={label}>
              <strong>{label}</strong>
              {description && <div className={styles.description}>{description}</div>}
            </li>
          ))}
        </ol>
      </section>

      <Typography>
        Администратор проверит заявку, создаст аккаунт и пришлёт логин и стартовый пароль ответным письмом.
      </Typography>

      <div className={layoutStyles.actions}>
        <Button href={requestMailLink} variant="contained" size="large" startIcon={<MailOutlineIcon />}>
          Написать администратору
        </Button>
        <TextLink to="/login" className={layoutStyles.secondaryAction}>
          Вернуться ко входу
        </TextLink>
      </div>
    </AuthPageLayout>
  );
}
