import { locale } from '../i18n';
import type { ReadingAccess } from './ReadingRoom';
const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
export type Settings = { providerId: string; model: string; key: string };
export function modelChoice(access: ReadingAccess, settings: Settings) {
  const active = access.providers.find(p => p.id === access.providerId) ?? access.providers[0];
  const providerId = settings.providerId || active?.id || '';
  const provider = access.providers.find(p => p.id === providerId);
  const model =
    settings.model.trim() || (providerId === access.providerId ? access.model : provider?.defaultModel) || '';
  const needsKey =
    provider?.key === 'required' && !(providerId === access.providerId && access.hasKey) && !settings.key.trim();
  return { providerId, provider, model, needsKey };
}
export function ReadingModel({
  access,
  settings,
  onSettings,
  done,
}: {
  access: ReadingAccess;
  settings: Settings;
  onSettings: (value: Settings) => void;
  done: () => void;
}) {
  const { provider, model, providerId } = modelChoice(access, settings);
  return (
    <div class="reader-config">
      {!access.providers.length && (
        <p role="alert">
          {tx(
            '当前未配置模型服务，手稿可手动录入并保存在本机。',
            'No provider configured. You can enter and save notes locally.',
          )}
        </p>
      )}
      <label>
        {tx('模型服务', 'Provider')}
        <select
          value={providerId}
          disabled={!access.providers.length}
          onChange={e => onSettings({ providerId: e.currentTarget.value, model: '', key: '' })}
        >
          {access.providers.map(p => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tx('模型名称', 'Model')}
        <input
          value={settings.model}
          placeholder={model}
          onInput={e => onSettings({ ...settings, providerId, model: e.currentTarget.value })}
        />
      </label>
      <label>
        API Key
        <input
          type="password"
          autoComplete="off"
          value={settings.key}
          disabled={!provider}
          onInput={e => onSettings({ ...settings, providerId, key: e.currentTarget.value })}
          placeholder={
            provider && (provider.key !== 'required' || (providerId === access.providerId && access.hasKey))
              ? tx('使用已配置的密钥', 'Configured key')
              : tx('本次使用', 'This session')
          }
        />
      </label>
      <small>{tx('手写照片需要支持图片输入的模型。', 'Handwriting requires an image-capable model.')}</small>
      <button type="button" onClick={done}>
        {tx('完成', 'Done')}
      </button>
    </div>
  );
}
