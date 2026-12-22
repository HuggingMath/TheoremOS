import { describe, expect, it } from 'vitest';
import { contactDraft, contactPayload } from '../apps/web/client/profileContacts';

describe('researcher profile contact links', () => {
  it('normalizes handles and bare web addresses and keeps labels with their links when editing', () => {
    const draft = contactDraft({ links: [] });
    draft.github = '@leanprover';
    draft.linkedin = 'example-person';
    draft.wechat = ' math_demo ';
    draft.email = 'math@example.org';
    draft.other = [
      { title: ' 个人网站 ', url: 'math.example.org' },
      { title: '', url: '' },
    ];
    const saved = {
      links: [
        'https://github.com/leanprover',
        'https://www.linkedin.com/in/example-person',
        'https://math.example.org',
      ],
      contact: { wechat: 'math_demo', email: 'math@example.org', labels: ['', '', '个人网站'] },
    };
    expect(contactPayload(draft)).toEqual(saved);
    const edited = contactDraft(saved);
    edited.github = '';
    expect(contactPayload(edited)).toEqual({
      links: saved.links.slice(1),
      contact: { ...saved.contact, labels: ['', '个人网站'] },
    });
  });

  it('preserves old links including repositories and second accounts without mistaking them for profiles', () => {
    const links = [
      'https://github.com/leanprover/',
      'https://cn.linkedin.com/in/example/',
      'https://github.com/leanprover/lean4',
      'https://github.com/another',
    ];
    const draft = contactDraft({ links });
    expect(draft.github).toBe(links[0]);
    expect(draft.linkedin).toBe(links[1]);
    expect(contactPayload(draft)).toEqual({ links, contact: {} });
  });

  it('rejects incomplete contacts, non-web links and URLs for the wrong social network', () => {
    const blank = contactDraft({ links: [] });
    for (const url of ['', 'invalid', 'javascript:void(0)', 'https://person@example.org']) {
      expect(contactPayload({ ...blank, other: [{ title: '主页', url }] })).toEqual({ error: 'url' });
    }
    expect(contactPayload({ ...blank, github: 'github.com.example.org/user' })).toEqual({ error: 'github' });
    expect(contactPayload({ ...blank, linkedin: 'linkedin.com/company/demo' })).toEqual({ error: 'linkedin' });
    expect(contactPayload({ ...blank, wechat: 'a b' })).toEqual({ error: 'wechat' });
    expect(contactPayload({ ...blank, email: 'invalid' })).toEqual({ error: 'email' });
    const other = Array.from({ length: 10 }, () => ({ title: '', url: 'example.org' }));
    expect(contactPayload({ ...blank, github: 'leanprover', other })).toEqual({ error: 'limit' });
  });
});
