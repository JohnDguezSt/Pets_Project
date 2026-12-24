import Link from "next/link";
import { Icon, type IconName } from "@/design-system/icons";
import menu from "@/features/health/RegisterMenu.module.css";

type OptionProps = {
  icon: IconName;
  tone: "violet" | "teal";
  label: string;
  hint?: string;
} & ({ href: string } | { onClick: () => void; disabled?: boolean });

/** Opción de una hoja: icono, qué hace y qué pasa después. Abre una pantalla o hace algo ahí mismo. */
export function SheetOption({ icon, tone, label, hint, ...target }: OptionProps) {
  const content = (
    <>
      <span className={menu.dot} data-kind={tone === "teal" ? "treatment" : "note"} aria-hidden="true">
        <Icon name={icon} />
      </span>
      <span className={menu.text}>
        <span className={menu.label}>{label}</span>
        {hint ? <span className={menu.hint}>{hint}</span> : null}
      </span>
      <Icon name="chevronRight" className={menu.chevron} />
    </>
  );
  return "href" in target ? (
    <Link href={target.href} className={menu.option}>
      {content}
    </Link>
  ) : (
    <button type="button" className={menu.option} disabled={target.disabled} onClick={target.onClick}>
      {content}
    </button>
  );
}
