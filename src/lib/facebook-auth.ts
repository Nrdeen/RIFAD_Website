export type FacebookPopupResult =
  | {
      ok: true;
      intent: 'auth';
      isNewUser?: boolean;
      needsProfileCompletion?: boolean;
    }
  | {
      ok: true;
      intent: 'link';
      linkToken: string;
      email?: string | null;
    }
  | {
      ok: false;
      code?: string;
      error: string;
      linkToken?: string;
      email?: string | null;
    };

export function openFacebookOAuthPopup(url: string): Promise<FacebookPopupResult> {
  return new Promise<FacebookPopupResult>((resolve) => {
    const width = 540;
    const height = 660;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    const popup = window.open(
      url,
      'mirbah-facebook-auth',
      `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,status=no`
    );

    if (!popup) {
      resolve({
        ok: false,
        code: 'popup_blocked',
        error: 'تم حظر النافذة المنبثقة من المتصفح، اسمح بالنوافذ المنبثقة ثم حاول مرة أخرى.',
      });
      return;
    }

    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(closedTimer);
      window.clearTimeout(timeoutTimer);
    };

    const finish = (result: FacebookPopupResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== 'object' || data.type !== 'souq-facebook-auth') return;

      if (data.ok) {
        if (data.intent === 'link' && typeof data.linkToken === 'string') {
          finish({
            ok: true,
            intent: 'link',
            linkToken: data.linkToken,
            email: typeof data.email === 'string' ? data.email : null,
          });
        } else {
          finish({
            ok: true,
            intent: 'auth',
            isNewUser: Boolean(data.isNewUser),
            needsProfileCompletion: Boolean(data.needsProfileCompletion),
          });
        }
      } else {
        finish({
          ok: false,
          code: typeof data.code === 'string' ? data.code : 'facebook_oauth_error',
          error:
            typeof data.error === 'string' && data.error
              ? data.error
              : 'تعذر إتمام تسجيل الدخول عبر Facebook',
          linkToken: typeof data.linkToken === 'string' ? data.linkToken : undefined,
          email: typeof data.email === 'string' ? data.email : null,
        });
      }
    };

    window.addEventListener('message', onMessage);

    const closedTimer = window.setInterval(() => {
      if (popup.closed) {
        finish({
          ok: false,
          code: 'facebook_canceled',
          error: 'تم إغلاق نافذة تسجيل الدخول عبر Facebook قبل الإتمام',
        });
      }
    }, 350);

    const timeoutTimer = window.setTimeout(() => {
      try {
        if (!popup.closed) popup.close();
      } catch {
        // ignore close errors
      }
      finish({
        ok: false,
        code: 'timeout',
        error: 'انتهت مهلة تسجيل الدخول عبر Facebook، يرجى المحاولة مرة أخرى',
      });
    }, 180_000);
  });
}
