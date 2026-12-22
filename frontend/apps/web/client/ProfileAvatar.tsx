import { useRef, useState } from 'preact/hooks';
import { ErrorBox, tx } from './researchShared';
import { Icon } from './ui/Icon';
import { profileImage } from './profileImage';

type Identity = { displayName: string; avatar?: string };

export function Avatar({ person, large = false }: { person: Identity; large?: boolean }) {
  return (
    <span class={large ? 'member-avatar' : 'research-avatar'} aria-hidden="true">
      {person.avatar ? (
        <img src={person.avatar} alt="" />
      ) : (
        Array.from(person.displayName.trim())[0] || <Icon name="user-round" />
      )}
    </span>
  );
}

export function AvatarEditor({
  person,
  busy,
  setBusy,
  change,
}: {
  person: Identity;
  busy: boolean;
  setBusy: (value: boolean) => void;
  change: (avatar?: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  async function choose(file: File) {
    setBusy(true);
    setError('');
    try {
      change(await profileImage(file, 'avatar'));
    } catch {
      setError(tx('请使用 10 MB 以内的 JPG、PNG 或 WebP 图片。', 'Choose a JPG, PNG or WebP image up to 10 MB.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div class="avatar-editor">
      <Avatar person={person} large />
      <div>
        <input
          ref={picker}
          type="file"
          hidden
          accept="image/png,image/jpeg,image/webp"
          aria-label={tx('选择头像', 'Choose avatar')}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void choose(file);
          }}
        />
        <div class="research-actions">
          <button class="button" type="button" disabled={busy} onClick={() => picker.current?.click()}>
            <Icon name="image" />
            {busy
              ? tx('处理中…', 'Processing…')
              : person.avatar
                ? tx('更换头像', 'Change avatar')
                : tx('上传头像', 'Upload avatar')}
          </button>
          {person.avatar && (
            <button
              class="text-button"
              type="button"
              disabled={busy}
              onClick={() => {
                setError('');
                change(undefined);
              }}
            >
              {tx('移除', 'Remove')}
            </button>
          )}
        </div>
        <ErrorBox message={error} />
      </div>
    </div>
  );
}
