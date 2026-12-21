import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';

export function NewsletterTokenView({ action }: { action: 'confirm' | 'unsubscribe' }) {
  const { isEn } = useI18n();
  const [state, setState] = useState<'loading' | 'ok' | 'fail'>('loading');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token') || '';
    if (!token) {
      setState('fail');
      return;
    }
    const run = async () => {
      try {
        if (action === 'confirm') {
          const res = await api.confirmNewsletter(token);
          setState(res.confirmed ? 'ok' : 'fail');
        } else {
          const res = await api.unsubscribeNewsletter(token);
          setState(res.unsubscribed ? 'ok' : 'fail');
        }
      } catch {
        setState('fail');
      }
    };
    void run();
  }, [action]);

  const title =
    action === 'confirm'
      ? isEn
        ? 'Email confirmation'
        : 'تأكيد البريد الإلكتروني'
      : isEn
      ? 'Unsubscribe'
      : 'إلغاء الاشتراك';

  const okText =
    action === 'confirm'
      ? isEn
        ? 'Your subscription is confirmed. Thank you.'
        : 'تم تأكيد اشتراكك. شكراً لك.'
      : isEn
      ? 'You have been unsubscribed.'
      : 'تم إلغاء اشتراكك في النشرة البريدية.';

  const failText = isEn
    ? 'This link is invalid or has expired.'
    : 'هذا الرابط غير صالح أو منتهي الصلاحية.';

  return (
    <section
      aria-labelledby="newsletter-status-heading"
      className="max-w-lg mx-auto px-4 py-16 text-center"
    >
      <h1 id="newsletter-status-heading" className="font-display text-2xl font-bold text-[#1A140D] mb-4">
        {title}
      </h1>
      {state === 'loading' && <p>{isEn ? 'Please wait…' : 'جاري المعالجة…'}</p>}
      {state === 'ok' && <p role="status">{okText}</p>}
      {state === 'fail' && <p role="alert">{failText}</p>}
    </section>
  );
}