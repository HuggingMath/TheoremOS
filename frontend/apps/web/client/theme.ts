// Loaded synchronously in <head> before the stylesheet, so the first paint already has the right theme and history width.
import { markHistoryCollapsed, readHistoryCollapsed } from './historyPreference';
import { applyTheme, followThemeChanges } from './themePreference';
import { locale } from '../i18nLocale';

const pageTitle = document.querySelector('title')?.dataset[locale];
if (pageTitle) document.title = pageTitle;
applyTheme();
followThemeChanges();
markHistoryCollapsed(readHistoryCollapsed(() => localStorage));
