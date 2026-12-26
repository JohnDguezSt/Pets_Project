"use client";

import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { removeMyPhoto } from "./actions";
import { ConfirmAction } from "./ConfirmAction";

export function RemovePhoto() {
  const t = getMessages().account.profile;
  return (
    <ConfirmAction
      trigger={(open) => (
        <Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={open}>
          <Icon name="trash" />
          {t.photoRemove}
        </Button>
      )}
      title={t.photoRemoveTitle}
      icon="camera"
      text={t.photoRemoveText}
      confirm={t.photoRemove}
      pendingLabel={t.photoRemoving}
      danger
      action={removeMyPhoto}
    />
  );
}
