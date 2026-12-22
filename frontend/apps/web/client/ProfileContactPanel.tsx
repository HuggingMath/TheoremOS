import { useEffect, useState } from 'preact/hooks';
import { tx } from './researchShared';
import { Icon } from './ui/Icon';
import { linkedProofs } from './profileProofs';
import { maxLinks, network, webAddress, type ContactDraft, type ContactInfo } from './profileContacts';

const heading = tx('联系方式与链接', 'Contact & links');
const names = {
  wechat: tx('微信号', 'WeChat ID'),
  email: tx('联系邮箱', 'Contact email'),
  github: 'GitHub',
  linkedin: 'LinkedIn',
};
const icons = { wechat: 'messages-square', email: 'mail', github: 'git-branch', linkedin: 'users' };
export const contactErrors = {
  wechat: tx(
    '微信号可使用字母、数字、下划线和短横线。',
    'Use letters, digits, underscores or hyphens in your WeChat ID.',
  ),
  email: tx('请检查联系邮箱的格式。', 'Enter a valid email address.'),
  github: tx('请填写 GitHub 用户名或个人主页网址。', 'Enter a GitHub username or profile URL.'),
  linkedin: tx(
    '请填写 LinkedIn 用户名或 linkedin.com/in/ 开头的主页网址。',
    'Enter your LinkedIn handle or linkedin.com/in/ profile URL.',
  ),
  url: tx(
    '请为每条链接填写有效网址，例如 https://example.org。',
    'Enter a web address for each link, e.g. https://example.org.',
  ),
  limit: tx(
    '最多可添加 10 个网页链接，包含 GitHub 和 LinkedIn。',
    'Up to 10 web links, including GitHub and LinkedIn.',
  ),
};

function WeChat({ id }: { id: string }) {
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready');
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState('ready'), 2200);
    return () => clearTimeout(timer);
  }, [state]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setState('copied');
    } catch {
      setState('manual');
    }
  }
  const label = tx('复制微信号', 'Copy WeChat ID');
  return (
    <div class="contact-wechat">
      <button type="button" class="contact-row" title={label} aria-label={label + ' ' + id} onClick={copy}>
        <Icon name={icons.wechat} />
        <span role="status">{state === 'copied' ? tx('已复制', 'Copied') : tx('微信', 'WeChat')}</span>
        <span class="contact-detail">{id}</span>
        <Icon name={state === 'copied' ? 'check' : 'copy'} />
      </button>
      {state === 'manual' && (
        <input
          aria-label={tx('手动复制微信号', 'Copy WeChat ID manually')}
          readOnly
          value={id}
          onFocus={e => e.currentTarget.select()}
          ref={input => input?.focus()}
        />
      )}
    </div>
  );
}

export function ProfileContacts({ profile }: { profile: ContactInfo }) {
  const [expanded, setExpanded] = useState(false);
  const { wechat, email, labels } = profile.contact ?? {};
  const links = profile.links.flatMap((href, index) => {
    if (linkedProofs([href]).length) return [];
    const url = webAddress(href);
    if (!url) return [];
    const kind = network(url);
    const host = url.hostname.replace(/^www\./u, '');
    const label = labels?.[index] || (kind ? names[kind] : host);
    const detail = kind
      ? url.pathname.split('/').filter(Boolean).at(-1)
      : labels?.[index]
        ? host
        : url.pathname === '/'
          ? ''
          : url.pathname;
    return (
      <a class="contact-row" href={href} key={index} target="_blank" rel="noopener noreferrer" title={href}>
        <Icon name={kind ? icons[kind] : 'globe'} />
        <span class="contact-label">{label}</span>
        <span class="contact-detail">{detail}</span>
        <Icon name="arrow-up-right" />
      </a>
    );
  });
  if (!wechat && !email && !links.length) return null;
  return (
    <section class="profile-contacts" aria-label={heading}>
      <h2>{heading}</h2>
      <button class="contacts-toggle" type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {heading}
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
      </button>
      {wechat && <WeChat id={wechat} key={wechat} />}
      {email && (
        <a class="contact-row" href={'mailto:' + encodeURIComponent(email).replace('%40', '@')} title={email}>
          <Icon name={icons.email} />
          <span>{tx('邮箱', 'Email')}</span>
          <span class="contact-detail contact-email">{email}</span>
          <Icon name="arrow-up-right" />
        </a>
      )}
      {links}
    </section>
  );
}

export function ContactEditor({
  value,
  change,
  visible,
  error,
}: {
  value: ContactDraft;
  change: (draft: ContactDraft) => void;
  visible: boolean;
  error: string;
}) {
  const total = value.other.length + Number(!!value.github.trim()) + Number(!!value.linkedin.trim());
  const placeholders = {
    wechat: tx('可供同行复制的微信号', 'Your WeChat ID'),
    email: 'name@university.edu',
    github: tx('用户名或个人主页网址', 'Username or profile URL'),
    linkedin: tx('用户名或个人主页网址', 'Handle or profile URL'),
  };
  function edit(index: number, key: 'title' | 'url', text: string) {
    const other = value.other.map((row, i) => (i === index ? { ...row, [key]: text } : row));
    change({ ...value, other });
  }
  return (
    <fieldset class="contact-editor">
      <legend>{heading}</legend>
      <p class="research-field-note">
        {visible
          ? tx('公开主页会显示你填写的联系方式和链接。', 'These details appear on your public profile.')
          : tx('只有你能看到主页和联系方式。', 'Only you can see your profile and contact details.')}
      </p>
      <div class="contact-pair">
        {(['wechat', 'email', 'github', 'linkedin'] as const).map(key => (
          <label key={key}>
            <span>
              <Icon name={icons[key]} />
              {names[key]}
            </span>
            <input
              type={key === 'email' ? 'email' : 'text'}
              aria-label={names[key]}
              value={value[key]}
              autoComplete="off"
              autoCapitalize="none"
              spellcheck={false}
              placeholder={placeholders[key]}
              maxLength={key === 'wechat' ? 64 : key === 'email' ? 254 : 2048}
              onInput={e => change({ ...value, [key]: e.currentTarget.value })}
            />
          </label>
        ))}
      </div>
      {value.other.map((row, index) => (
        <div class="contact-link-edit" key={index}>
          <label>
            {tx('链接名称', 'Link title')}
            <input
              value={row.title}
              aria-label={tx('链接名称', 'Link title') + ' ' + (index + 1)}
              placeholder={tx('如个人网站、Google Scholar', 'Website, Google Scholar…')}
              maxLength={48}
              onInput={e => edit(index, 'title', e.currentTarget.value)}
            />
          </label>
          <label>
            {tx('网址', 'URL')}
            <input
              value={row.url}
              aria-label={tx('网址', 'URL') + ' ' + (index + 1)}
              inputMode="url"
              spellcheck={false}
              autoCapitalize="none"
              placeholder="https://"
              maxLength={2048}
              onInput={e => edit(index, 'url', e.currentTarget.value)}
            />
          </label>
          <button
            type="button"
            class="button"
            aria-label={tx('移除链接', 'Remove link') + ' ' + (row.title || index + 1)}
            onClick={() => change({ ...value, other: value.other.filter((_, i) => i !== index) })}
          >
            <Icon name="trash-2" />
          </button>
        </div>
      ))}
      {total < maxLinks && (
        <button
          type="button"
          class="text-button"
          onClick={() => change({ ...value, other: [...value.other, { title: '', url: '' }] })}
        >
          <Icon name="plus" />
          {tx('添加其他链接', 'Add another link')}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
