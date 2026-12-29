import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Stack } from "@/design-system/layout";
import { safeNextPath } from "@/domain/auth/safe-next-path";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { AuthPage } from "@/features/auth/AuthPage";
import { SignInForm } from "@/features/auth/SignInForm";
import { getMessages } from "@/i18n";
import styles from "@/features/auth/AuthPage.module.css";

const t = getMessages().auth.signIn;

export const metadata: Metadata = { title: t.title };

export default function SignInPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <AuthPage
      title={t.welcome}
      intro={t.welcomeIntro}
      art={["cat", "dog"]}
      back={{ href: "/", label: t.back }}
      form={{ icon: "user", title: t.title }}
      footer={
        <>
          {t.noAccount} <Link href="/crear-cuenta">{t.createAccount}</Link>
        </>
      }
    >
      <Stack gap="md">
        <SignInForm
          extra={
            <Suspense fallback={null}>
              <NextInput searchParams={searchParams} />
            </Suspense>
          }
        />
      </Stack>
      <Link href="/recuperar" className={styles.link}>
        {t.forgot}
      </Link>
      <Suspense fallback={null}>
        <PasswordUpdatedNotice searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}

type Params = Pick<PageProps<"/entrar">, "searchParams">;

async function PasswordUpdatedNotice({ searchParams }: Params) {
  const params = await searchParams;
  return <ArrivalToast message={params.aviso === "contrasena-actualizada" ? t.passwordUpdated : null} value={params.aviso} />;
}

/** Ruta a la que volver después de entrar; solo rutas internas. */
async function NextInput({ searchParams }: Params) {
  const params = await searchParams;
  const rawNext = typeof params.siguiente === "string" ? params.siguiente : undefined;
  if (!rawNext) return null;
  return <input type="hidden" name="siguiente" value={safeNextPath(rawNext)} />;
}
