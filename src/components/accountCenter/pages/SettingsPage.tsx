import React, { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import type { ActiveSession, Language } from '../types/account';
import {
  Button,
  Card,
  Field,
  InlineNotice,
  Input,
  PasswordInput,
  SectionHeader,
  Select,
  StatusText,
  Switch,
} from '../ui/Primitives';

interface SettingsPageProps {
  lang: Language;
  sessions: ActiveSession[];
  onLanguageChange: (lang: Language) => void;
  onNotify: (msg: string) => void;
  onChangePassword?: (currentPassword: string, newPassword: string) => Promise<void>;
}

export function SettingsPage({
  lang,
  sessions,
  onLanguageChange,
  onNotify,
  onChangePassword,
}: SettingsPageProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const [prefs, setPrefs] = useState({
    showPhoneToVerified: true,
    allowDirectMessages: true,
    showCityOnListings: true,
    msgAlerts: true,
    listingAlerts: true,
    financialAlerts: true,
    weeklyDigest: false,
  });

  const onLabel = lang === 'ar' ? 'مفعّل' : 'On';
  const offLabel = lang === 'ar' ? 'متوقف' : 'Off';

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSuccess('');
    if (!currentPassword || newPassword.length < 8) {
      setPwError(
        lang === 'ar'
          ? 'يرجى إدخال كلمة المرور الحالية وكلمة مرور جديدة من 8 أحرف على الأقل.'
          : 'Enter your current password and a new password of at least 8 characters.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError(
        lang === 'ar'
          ? 'كلمتا المرور غير متطابقتين.'
          : 'The new passwords do not match.'
      );
      return;
    }
    if (!onChangePassword) {
      setPwError(
        lang === 'ar' ? 'تعذر تحديث كلمة المرور حالياً.' : 'Password update is unavailable.',
      );
      return;
    }
    try {
      setPwError('');
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(
        lang === 'ar' ? 'تم تحديث كلمة المرور بنجاح.' : 'Password updated successfully.',
      );
      onNotify(lang === 'ar' ? 'تم تحديث كلمة المرور' : 'Password updated');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Password update failed';
      setPwError(message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Language & Preferences */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'تفضيلات الحساب واللغة' : 'Account & language preferences'}
          description={
            lang === 'ar'
              ? 'اختر لغة الواجهة واتجاه العرض المفضل لديك.'
              : 'Choose your preferred interface language and reading direction.'
          }
        />
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={lang === 'ar' ? 'لغة المنصة' : 'Display language'}>
            <Select
              value={lang}
              onChange={(e) => onLanguageChange(e.target.value as Language)}
            >
              <option value="ar">العربية (RTL)</option>
              <option value="en">English (LTR)</option>
            </Select>
          </Field>
          <Field
            label={lang === 'ar' ? 'العملة الافتراضية' : 'Default currency'}
            readOnlyLabel={lang === 'ar' ? 'للقراءة فقط' : 'Read-only'}
          >
            <Input value="SAR — الريال السعودي" disabled />
          </Field>
        </div>
      </Card>

      {/* Change Password */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'تغيير كلمة المرور' : 'Change password'}
          description={
            lang === 'ar'
              ? 'استخدم كلمة مرور قوية لا تقل عن 8 أحرف ولا تستخدمها في مواقع أخرى.'
              : 'Use a strong password of at least 8 characters that you do not reuse elsewhere.'
          }
        />
        <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
          {pwError && <InlineNotice tone="danger">{pwError}</InlineNotice>}
          {pwSuccess && <InlineNotice tone="success">{pwSuccess}</InlineNotice>}
          <Field label={lang === 'ar' ? 'كلمة المرور الحالية' : 'Current password'}>
            <PasswordInput
              lang={lang}
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (pwError) setPwError('');
              }}
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'كلمة المرور الجديدة' : 'New password'}>
              <PasswordInput
                lang={lang}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (pwError) setPwError('');
                }}
                placeholder="••••••••"
                autoComplete="new-password"
              />
            </Field>
            <Field label={lang === 'ar' ? 'تأكيد كلمة المرور الجديدة' : 'Confirm new password'}>
              <PasswordInput
                lang={lang}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (pwError) setPwError('');
                }}
                placeholder="••••••••"
                autoComplete="new-password"
              />
            </Field>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EFECE5]">
            <span className="text-xs text-[#6E675C]">
              {lang === 'ar'
                ? 'نموذج معاينة فقط — لا يتم إرسال أو حفظ كلمات مرور.'
                : 'Preview form only — passwords are not transmitted or stored.'}
            </span>
            <Button type="submit" className="sm:w-auto w-full">
              {lang === 'ar' ? 'حفظ التغييرات' : 'Save changes'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Privacy Settings */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'الخصوصية والتواصل' : 'Privacy controls'}
        />
        <div className="mt-3 divide-y divide-[#EFECE5]">
          <Switch
            checked={prefs.showPhoneToVerified}
            onChange={(v) => setPrefs((p) => ({ ...p, showPhoneToVerified: v }))}
            stateLabelOn={onLabel}
            stateLabelOff={offLabel}
            label={
              lang === 'ar'
                ? 'إظهار رقم التواصل للأعضاء الموثّقين فقط'
                : 'Show phone number to verified members only'
            }
            description={
              lang === 'ar'
                ? 'يحد من الرسائل غير المرغوب فيها ويحفظ خصوصية رقمك.'
                : 'Limits unsolicited outreach while keeping deals accessible.'
            }
          />
          <Switch
            checked={prefs.allowDirectMessages}
            onChange={(v) => setPrefs((p) => ({ ...p, allowDirectMessages: v }))}
            stateLabelOn={onLabel}
            stateLabelOff={offLabel}
            label={lang === 'ar' ? 'السماح بالرسائل الخاصة المباشرة' : 'Allow direct private messages'}
            description={
              lang === 'ar'
                ? 'يمكّن المشترين والمربّين من مراسلتك من داخل العروض.'
                : 'Lets buyers and breeders contact you from your listings.'
            }
          />
          <Switch
            checked={prefs.showCityOnListings}
            onChange={(v) => setPrefs((p) => ({ ...p, showCityOnListings: v }))}
            stateLabelOn={onLabel}
            stateLabelOff={offLabel}
            label={lang === 'ar' ? 'عرض المدينة في ملف المراح' : 'Display city on stud profile'}
          />
        </div>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'تفضيلات الإشعارات' : 'Notification preferences'}
        />
        <div className="mt-3 divide-y divide-[#EFECE5]">
          <Switch
            checked={prefs.msgAlerts}
            onChange={(v) => setPrefs((p) => ({ ...p, msgAlerts: v }))}
            stateLabelOn={onLabel}
            stateLabelOff={offLabel}
            label={lang === 'ar' ? 'تنبيهات الرسائل الجديدة' : 'New message alerts'}
          />
          <Switch
            checked={prefs.listingAlerts}
            onChange={(v) => setPrefs((p) => ({ ...p, listingAlerts: v }))}
            stateLabelOn={onLabel}
            stateLabelOff={offLabel}
            label={lang === 'ar' ? 'تحديثات مراجعة العروض وحالتها' : 'Listing review & status updates'}
          />
          <Switch
            checked={prefs.financialAlerts}
            onChange={(v) => setPrefs((p) => ({ ...p, financialAlerts: v }))}
            stateLabelOn={onLabel}
            stateLabelOff={offLabel}
            label={lang === 'ar' ? 'تذكيرات المستحقات المالية والعمولات' : 'Financial dues & commission reminders'}
          />
          <Switch
            checked={prefs.weeklyDigest}
            onChange={(v) => setPrefs((p) => ({ ...p, weeklyDigest: v }))}
            stateLabelOn={onLabel}
            stateLabelOff={offLabel}
            label={lang === 'ar' ? 'ملخص أسبوعي لأداء العروض' : 'Weekly listing performance digest'}
          />
        </div>
      </Card>

      {/* Active Sessions */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'الأجهزة والجلسات النشطة' : 'Active sessions'}
          description={
            lang === 'ar'
              ? 'الأجهزة المسجل منها حالياً لأغراض المعاينة.'
              : 'Preview list of devices associated with this account.'
          }
        />
        <div className="mt-4 divide-y divide-[#EFECE5]">
          {sessions.map((session) => {
            const Icon = session.deviceEn.includes('iPhone') ? Smartphone : Monitor;
            return (
              <div
                key={session.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#FAF9F6] border border-[#E8E4DC] flex items-center justify-center text-[#4E3B29] shrink-0">
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-[#29251F]">
                      {lang === 'ar' ? session.deviceAr : session.deviceEn}
                    </p>
                    <p className="text-xs text-[#6E675C]">
                      {lang === 'ar' ? session.locationAr : session.locationEn} ·{' '}
                      {lang === 'ar' ? session.lastActiveAr : session.lastActiveEn}
                    </p>
                  </div>
                </div>
                {session.current ? (
                  <StatusText
                    tone="success"
                    label={lang === 'ar' ? 'الجلسة الحالية' : 'Current'}
                  />
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onNotify(
                        lang === 'ar'
                          ? 'معاينة: إنهاء الجلسات عن بُعد غير متصل بالخادم'
                          : 'Preview: remote session revocation requires backend integration'
                      )
                    }
                  >
                    {lang === 'ar' ? 'إنهاء الجلسة' : 'Sign out'}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
