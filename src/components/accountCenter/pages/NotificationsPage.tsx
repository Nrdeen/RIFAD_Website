import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  MessageSquare,
  Receipt,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import type { AccountRoute, Language, NotificationItem } from '../types/account';
import { Button, Card, EmptyState, SegmentedTabs } from '../ui/Primitives';

interface NotificationsPageProps {
  lang: Language;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onToggleRead: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenRoute: (route: AccountRoute) => void;
}

type CategoryFilter = 'all' | NotificationItem['category'];

export function NotificationsPage({
  lang,
  notifications,
  onMarkAllRead,
  onToggleRead,
  onDelete,
  onOpenRoute,
}: NotificationsPageProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  const iconFor = (cat: NotificationItem['category']) => {
    switch (cat) {
      case 'messages':
        return MessageSquare;
      case 'listings':
        return Store;
      case 'financial':
        return Receipt;
      default:
        return ShieldCheck;
    }
  };

  return (
    <Card>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <SegmentedTabs<CategoryFilter>
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: lang === 'ar' ? 'الكل' : 'All', count: notifications.length },
            { id: 'messages', label: lang === 'ar' ? 'الرسائل' : 'Messages' },
            { id: 'listings', label: lang === 'ar' ? 'العروض' : 'Listings' },
            { id: 'financial', label: lang === 'ar' ? 'المالية' : 'Financial' },
            { id: 'system', label: lang === 'ar' ? 'الحساب' : 'Account' },
          ]}
        />
        <Button
          variant="outline"
          size="sm"
          disabled={unreadCount === 0}
          onClick={onMarkAllRead}
        >
          <CheckCheck className="w-4 h-4" strokeWidth={1.75} />
          <span>{lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all read'}</span>
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-5 h-5" strokeWidth={1.75} />}
          title={lang === 'ar' ? 'لا توجد إشعارات' : 'No notifications'}
          description={
            lang === 'ar'
              ? 'ستظهر هنا تنبيهات الرسائل وحالة العروض والمستحقات المالية.'
              : 'Updates on messages, listing reviews, and dues will appear here.'
          }
        />
      ) : (
        <div className="divide-y divide-[#E8E4DC] border border-[#E8E4DC] rounded-xl overflow-hidden">
          {filtered.map((item) => {
            const Icon = iconFor(item.category);
            return (
              <div
                key={item.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition-colors ${
                  item.read
                    ? 'bg-white hover:bg-[#FAF9F6]/65'
                    : 'bg-[#FBF8F1] hover:bg-[#F7F1E4]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                      item.read
                        ? 'bg-[#FAF9F6] border-[#E8E4DC] text-[#7E776B]'
                        : 'bg-white border-[#E0CFAF] text-[#4E3B29]'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {!item.read && (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-[#B5945D] shrink-0"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!item.read) onToggleRead(item.id);
                          onOpenRoute(item.targetRoute);
                        }}
                        className={`text-[13.5px] text-start hover:text-[#4E3B29] transition-colors cursor-pointer ${
                          item.read
                            ? 'font-medium text-[#29251F]'
                            : 'font-semibold text-[#29251F]'
                        }`}
                      >
                        {lang === 'ar' ? item.titleAr : item.titleEn}
                      </button>
                      {!item.read && (
                        <span className="text-[11px] font-medium text-[#7A5922] shrink-0">
                          {lang === 'ar' ? 'جديد' : 'New'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5E584F] mt-1 leading-relaxed max-w-2xl">
                      {lang === 'ar' ? item.bodyAr : item.bodyEn}
                    </p>
                    <p className="text-[11px] text-[#6E675C] mt-1.5">
                      {lang === 'ar' ? item.timeAr : item.timeEn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 sm:self-center pt-1 sm:pt-0">
                  <button
                    type="button"
                    onClick={() => onToggleRead(item.id)}
                    className="h-8 px-2.5 rounded-lg border border-[#E2DDD3] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#4F4940] hover:text-[#29251F] cursor-pointer whitespace-nowrap transition-colors"
                  >
                    {item.read
                      ? lang === 'ar'
                        ? 'تحديد كغير مقروء'
                        : 'Mark unread'
                      : lang === 'ar'
                      ? 'تحديد كمقروء'
                      : 'Mark read'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    title={lang === 'ar' ? 'حذف الإشعار' : 'Delete notification'}
                    aria-label={lang === 'ar' ? 'حذف الإشعار' : 'Delete notification'}
                    className="w-8 h-8 rounded-lg border border-transparent hover:border-[#ECCBC6] flex items-center justify-center text-[#7E776B] hover:text-[#8F2F28] hover:bg-[#FCF0EE] cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
