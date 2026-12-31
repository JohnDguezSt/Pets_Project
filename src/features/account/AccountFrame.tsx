import { type ReactNode, Suspense } from "react";
import { Skeleton } from "@/design-system/patterns";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import { Avatar } from "@/features/shell/Account";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { getCurrentUser } from "@/server/auth";
import styles from "./AccountFrame.module.css";
import { AccountTabs } from "./AccountTabs";
import { familyCast } from "./family";
import { PhotoButton } from "./PhotoButton";
import { SignOut } from "./SignOut";

const MOST = 3;

/**
 * Lo que comparten las pantallas de Cuenta (maqueta aprobada el 29 dic 2026): el
 * cielo de Inicio y, en tableta y computadora, quién eres, tus mascotas asomadas
 * sobre las pestañas, y «Cerrar sesión». En celular cada pantalla trae su encabezado.
 */
export function AccountFrame({ children }: { children: ReactNode }) {
  return (
    <AppShell
      current="account"
      tabBar
      backdrop={
        <>
          <HomeSky place="account" />
          <SkyClock />
        </>
      }
    >
      <div className={styles.frame}>
        <div className={styles.hero}>
          <Suspense fallback={<HeroLoading />}>
            <Hero />
          </Suspense>
        </div>
        <AccountTabs />
        {children}
      </div>
    </AppShell>
  );
}

async function Hero() {
  const user = await getCurrentUser();
  if (!user) return null;
  const [account, cast] = await Promise.all([getMyAccount(user.id), familyCast(user.id)]);
  return (
    <>
      <div className={styles.face}>
        <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} className={styles.avatar} />
        <PhotoButton hasPhoto={Boolean(account?.photo_path)} />
      </div>
      <div className={styles.who}>
        <p className={styles.name}>{account?.display_name ?? getMessages().account.noName}</p>
        {user.email ? <p className={styles.email}>{user.email}</p> : null}
        <SignOut />
      </div>
      <div className={styles.pets} aria-hidden="true">
        {cast.slice(0, MOST).map(({ character }, index) => (
          <CharacterImage key={index} character={character} className={styles.pet} />
        ))}
      </div>
    </>
  );
}

function HeroLoading() {
  return (
    <>
      <Skeleton shape="circle" className={styles.avatar} />
      <div className={styles.who} aria-hidden="true">
        <Skeleton shape="line" className={styles.nameLoading} />
        <Skeleton shape="line" width="60%" />
      </div>
    </>
  );
}
