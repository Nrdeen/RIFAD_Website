import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { isDashboardTab, parseUrlToRoute, routeToUrl } from '../../src/lib/router';

test('router supports /profile and post-login dashboard tabs: command, subscription, settings, notifications', () => {
  const profileRoute = parseUrlToRoute('/profile');
  assert.equal(profileRoute.page, 'dashboard');
  assert.equal(profileRoute.dashboardTab, 'profile');
  assert.equal(routeToUrl(profileRoute), '/profile');

  for (const tab of ['command', 'subscription', 'settings', 'notifications'] as const) {
    assert.equal(isDashboardTab(tab), true, `${tab} should be a valid dashboard tab`);
    const route = parseUrlToRoute(`/dashboard/${tab}`);
    assert.equal(route.page, 'dashboard');
    assert.equal(route.dashboardTab, tab);
    assert.equal(routeToUrl(route), `/dashboard/${tab}`);
  }
});

test('i18n defines complete post-login account and notification keys in Arabic and English', () => {
  const i18nSrc = readFileSync(resolve(process.cwd(), 'src/lib/i18n.tsx'), 'utf8');

  assert.match(i18nSrc, /menuProfile:\s*'الملف الشخصي'/);
  assert.match(i18nSrc, /menuCommandCenter:\s*'مركز قيادة حلالي'/);
  assert.match(i18nSrc, /menuSellerDashboard:\s*'لوحة البائع'/);
  assert.match(i18nSrc, /menuReports:\s*'تقاريري'/);
  assert.match(i18nSrc, /menuSubscriptionShort:\s*'اشتراكي'/);
  assert.match(i18nSrc, /roleMemberShort:\s*'عضو'/);
  assert.match(i18nSrc, /tierBaseLabel:\s*'أصيل'/);
  assert.match(i18nSrc, /menuNotifications:\s*'الإشعارات'/);
  assert.match(i18nSrc, /memberBadge:\s*'عضو رِفاد'/);
  assert.match(i18nSrc, /viewAllNotifications:\s*'عرض كل الإشعارات'/);

  assert.match(i18nSrc, /menuProfile:\s*'My Profile'/);
  assert.match(i18nSrc, /menuCommandCenter:\s*'Herd Command Center'/);
  assert.match(i18nSrc, /menuSellerDashboard:\s*'Seller Dashboard'/);
  assert.match(i18nSrc, /menuReports:\s*'My Reports'/);
  assert.match(i18nSrc, /menuSubscriptionShort:\s*'My Subscription'/);
  assert.match(i18nSrc, /viewAllNotifications:\s*'View all notifications'/);
});

test('Header implements Munaqiya-aligned post-login pill trigger, notification popover footer, account menu items, and mobile account drawer', () => {
  const headerSrc = readFileSync(resolve(process.cwd(), 'src/components/Header.tsx'), 'utf8');

  // Initials avatar helper & trigger styling
  assert.match(headerSrc, /function getUserInitials/);
  assert.match(headerSrc, /className="souq-login souq-avatar-trigger"/);
  assert.match(headerSrc, /<span>\{t\.myAccount\}<\/span>/);

  // Notification bell footer navigates to full notifications center
  assert.match(headerSrc, /handleNav\('dashboard', \{ dashboardTab: 'notifications' \}\)/);
  assert.match(headerSrc, /\{t\.viewAllNotifications\}/);

  // Account dropdown: profile + optional admin (RBAC); deeper sections live in Account Center nav.
  const menuBlock = headerSrc.slice(
    headerSrc.indexOf('const accountMenuItems'),
    headerSrc.indexOf('const cancelHoverClose'),
  );
  assert.match(menuBlock, /key: 'profile'/);
  assert.doesNotMatch(menuBlock, /key: 'command'/);
  assert.doesNotMatch(menuBlock, /key: 'my-listings'/);
  assert.doesNotMatch(menuBlock, /key: 'analytics'/);
  assert.doesNotMatch(menuBlock, /key: 'messages'/);
  assert.doesNotMatch(menuBlock, /key: 'subscription'/);
  assert.match(menuBlock, /hasAdminNav/);

  // Mobile drawer post-login user badge & links
  assert.match(headerSrc, /key=\{`mob-\$\{item\.key\}`\}/);
  assert.match(headerSrc, /\{t\.memberBadge\}/);
});

test('DashboardView implements subscription, settings, and notifications tabs with Google/Facebook linking and logout-all support', () => {
  const dashSrc = readFileSync(resolve(process.cwd(), 'src/components/DashboardView.tsx'), 'utf8');
  const apiSrc = readFileSync(resolve(process.cwd(), 'src/lib/api.ts'), 'utf8');

  assert.match(apiSrc, /logoutAll:\s*\(\)\s*=>\s*apiFetch<\{\s*ok:\s*boolean\s*\}>\('\/api\/v1\/auth\/logout-all'/);
  assert.match(dashSrc, /\{activeTab === 'subscription' && \(/);
  assert.match(dashSrc, /\{activeTab === 'settings' && \(/);
  assert.match(dashSrc, /\{activeTab === 'notifications' && \(/);
  assert.match(dashSrc, /handleSaveAccountSettings/);
  assert.match(dashSrc, /handleStartAuthenticatedFacebookLink/);
  assert.match(dashSrc, /handleLogoutAllDevices/);
  assert.match(dashSrc, /api\.logoutAll\(\)/);
});
