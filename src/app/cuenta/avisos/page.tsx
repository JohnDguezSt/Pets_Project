import type { Metadata } from "next";
import { AccountCard, AccountScreen, InfoList } from "@/features/account/AccountScreen";
import { setShowCelebrations, setShowRemembrances } from "@/features/account/actions";
import { NoticeSwitch } from "@/features/account/NoticeSwitch";
import { NoticePreview } from "@/features/account/Previews";
import { characterOf } from "@/features/characters/character";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { listMyAnimals, listMyPastAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";

const t = getMessages().account;

export const metadata: Metadata = { title: t.sections.notices.title, robots: { index: false } };

export default function NoticesPage() {
  return (
    <AccountScreen section="notices">
      <Notices />
    </AccountScreen>
  );
}

async function Notices() {
  const user = await requireUser("/cuenta/avisos");
  const [account, pets, past] = await Promise.all([getMyAccount(user.id), listMyAnimals(), listMyPastAnimals()]);
  // De muestra, una que ya tenga su foto o su personaje.
  const pet = pets.find(({ photoUrl }) => photoUrl) ?? pets.find(characterOf) ?? pets[0];
  const gone = past.find(({ status }) => status === "deceased");
  return (
    <>
      <AccountCard icon="house" title={t.notices.insideTitle}>
        <NoticeSwitch
          label={t.notices.celebrations}
          hint={t.notices.celebrationsHint}
          checked={account?.show_celebrations ?? true}
          save={setShowCelebrations}
          preview={
            pet ? (
              <NoticePreview text={getMessages().celebrations.birthday(pet.name)} photoUrl={pet.photoUrl} character={characterOf(pet)} />
            ) : null
          }
        />
        <NoticeSwitch
          label={t.notices.remembrances}
          hint={t.notices.remembrancesHint}
          checked={account?.show_remembrances ?? false}
          save={setShowRemembrances}
          preview={gone ? <NoticePreview calm text={getMessages().farewell.anniversary.title(gone.name, 1)} photoUrl={gone.photoUrl} /> : null}
        />
      </AccountCard>
      <AccountCard icon="bell" title={t.notices.outsideTitle}>
        <InfoList
          rows={[
            { icon: "calendar", title: t.notices.calendar, hint: t.notices.calendarHint },
            { icon: "mail", title: t.notices.email, hint: t.notices.emailHint, soon: true },
            { icon: "devices", title: t.notices.push, hint: t.notices.pushHint, soon: true },
          ]}
        />
      </AccountCard>
    </>
  );
}
