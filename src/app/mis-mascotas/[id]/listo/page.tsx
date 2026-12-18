import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { Blob } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./page.module.css";
import { FormLoading } from "@/features/forms/FormLoading";

const t = getMessages().animalDone;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/**
 * Final de «Registrar mascota»: confirma que se guardó y ofrece ver su perfil.
 * Móvil: pantalla completa de tinta. Escritorio: barra lateral y tarjeta de tinta centrada.
 */
export default function AnimalDonePage(
  props: PageProps<"/mis-mascotas/[id]/listo">,
) {
  return (
    <AppShell current="pets" bleed>
      <div className={styles.wrap}>
        <div className={`${styles.page} toneInk`}>
          <Blob tone="amber" shape={2} className={styles.blobAmber} />
          <Blob tone="teal" shape={3} className={styles.blobTeal} />
          <Suspense fallback={<FormLoading />}>
            <Done {...props} />
          </Suspense>
        </div>
      </div>
    </AppShell>
  );
}

async function Done({ params }: PageProps<"/mis-mascotas/[id]/listo">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/listo`);
  const animal = await getMyAnimal(id);
  if (!animal) notFound();

  return (
    <div className={styles.center}>
      <div className={styles.art} aria-hidden="true">
        <span className={`${styles.spark} ${styles.spark1}`} />
        <span className={`${styles.spark} ${styles.spark2}`} />
        <span className={`${styles.spark} ${styles.spark3}`} />
        <span className={styles.check}>
          <Icon name="check" />
        </span>
      </div>
      <h1 className={styles.title}>{t.title}</h1>
      <p className={styles.text}>{t.text(animal.name)}</p>
      <div className={styles.actions}>
        <ButtonLink href={`/mis-mascotas/${animal.id}`}>{t.view}</ButtonLink>
        <Link href="/mis-mascotas" className={styles.back}>
          {t.back}
        </Link>
      </div>
    </div>
  );
}
