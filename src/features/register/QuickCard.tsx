import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import type { RegisterAnimal } from "@/features/health/RegisterMenu";
import { HomeSection } from "@/features/home/HomeSection";
import { getMessages } from "@/i18n";
import { listMyAnimals } from "@/server/animals";
import { QuickActions, RegisterButton } from "./RegisterActions";
import styles from "./Register.module.css";

/** «Registro rápido» de Inicio (maqueta limpia, 28 dic 2026). */
export function QuickCard({ animals, className }: { animals: readonly RegisterAnimal[]; className?: string }) {
  return (
    <HomeSection title={getMessages().home.quickActions.title} className={className}>
      <QuickActions animals={animals} />
    </HomeSection>
  );
}

/** Mientras se sabe qué mascotas hay: el título ya está, las tarjetas en esqueleto. */
export function QuickCardLoading({ className }: { className?: string }) {
  return (
    <HomeSection title={getMessages().home.quickActions.title} className={className}>
      <div className={`${styles.tiles} ${styles.home}`} aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className={styles.tileSkeleton} />
        ))}
      </div>
    </HomeSection>
  );
}

/** El botón de registrar del menú, con las mascotas de la cuenta. Lee la sesión: va en <Suspense>. */
export async function AccountRegister({ look }: { look: "bottom" | "side" }) {
  const animals = await listMyAnimals();
  return <RegisterButton look={look} animals={animals.map(({ id, name, photoUrl }) => ({ id, name, photoUrl }))} />;
}

/** Ocupa el mismo lugar mientras tanto. */
export function RegisterPlaceholder({ look }: { look: "bottom" | "side" }) {
  return (
    <span className={look === "bottom" ? styles.fab : styles.side} aria-hidden="true">
      <Icon name="plus" />
      {look === "side" ? getMessages().health.register : null}
    </span>
  );
}
