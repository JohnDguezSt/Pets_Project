import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Skeleton } from "@/design-system/patterns";
import { parseColorTheme } from "@/domain/account/color-themes";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { Avatar } from "@/features/shell/Account";
import { Landscape } from "@/features/theme/Landscape";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { requireUser } from "@/server/auth";
import styles from "./AccountHub.module.css";
import { familyCast } from "./family";
import { sections } from "./sections";
import { SignOut } from "./SignOut";

/** Cuenta en celular: tú entre tus mascotas y una tarjeta por sección, que dice cómo está. */
export function AccountHub() {
  const t = getMessages().account;
  return (
    <div className={styles.hub}>
      <h1 className={styles.title}>{t.title}</h1>
      <Suspense fallback={<HubLoading />}>
        <Hub />
      </Suspense>
    </div>
  );
}

async function Hub() {
  const t = getMessages().account;
  const user = await requireUser("/cuenta");
  const [account, cast] = await Promise.all([getMyAccount(user.id), familyCast(user.id)]);
  const [first, second] = cast;
  const on = Number(account?.show_celebrations ?? true) + Number(account?.show_remembrances ?? false);
  const colors = t.colors.names[parseColorTheme(account?.color_theme)];
  const now = {
    security: t.now.security,
    look: account?.show_animations === false ? t.now.still(colors) : colors,
    notices: t.now.notices(on),
    data: t.now.data,
  };
  return (
    <div className={`${styles.body} ${appear}`}>
      <div className={styles.me}>
        {first ? <CharacterImage character={first.character} className={styles.pet} /> : null}
        {second ? <CharacterImage character={second.character} className={styles.pet} /> : null}
        <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} className={styles.avatar} />
        <h2 className={styles.name}>{account?.display_name ?? t.noName}</h2>
        {user.email ? <p className={styles.email}>{user.email}</p> : null}
        <Link href="/cuenta/perfil" className={styles.profile}>
          <Icon name="user" />
          {t.myProfile}
        </Link>
      </div>
      <nav aria-label={t.menuLabel}>
        <ul role="list" className={styles.tiles}>
          {sections.map(({ key, href, icon }) =>
            key === "profile" ? null : (
              <li key={key}>
                <Link href={href} className={styles.tile}>
                  <span className={styles.icon} aria-hidden="true">
                    {key === "look" ? <Landscape id="cuenta-paisaje" /> : <Icon name={icon} />}
                  </span>
                  <b>{t.sections[key].title}</b>{" "}
                  <span className={styles.now}>
                    {now[key]}
                  </span>
                </Link>
              </li>
            ),
          )}
        </ul>
      </nav>
      <SignOut block />
    </div>
  );
}

function HubLoading() {
  return (
    <div className={styles.body} aria-hidden="true">
      <div className={styles.me}>
        <Skeleton shape="circle" className={styles.avatar} />
        <Skeleton shape="line" width="50%" />
        <Skeleton shape="line" width="70%" />
        <Skeleton shape="pill" className={styles.profileLoading} />
      </div>
      <div className={styles.tiles}>
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className={styles.tileLoading} />
        ))}
      </div>
    </div>
  );
}
