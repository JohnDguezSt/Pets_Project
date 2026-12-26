"use client";

import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./Account.module.css";
import { removeMyPhoto } from "./actions";
import { ConfirmAction } from "./ConfirmAction";

export function RemovePhoto() {
  const t = getMessages().account.profile;
  return (
    <ConfirmAction
      trigger={(open) => (
        <button type="button" className={styles.link} aria-haspopup="dialog" onClick={open}>
          <Icon name="trash" />
          {t.photoRemove}
        </button>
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
