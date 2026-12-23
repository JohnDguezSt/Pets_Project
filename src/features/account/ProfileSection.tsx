import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { appear } from "@/design-system/patterns";
import { Avatar } from "@/features/shell/Account";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./Account.module.css";
import { AccountCard } from "./AccountScreen";
import { ProfileForm } from "./ProfileForm";
import { RemovePhoto } from "./RemovePhoto";

/** Perfil: foto, nombre y zona horaria. En escritorio también es lo primero que se ve en /cuenta. */
export async function ProfileSection({ returnTo }: { returnTo: string }) {
  const user = await requireUser(returnTo);
  const [account, timeZone] = await Promise.all([getMyAccount(user.id), getMyTimeZone(user.id)]);
  const t = getMessages().account;
  return (
    <div className={appear}>
      <AccountCard
        title={
          <>
            <span className={styles.desktopOnly}>{t.sections.profile.title}</span>
            <span className={styles.mobileOnly}>{t.profile.photoTitle}</span>
          </>
        }
      >
        <div className={styles.who}>
          <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} className={styles.avatar} />
          <div className={styles.whoText}>
            <div className={styles.links}>
              <Link href="/cuenta/foto" className={styles.link}>
                <Icon name="camera" />
                {account?.photo_path ? t.profile.photoChange : t.profile.photoAdd}
              </Link>
              {account?.photo_path ? <RemovePhoto /> : null}
            </div>
            <p className={styles.muted}>{t.profile.photoHint}</p>
          </div>
        </div>
        <ProfileForm name={account?.display_name ?? ""} timeZone={timeZone} email={user.email} />
      </AccountCard>
    </div>
  );
}
