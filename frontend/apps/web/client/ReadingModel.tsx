import { locale } from '../i18nLocale';
import type { ReadingAccess } from './ReadingRoom';
const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
export type Settings = { providerId: string; model: string; key: string };
export type ModelAccess = Pick<ReadingAccess, 'providers' | 'providerId' | 'model' | 'hasKey'>;
export function modelChoice(access: ModelAccess, settings: Settings) {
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
  textOnly,
}: {
  access: ModelAccess;
  textOnly?: boolean;
  settings: Settings;
  onSettings: (value: Settings) => void;
  done: () => void;
}) {
  const { provider, model, providerId } = modelChoice(access, settings);
  return (
    <div class="reader-config">
      {!access.providers.length && (
        <p role="alert">
          {textOnly
            ? tx(
                '当前账号没有可用的模型服务，可以直接补充文字讲解。',
                'No model is configured. You can write an explanation directly.',
              )
            : tx(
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
      {!textOnly && (
        <small>{tx('手写照片需要支持图片输入的模型。', 'Handwriting requires an image-capable model.')}</small>
      )}
      <button type="button" onClick={done}>
        {tx('完成', 'Done')}
      </button>
    </div>
  );
}
