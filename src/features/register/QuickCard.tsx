import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import type { RegisterAnimal } from "@/features/health/RegisterMenu";
import { getMessages } from "@/i18n";
import { listMyAnimals } from "@/server/animals";
import { QuickActions, RegisterFab } from "./RegisterActions";
import styles from "./Register.module.css";

/** Marco de la tarjeta: igual con las acciones y mientras cargan. */
function Card({ className, children }: { className?: string; children: ReactNode }) {
  const t = getMessages().home.quickActions;
  return (
    <section className={className ? `${styles.card} ${className}` : styles.card} aria-labelledby="quick-actions-title">
      <div className={styles.inner}>
        <div className={styles.head}>
          <Icon name="zap" className={styles.headIcon} />
          <div>
            <h2 id="quick-actions-title" className={styles.title}>
              {t.title}
            </h2>
            <p className={styles.subtitle}>{t.subtitle}</p>
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}

/** «Registro rápido» de Inicio (maqueta aprobada el 25 dic 2026). */
export function QuickCard({ animals, className }: { animals: readonly RegisterAnimal[]; className?: string }) {
  return (
    <Card className={className}>
      <QuickActions animals={animals} />
    </Card>
  );
}

/** Mientras se sabe qué mascotas hay: el título ya está, los botones en esqueleto. */
export function QuickCardLoading({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <Skeleton onCard className={styles.visitSkeleton} />
      <div className={styles.actions} aria-hidden="true">
        {Object.keys(getMessages().home.quickActions.labels)
          .filter((kind) => kind !== "visit")
          .map((kind) => (
            <Skeleton key={kind} onCard className={styles.skeleton} />
          ))}
      </div>
    </Card>
  );
}

/** El botón «+» con las mascotas de la cuenta. Lee la sesión: va en <Suspense>. */
export async function AccountFab() {
  const animals = await listMyAnimals();
  return <RegisterFab animals={animals.map(({ id, name, photoUrl }) => ({ id, name, photoUrl }))} />;
}

/** Ocupa el mismo lugar mientras tanto, para que el recorte de la barra no cambie. */
export function FabPlaceholder() {
  return (
    <span data-cut="pill" className={styles.fab} aria-hidden="true">
      <Icon name="plus" />
    </span>
  );
}
