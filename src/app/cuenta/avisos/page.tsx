import type { Metadata } from "next";
import { AccountBlock, AccountScreen, InfoList } from "@/features/account/AccountScreen";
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
      <AccountBlock tone="tint" icon="house" title={t.notices.insideTitle}>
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
      </AccountBlock>
      <AccountBlock tone="accent" icon="bell" title={t.notices.outsideTitle}>
        <InfoList
          rows={[
            { icon: "calendar", title: t.notices.calendar, hint: t.notices.calendarHint },
            { icon: "mail", title: t.notices.email, hint: t.notices.emailHint, soon: true },
            { icon: "devices", title: t.notices.push, hint: t.notices.pushHint, soon: true },
          ]}
        />
      </AccountBlock>
    </>
  );
}
