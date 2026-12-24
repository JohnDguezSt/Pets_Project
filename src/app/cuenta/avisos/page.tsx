import type { Metadata } from "next";
import { AccountCard, AccountScreen, InfoRow } from "@/features/account/AccountScreen";
import { setShowCelebrations, setShowRemembrances } from "@/features/account/actions";
import { NoticeSwitch } from "@/features/account/NoticeSwitch";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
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
  const account = await getMyAccount(user.id);
  return (
    <>
      <AccountCard title={t.notices.insideTitle}>
        <NoticeSwitch
          label={t.notices.celebrations}
          hint={t.notices.celebrationsHint}
          checked={account?.show_celebrations ?? true}
          save={setShowCelebrations}
        />
        <NoticeSwitch
          label={t.notices.remembrances}
          hint={t.notices.remembrancesHint}
          checked={account?.show_remembrances ?? false}
          save={setShowRemembrances}
        />
      </AccountCard>
      <AccountCard title={t.notices.outsideTitle}>
        <InfoRow icon="calendar" tone="teal" title={t.notices.calendar} hint={t.notices.calendarHint} />
        <InfoRow icon="mail" tone="violet" title={t.notices.email} hint={t.notices.emailHint} soon />
        <InfoRow icon="bell" tone="violet" title={t.notices.push} hint={t.notices.pushHint} soon />
      </AccountCard>
    </>
  );
}
