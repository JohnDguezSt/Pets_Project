"use client";

import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { closeOtherSessions } from "./actions";
import { ConfirmAction } from "./ConfirmAction";

export function OtherSessions() {
  const t = getMessages().account.security;
  return (
    <ConfirmAction
      trigger={(open) => (
        <Button variant="secondary" block="mobile" aria-haspopup="dialog" onClick={open}>
          <Icon name="logOut" />
          {t.sessionsButton}
        </Button>
      )}
      title={t.sessionsConfirmTitle}
      icon="logOut"
      text={t.sessionsConfirmText}
      confirm={t.sessionsConfirm}
      pendingLabel={t.sessionsClosing}
      done={t.sessionsClosed}
      action={closeOtherSessions}
    />
  );
}
