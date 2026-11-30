import type { PropsWithChildren } from "react";
import { Link } from "react-router";
import styles from "./TextLink.module.css";

type TextLinkProps = PropsWithChildren<
  { className?: string | undefined } &
  ({ to: string; href?: never } | { href: string; to?: never })
>;

export function TextLink({ to, href, className, children }: TextLinkProps) {
  const linkClassName = className ? `${styles.link} ${className}` : styles.link;

  return to === undefined
    ? <a href={href} className={linkClassName}>{children}</a>
    : <Link to={to} className={linkClassName}>{children}</Link>;
}
