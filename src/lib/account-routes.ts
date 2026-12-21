import type { DashboardTab } from './router';
import type { AccountRoute } from '../components/accountCenter/types/account';

const ACCOUNT_ROUTE_IDS = new Set<AccountRoute>([
  'overview',
  'profile',
  'halali',
  'seller',
  'reports',
  'messages',
  'subscription',
  'dues',
  'favorites',
  'notifications',
  'settings',
]);

export function isAccountRoute(value: string | null | undefined): value is AccountRoute {
  return Boolean(value && ACCOUNT_ROUTE_IDS.has(value as AccountRoute));
}

export function dashboardTabToAccountRoute(tab: DashboardTab | null): AccountRoute {
  switch (tab) {
    case 'command':
      return 'halali';
    case 'my-listings':
      return 'seller';
    case 'financials':
      return 'dues';
    case 'profile':
      return 'profile';
    case 'favorites':
    case 'likes':
      return 'favorites';
    case 'messages':
      return 'messages';
    case 'subscription':
      return 'subscription';
    case 'settings':
      return 'settings';
    case 'notifications':
      return 'notifications';
    case 'analytics':
      return 'reports';
    default:
      return 'overview';
  }
}

export function accountRouteToDashboardTab(route: AccountRoute): DashboardTab | null {
  switch (route) {
    case 'overview':
      return null;
    case 'halali':
      return 'command';
    case 'seller':
      return 'my-listings';
    case 'dues':
      return 'financials';
    case 'reports':
      return 'analytics';
    default:
      return route as DashboardTab;
  }
}