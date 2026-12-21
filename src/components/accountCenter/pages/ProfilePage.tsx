import React, { useState } from 'react';
import { Award, CheckCircle2, ShieldCheck, Smartphone } from 'lucide-react';
import type { Language, UserProfile } from '../types/account';
import {
  Avatar,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
  StatusText,
  Textarea,
} from '../ui/Primitives';

interface ProfilePageProps {
  lang: Language;
  profile: UserProfile;
  onUpdateProfile: (next: UserProfile) => void;
  onNotify: (msg: string) => void;
}

export function ProfilePage({
  lang,
  profile,
  onUpdateProfile,
  onNotify,
}: ProfilePageProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [dirty, setDirty] = useState(false);

  const updateField = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(draft);
    setDirty(false);
    onNotify(
      lang === 'ar'
        ? 'تم حفظ بيانات الملف الشخصي بنجاح'
        : 'Profile details saved successfully'
    );
  };

  const handleCancel = () => {
    setDraft(profile);
    setDirty(false);
  };

  const displayName =
    lang === 'ar'
      ? `${draft.firstNameAr} ${draft.lastNameAr}`
      : `${draft.firstNameEn} ${draft.lastNameEn}`;

  const verifications = [
    {
      icon: Smartphone,
      title: lang === 'ar' ? 'تأكيد رقم الجوال' : 'Phone verification',
      description:
        lang === 'ar'
          ? 'تم التحقق من رقم الجوال السعودي لتمكين المراسلة والتنبيهات.'
          : 'Saudi mobile number verified for messaging and alerts.',
      verified: profile.phoneVerified,
    },
    {
      icon: ShieldCheck,
      title: lang === 'ar' ? 'توثيق الهوية' : 'Identity verification',
      description:
        lang === 'ar'
          ? 'يعزز موثوقية حسابك لدى المشترين والمربّين داخل المنصة.'
          : 'Strengthens account trust among marketplace buyers and sellers.',
      verified: profile.identityVerified,
    },
    {
      icon: Award,
      title: lang === 'ar' ? 'اعتماد صفة المربّي' : 'Breeder verification',
      description:
        lang === 'ar'
          ? 'يظهر اسم المراح الموثّق في جميع إعلانات الحلال النشطة.'
          : 'Displays verified stud details across your active livestock listings.',
      verified: profile.breederVerified,
    },
  ];

  const verifiedCount = verifications.filter((v) => v.verified).length;

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Avatar & Identity Summary */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar
              src={draft.avatarUrl}
              name={displayName}
              size="lg"
              editable
              onEditClick={() =>
                onNotify(
                  lang === 'ar'
                    ? 'تحديث الصورة متاح عند الاتصال بالخادم'
                    : 'Photo upload is available when connected to the server'
                )
              }
              editLabel={lang === 'ar' ? 'تغيير الصورة الشخصية' : 'Change profile photo'}
            />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#29251F] truncate">
                {displayName}
              </h2>
              <p className="text-xs text-[#6E675C] mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span className="font-numeric">@{draft.username}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {lang === 'ar'
                    ? `عضو منذ ${draft.memberSince}`
                    : `Member since ${draft.memberSince}`}
                </span>
              </p>
              <div className="mt-2">
                <StatusText
                  tone={verifiedCount === verifications.length ? 'success' : 'warning'}
                  label={
                    lang === 'ar'
                      ? `مكتمل ${verifiedCount} من ${verifications.length} خطوات توثيق`
                      : `${verifiedCount} of ${verifications.length} verifications complete`
                  }
                />
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              onNotify(
                lang === 'ar'
                  ? 'تحديث الصورة متاح عند الاتصال بالخادم'
                  : 'Photo upload is available when connected to the server'
              )
            }
          >
            {lang === 'ar' ? 'تغيير الصورة' : 'Change photo'}
          </Button>
        </div>
      </Card>

      {/* Editable Personal Details */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'المعلومات الشخصية' : 'Personal information'}
          description={
            lang === 'ar'
              ? 'البيانات المعروضة في صفحة حسابك وإعلاناتك المنشورة.'
              : 'Details shown on your profile and published listings.'
          }
        />
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={lang === 'ar' ? 'الاسم الأول' : 'First name'}>
            <Input
              value={lang === 'ar' ? draft.firstNameAr : draft.firstNameEn}
              onChange={(e) =>
                updateField(lang === 'ar' ? 'firstNameAr' : 'firstNameEn', e.target.value)
              }
            />
          </Field>
          <Field label={lang === 'ar' ? 'اسم العائلة' : 'Last name'}>
            <Input
              value={lang === 'ar' ? draft.lastNameAr : draft.lastNameEn}
              onChange={(e) =>
                updateField(lang === 'ar' ? 'lastNameAr' : 'lastNameEn', e.target.value)
              }
            />
          </Field>
          <Field
            label={lang === 'ar' ? 'اسم المستخدم' : 'Username'}
            hint={
              lang === 'ar' ? 'يظهر في رابط ملفك الشخصي.' : 'Used in your public profile link.'
            }
          >
            <Input
              value={draft.username}
              onChange={(e) => updateField('username', e.target.value)}
              className="font-numeric"
            />
          </Field>
          <Field label={lang === 'ar' ? 'اسم المراح / المزرعة' : 'Stud / Ranch name'}>
            <Input
              value={lang === 'ar' ? draft.farmNameAr : draft.farmNameEn}
              onChange={(e) =>
                updateField(lang === 'ar' ? 'farmNameAr' : 'farmNameEn', e.target.value)
              }
            />
          </Field>
        </div>
        <div className="mt-4">
          <Field label={lang === 'ar' ? 'نبذة تعريفية' : 'About'}>
            <Textarea
              value={lang === 'ar' ? draft.bioAr : draft.bioEn}
              onChange={(e) =>
                updateField(lang === 'ar' ? 'bioAr' : 'bioEn', e.target.value)
              }
            />
          </Field>
        </div>
      </Card>

      {/* Contact & Location — Read-only clearly separated from editable */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'معلومات التواصل والموقع' : 'Contact & location'}
          description={
            lang === 'ar'
              ? 'يُستخدم الموقع لتوضيح نطاق المعاينة والنقل داخل المملكة.'
              : 'Location clarifies inspection and transport coverage within Saudi Arabia.'
          }
        />
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field
            label={lang === 'ar' ? 'رقم الجوال الموثّق' : 'Verified mobile'}
            readOnlyLabel={lang === 'ar' ? 'للقراءة فقط' : 'Read-only'}
            hint={
              lang === 'ar'
                ? 'يتطلب تغييره تحققاً إضافياً.'
                : 'Requires re-verification to update.'
            }
          >
            <Input value={draft.phone} disabled className="font-numeric" />
          </Field>
          <Field label={lang === 'ar' ? 'المنطقة' : 'Region'}>
            <Input
              value={lang === 'ar' ? draft.regionAr : draft.regionEn}
              onChange={(e) =>
                updateField(lang === 'ar' ? 'regionAr' : 'regionEn', e.target.value)
              }
            />
          </Field>
          <Field label={lang === 'ar' ? 'المدينة' : 'City'}>
            <Input
              value={lang === 'ar' ? draft.cityAr : draft.cityEn}
              onChange={(e) =>
                updateField(lang === 'ar' ? 'cityAr' : 'cityEn', e.target.value)
              }
            />
          </Field>
        </div>
      </Card>

      {/* Verification Status */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'حالة التوثيق والاعتماد' : 'Verification status'}
          description={
            lang === 'ar'
              ? 'ملخص الشارات التحققية المعتمدة على حسابك.'
              : 'Summary of identity and breeder verifications tied to this account.'
          }
        />
        <div className="mt-3 divide-y divide-[#ECE7DE]">
          {verifications.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                      item.verified
                        ? 'bg-[#EFF5F1] border-[#D6E6DB] text-[#245940]'
                        : 'bg-[#FBF4E7] border-[#EEDBB8] text-[#865812]'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#29251F]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#6E675C] mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
                <StatusText
                  tone={item.verified ? 'success' : 'warning'}
                  label={
                    item.verified
                      ? lang === 'ar'
                        ? 'موثّق'
                        : 'Verified'
                      : lang === 'ar'
                      ? 'غير موثّق'
                      : 'Unverified'
                  }
                />
              </div>
            );
          })}
        </div>
      </Card>

      {/* Clear Save / Cancel Bar */}
      <div className="bg-[#FAF9F6] border border-[#E5E0D6] rounded-xl px-4 py-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
        <span className="text-xs text-[#6E675C] inline-flex items-center gap-1.5">
          {dirty ? (
            <span className="text-[#865812] font-medium">
              {lang === 'ar' ? 'لديك تعديلات غير محفوظة.' : 'You have unsaved changes.'}
            </span>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#245940]" strokeWidth={1.85} />
              <span>
                {lang === 'ar' ? 'جميع البيانات محدثة' : 'All changes saved'}
              </span>
            </>
          )}
        </span>
        <div className="flex items-center gap-2 sm:w-auto w-full">
          <Button
            variant="outline"
            disabled={!dirty}
            onClick={handleCancel}
            className="flex-1 sm:flex-none"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button
            type="submit"
            disabled={!dirty}
            className="flex-1 sm:flex-none"
          >
            {lang === 'ar' ? 'حفظ التغييرات' : 'Save changes'}
          </Button>
        </div>
      </div>
    </form>
  );
}
