import { Avatar } from "@/features/shell/Account";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./Account.module.css";
import { AccountCard } from "./AccountScreen";
import { PhotoButton } from "./PhotoButton";
import { ProfileForm } from "./ProfileForm";
import { TimeCard } from "./TimeCard";

/** Perfil: tu nombre y tu hora. La foto va en el encabezado; en celular, sobre la primera tarjeta. */
export async function ProfileSection({ returnTo }: { returnTo: string }) {
  const user = await requireUser(returnTo);
  const [account, timeZone] = await Promise.all([getMyAccount(user.id), getMyTimeZone(user.id)]);
  const t = getMessages().account;
  const hasPhoto = Boolean(account?.photo_path);
  return (
    <>
      <div className={styles.card}>
        <div className={styles.face}>
          <Avatar name={account?.display_name} email={user.email} photoPath={account?.photo_path} className={styles.avatar} />
          <PhotoButton hasPhoto={hasPhoto} />
        </div>
        <ProfileForm name={account?.display_name ?? ""} email={user.email} hasPhoto={hasPhoto} />
      </div>
      <AccountCard icon="clock" title={t.profile.timeTitle} info={t.profile.timeZoneHint}>
        <TimeCard timeZone={timeZone} />
      </AccountCard>
    </>
  );
}
