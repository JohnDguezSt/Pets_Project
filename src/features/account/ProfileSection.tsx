import { appear, Block } from "@/design-system/patterns";
import { Avatar } from "@/features/shell/Account";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./Account.module.css";
import { PhotoLink } from "./PhotoLink";
import { ProfileForm } from "./ProfileForm";
import { RemovePhoto } from "./RemovePhoto";

/** Perfil: foto, nombre y zona horaria. En escritorio también es lo primero que se ve en /cuenta. */
export async function ProfileSection({ returnTo }: { returnTo: string }) {
  const user = await requireUser(returnTo);
  const [account, timeZone] = await Promise.all([getMyAccount(user.id), getMyTimeZone(user.id)]);
  const t = getMessages().account;
  return (
    <>
      <Block tone="tint" className={appear}>
        <div className={styles.photo}>
          <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} className={styles.avatar} />
          <div>
            <h2 className={styles.photoTitle}>{t.profile.photoTitle}</h2>
            <p className={styles.muted}>{t.profile.photoHint}</p>
            <div className={styles.actions}>
              <PhotoLink hasPhoto={Boolean(account?.photo_path)} />
              {account?.photo_path ? <RemovePhoto /> : null}
            </div>
          </div>
        </div>
      </Block>
      <Block className={appear}>
        <ProfileForm name={account?.display_name ?? ""} timeZone={timeZone} email={user.email} />
      </Block>
    </>
  );
}
