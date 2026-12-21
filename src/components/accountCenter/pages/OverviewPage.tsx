import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCircle2,
  Eye,
  Heart,
  MessageSquare,
  Plus,
  Receipt,
  Store,
} from 'lucide-react';
import { formatNumber, formatSar } from '../catalog/format';
import type {
  AccountRoute,
  Conversation,
  FinancialDue,
  Language,
  LivestockListing,
  UserProfile,
  UserRole,
} from '../types/account';
import { AccountListingCard } from '../adapters/AccountListingCard';
import {
  Button,
  Card,
  SectionHeader,
  StatTile,
  StatusText,
} from '../ui/Primitives';

interface OverviewPageProps {
  lang: Language;
  role: UserRole;
  profile: UserProfile;
  listings: LivestockListing[];
  favorites: LivestockListing[];
  conversations: Conversation[];
  dues: FinancialDue[];
  unreadNotifications: number;
  onNavigate: (route: AccountRoute) => void;
  onCreateListing: () => void;
}

export function OverviewPage({
  lang,
  role,
  profile,
  listings,
  favorites,
  conversations,
  dues,
  unreadNotifications,
  onNavigate,
  onCreateListing,
}: OverviewPageProps) {
  const canSell = role === 'seller' || role === 'breeder' || role === 'admin';
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const activeCount = listings.filter((l) => l.status === 'active').length;
  const pendingCount = listings.filter((l) => l.status === 'pending').length;
  const totalViews = listings.reduce((sum, l) => sum + l.views, 0);
  const unreadMessages = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const outstandingSar = dues
    .filter((d) => d.status === 'outstanding')
    .reduce((sum, d) => sum + d.commissionSar, 0);

  const firstName = lang === 'ar' ? profile.firstNameAr : profile.firstNameEn;
  const completionItems = [
    {
      done: profile.phoneVerified,
      label: lang === 'ar' ? 'تأكيد رقم الجوال' : 'Phone verified',
    },
    {
      done: profile.identityVerified,
      label: lang === 'ar' ? 'توثيق الهوية الوطنية' : 'Identity verified',
    },
    {
      done: profile.breederVerified,
      label: lang === 'ar' ? 'اعتماد صفة المربّي' : 'Breeder status',
    },
    {
      done: Boolean(profile.bioAr && profile.farmNameAr),
      label: lang === 'ar' ? 'استكمال نبذة المراح' : 'Ranch profile completed',
    },
  ];
  const completedCount = completionItems.filter((i) => i.done).length;
  const pct = Math.round((completedCount / completionItems.length) * 100);

  return (
    <div className="space-y-5">
      {/* Compact Welcome & Account Completion */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h2 className="text-[17px] font-semibold text-[#29251F]">
              {lang === 'ar' ? `أهلاً بك، ${firstName}` : `Welcome back, ${firstName}`}
            </h2>
            <p className="text-[13px] text-[#6E675C] leading-relaxed tabular-nums">
              {canSell
                ? lang === 'ar'
                  ? `إعلانات نشطة: ${activeCount} · قيد المراجعة: ${pendingCount} · رسائل غير مقروءة: ${unreadMessages}`
                  : `Active listings: ${activeCount} · Pending review: ${pendingCount} · Unread messages: ${unreadMessages}`
                : lang === 'ar'
                ? `المحفوظات في المفضلة: ${favorites.length} · رسائل غير مقروءة: ${unreadMessages}`
                : `Saved in favorites: ${favorites.length} · Unread messages: ${unreadMessages}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canSell ? (
              <Button onClick={onCreateListing}>
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span>{lang === 'ar' ? 'إضافة إعلان' : 'New listing'}</span>
              </Button>
            ) : (
              <Button onClick={() => onNavigate('favorites')}>
                <Heart className="w-4 h-4" strokeWidth={1.75} />
                <span>{lang === 'ar' ? 'تصفح المفضلة' : 'View favorites'}</span>
              </Button>
            )}
            <Button variant="outline" onClick={() => onNavigate('profile')}>
              <span>{lang === 'ar' ? 'الملف الشخصي' : 'Edit profile'}</span>
            </Button>
          </div>
        </div>

        {/* Account Completion Bar */}
        <div className="mt-4 pt-4 border-t border-[#ECE7DE]">
          <div className="flex items-center justify-between gap-2 text-xs mb-2">
            <span className="font-medium text-[#29251F]">
              {lang === 'ar' ? 'اكتمال بيانات الحساب والتوثيق' : 'Account & verification completeness'}
            </span>
            <span className="font-numeric font-semibold text-[#4E3B29]">{pct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#EFECE5] overflow-hidden">
            <div
              className="h-full bg-[#B5945D] rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#6E675C]">
            {completionItems.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${
                    item.done ? 'text-[#245940]' : 'text-[#C4BDB1]'
                  }`}
                  strokeWidth={1.85}
                />
                <span className={item.done ? 'text-[#29251F]' : 'text-[#6E675C]'}>
                  {item.label}
                </span>
              </span>
            ))}
          </div>
        </div>
      </Card>

      {/* Compact Statistical Cards with Crisp Outline Icons */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5">
        {canSell ? (
          <>
            <StatTile
              label={lang === 'ar' ? 'الإعلانات النشطة' : 'Active listings'}
              value={formatNumber(activeCount)}
              meta={
                lang === 'ar'
                  ? `قيد المراجعة: ${pendingCount}`
                  : `${pendingCount} pending review`
              }
              icon={<Store className="w-4 h-4" strokeWidth={1.75} />}
              onClick={() => onNavigate('seller')}
            />
            <StatTile
              label={lang === 'ar' ? 'إجمالي المشاهدات' : 'Total views'}
              value={formatNumber(totalViews)}
              meta={lang === 'ar' ? 'آخر 30 يوماً' : 'Last 30 days'}
              icon={<Eye className="w-4 h-4" strokeWidth={1.75} />}
              onClick={() => onNavigate('halali')}
            />
          </>
        ) : (
          <>
            <StatTile
              label={lang === 'ar' ? 'المحفوظات' : 'Saved listings'}
              value={formatNumber(favorites.length)}
              meta={lang === 'ar' ? 'جاهزة للمقارنة' : 'Ready to compare'}
              icon={<Heart className="w-4 h-4" strokeWidth={1.75} />}
              onClick={() => onNavigate('favorites')}
            />
            <StatTile
              label={lang === 'ar' ? 'التنبيهات' : 'Unread alerts'}
              value={formatNumber(unreadNotifications)}
              meta={lang === 'ar' ? 'غير مقروءة' : 'Unread updates'}
              icon={<Bell className="w-4 h-4" strokeWidth={1.75} />}
              highlight={unreadNotifications > 0}
              onClick={() => onNavigate('notifications')}
            />
          </>
        )}
        <StatTile
          label={lang === 'ar' ? 'رسائل غير مقروءة' : 'Unread messages'}
          value={formatNumber(unreadMessages)}
          meta={
            lang === 'ar'
              ? `من ${conversations.length} محادثات`
              : `${conversations.length} conversations`
          }
          icon={<MessageSquare className="w-4 h-4" strokeWidth={1.75} />}
          highlight={unreadMessages > 0}
          onClick={() => onNavigate('messages')}
        />
        <StatTile
          label={lang === 'ar' ? 'المستحقات القائمة' : 'Outstanding dues'}
          value={formatSar(outstandingSar, lang)}
          meta={
            outstandingSar > 0
              ? lang === 'ar'
                ? 'بانتظار السداد'
                : 'Action pending'
              : lang === 'ar'
              ? 'لا توجد مبالغ قائمة'
              : 'All settled'
          }
          icon={<Receipt className="w-4 h-4" strokeWidth={1.75} />}
          highlight={outstandingSar > 0}
          onClick={() => onNavigate('dues')}
        />
      </div>

      {/* Compact Recent Messages + Quick Actions Split */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-4 sm:gap-5 items-stretch">
        <Card className="flex flex-col">
          <SectionHeader
            title={lang === 'ar' ? 'الرسائل الأخيرة' : 'Recent messages'}
            action={
              <button
                type="button"
                onClick={() => onNavigate('messages')}
                className="text-xs font-medium text-[#4E3B29] hover:text-[#34271D] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{lang === 'ar' ? 'عرض الكل' : 'View all'}</span>
                <ArrowIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            }
          />
          <div className="mt-3 divide-y divide-[#ECE7DE] border border-[#ECE7DE] rounded-xl overflow-hidden flex-1">
            {conversations.map((conv) => {
              const lastMsg = conv.messages[conv.messages.length - 1];
              const unread = conv.unreadCount > 0;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onNavigate('messages')}
                  className={`w-full px-3.5 py-3 flex items-start justify-between gap-3 text-start transition-colors cursor-pointer ${
                    unread
                      ? 'bg-[#FBF8F1] hover:bg-[#F7F1E4]'
                      : 'bg-white hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 ${
                        unread
                          ? 'bg-[#4E3B29] text-white'
                          : 'bg-[#F3EBDD] text-[#4E3B29]'
                      }`}
                    >
                      {conv.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[13px]">
                        <span className="font-semibold text-[#29251F] truncate">
                          {lang === 'ar' ? conv.participantNameAr : conv.participantNameEn}
                        </span>
                        <span className="text-[11px] text-[#7D766A] shrink-0">
                          {lang === 'ar' ? conv.participantRoleAr : conv.participantRoleEn}
                        </span>
                      </div>
                      <p className="text-xs text-[#5E584F] mt-0.5 truncate max-w-md">
                        {lang === 'ar' ? lastMsg?.textAr : lastMsg?.textEn}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[11px] text-[#756F65] whitespace-nowrap">
                      {lang === 'ar' ? conv.lastActiveAr : conv.lastActiveEn}
                    </span>
                    {unread && (
                      <span className="text-[10.5px] font-semibold bg-[#4E3B29] text-white px-1.5 py-0.5 rounded-md tabular-nums leading-none">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-4">
          <div>
            <SectionHeader title={lang === 'ar' ? 'إجراءات سريعة' : 'Quick actions'} />
            <div className="mt-3 divide-y divide-[#ECE7DE]">
              {[
                ...(canSell
                  ? [
                      {
                        icon: Store,
                        label: lang === 'ar' ? 'إدارة إعلاناتي النشطة' : 'Manage active listings',
                        meta:
                          pendingCount > 0
                            ? lang === 'ar'
                              ? `${pendingCount} معلّق`
                              : `${pendingCount} pending`
                            : undefined,
                        route: 'seller' as AccountRoute,
                      },
                    ]
                  : []),
                {
                  icon: MessageSquare,
                  label: lang === 'ar' ? 'فتح صندوق الرسائل' : 'Open message inbox',
                  meta:
                    unreadMessages > 0
                      ? lang === 'ar'
                        ? `${unreadMessages} جديدة`
                        : `${unreadMessages} unread`
                      : undefined,
                  route: 'messages' as AccountRoute,
                },
                {
                  icon: Heart,
                  label: lang === 'ar' ? 'مراجعة المفضلة' : 'Review favorites',
                  route: 'favorites' as AccountRoute,
                },
                {
                  icon: Receipt,
                  label: lang === 'ar' ? 'المستحقات والعمولات' : 'Dues & commissions',
                  meta: outstandingSar > 0 ? formatSar(outstandingSar, lang) : undefined,
                  route: 'dues' as AccountRoute,
                },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    type="button"
                    onClick={() => onNavigate(action.route)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-[13px] text-[#29251F] hover:text-[#4E3B29] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#787166] shrink-0" strokeWidth={1.75} />
                      <span className="truncate font-medium">{action.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {action.meta && (
                        <span className="text-[11px] font-medium text-[#865812] tabular-nums whitespace-nowrap">
                          {action.meta}
                        </span>
                      )}
                      <ArrowIcon className="w-3.5 h-3.5 text-[#8F887C]" strokeWidth={1.75} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3.5 border-t border-[#ECE7DE] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-[#6E675C]">
                {lang === 'ar' ? 'حالة الحساب:' : 'Status:'}
              </span>
              <StatusText
                tone="success"
                label={lang === 'ar' ? 'موثّق ومنتظم' : 'Verified & active'}
              />
            </div>
            <Button variant="secondary" size="sm" onClick={() => onNavigate('dues')}>
              {lang === 'ar' ? 'المستحقات' : 'Dues'}
            </Button>
          </div>
        </Card>
      </div>

      {/* Recent / Saved Listings — Uses temporary AccountListingCard adapter (replace during integration) */}
      <Card>
        <SectionHeader
          title={
            canSell
              ? lang === 'ar'
                ? 'أحدث الإعلانات المسجلة'
                : 'Recent listings'
              : lang === 'ar'
              ? 'مختارات من المفضلة'
              : 'Saved highlights'
          }
          action={
            <button
              type="button"
              onClick={() => onNavigate(canSell ? 'seller' : 'favorites')}
              className="text-xs font-medium text-[#4E3B29] hover:text-[#34271D] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{lang === 'ar' ? 'عرض الكل' : 'View all'}</span>
              <ArrowIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          }
        />
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(canSell ? listings : favorites).slice(0, 3).map((item) => (
            <AccountListingCard
              key={item.id}
              listing={item}
              lang={lang}
              variant="grid"
              onClick={() => onNavigate(canSell ? 'seller' : 'favorites')}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}
