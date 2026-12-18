import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { appear, Loading, Skeleton } from "@/design-system/patterns";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { HistoryList } from "@/features/health/HealthParts";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listHealthRecords } from "@/server/health";
import styles from "./page.module.css";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.historyTab,
  robots: { index: false },
};

const filters = [
  { slug: "todo", kind: null, icon: null },
  { slug: "vacunas", kind: "vaccine", icon: "syringe" },
  { slug: "peso", kind: "weight", icon: "weight" },
  { slug: "notas", kind: "note", icon: "stickyNote" },
] as const satisfies readonly {
  slug: keyof typeof t.history.filters;
  kind: string | null;
  icon: IconName | null;
}[];

/** Historial del expediente (maqueta, sección 14): por mes, con filtros por tipo. */
export default function HistoryPage(
  props: PageProps<"/mis-mascotas/[id]/historial">,
) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<HistoryLoading />}>
        <History {...props} />
      </Suspense>
    </AppShell>
  );
}

function HistoryLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.page}>
      <Skeleton className={styles.titleSkeleton} width="60%" />
      <Skeleton shape="pill" className={styles.filterSkeleton} width="80%" />
      {[1, 2, 3].map((n) => (
        <Skeleton key={n} className={styles.itemSkeleton} />
      ))}
    </Loading>
  );
}

async function History({
  params,
  searchParams,
}: PageProps<"/mis-mascotas/[id]/historial">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/historial`);
  const [animal, records, query] = await Promise.all([
    getMyAnimal(id),
    listHealthRecords(id),
    searchParams,
  ]);
  if (!animal) notFound();

  const current =
    filters.find((filter) => filter.slug === query.tipo) ?? filters[0];
  const shown = current.kind
    ? records.filter((record) => record.kind === current.kind)
    : records;

  return (
    <div className={`${styles.page} ${appear}`}>
      <ScreenBar
        back={{ href: `/mis-mascotas/${animal.id}`, label: t.backToProfile }}
      >
        {t.history.title(animal.name)}
      </ScreenBar>

      {records.length > 0 ? (
        <nav aria-label={t.history.filterLabel}>
          <ul role="list" className={styles.filters}>
            {filters.map((filter) => (
              <li key={filter.slug}>
                <Link
                  href={
                    filter.kind
                      ? `/mis-mascotas/${animal.id}/historial?tipo=${filter.slug}`
                      : `/mis-mascotas/${animal.id}/historial`
                  }
                  className={styles.filter}
                  aria-current={filter === current ? "page" : undefined}
                  replace
                  scroll={false}
                >
                  {filter.icon ? <Icon name={filter.icon} /> : null}
                  {t.history.filters[filter.slug]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {shown.length > 0 ? (
        <HistoryList records={shown} />
      ) : (
        <p className={styles.empty}>
          {records.length > 0 ? t.history.emptyFiltered : t.history.empty}
        </p>
      )}
    </div>
  );
}
