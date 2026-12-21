const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';

let gsiScriptPromise: Promise<void> | null = null;

interface GoogleCredentialResponse {
  credential?: string;
}

interface GooglePromptNotification {
  isNotDisplayed?: () => boolean;
  isSkippedMoment?: () => boolean;
  isDismissedMoment?: () => boolean;
  getDismissedReason?: () => string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  prompt: (momentListener?: (notification: GooglePromptNotification) => void) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      logo_alignment?: 'left' | 'center';
      width?: number;
      locale?: string;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in browser contexts.'));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (gsiScriptPromise) {
    return gsiScriptPromise;
  }

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_GSI_SRC}"]`
    );
    if (existing) {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gsiScriptPromise = null;
          reject(new Error('تعذر تحميل مكتبة Google Identity'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_GSI_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('تعذر تحميل مكتبة Google Identity'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export type GoogleOneTapOutcome =
  | { kind: 'credential'; credential: string }
  | { kind: 'canceled'; message: string }
  | { kind: 'unavailable' };

export async function promptGoogleOneTap(clientId: string): Promise<GoogleOneTapOutcome> {
  try {
    await loadGoogleIdentityScript();
  } catch {
    return { kind: 'unavailable' };
  }

  const gId = window.google?.accounts?.id;
  if (!gId) {
    return { kind: 'unavailable' };
  }

  return new Promise<GoogleOneTapOutcome>((resolve) => {
    let settled = false;
    const finish = (outcome: GoogleOneTapOutcome) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(outcome);
    };

    const timer = window.setTimeout(() => {
      finish({ kind: 'unavailable' });
    }, 8000);

    try {
      gId.initialize({
        client_id: clientId,
        auto_select: false,
        cancel_on_tap_outside: true,
        callback: (res) => {
          if (res?.credential) {
            finish({ kind: 'credential', credential: res.credential });
          } else {
            finish({ kind: 'unavailable' });
          }
        },
      });
      gId.prompt((notification) => {
        if (notification?.isNotDisplayed?.() || notification?.isSkippedMoment?.()) {
          finish({ kind: 'unavailable' });
        } else if (notification?.isDismissedMoment?.()) {
          const reason = notification.getDismissedReason?.() || '';
          if (reason === 'credential_returned') return;
          finish({
            kind: 'canceled',
            message: 'تم إلغاء نافذة تسجيل الدخول عبر Google',
          });
        }
      });
    } catch {
      finish({ kind: 'unavailable' });
    }
  });
}

export async function renderGoogleOfficialButton(params: {
  container: HTMLElement;
  clientId: string;
  mode: 'login' | 'register';
  isDark?: boolean;
  onCredential: (credential: string) => void;
}): Promise<void> {
  await loadGoogleIdentityScript();
  const gId = window.google?.accounts?.id;
  if (!gId) {
    throw new Error('تعذر تهيئة زر تسجيل الدخول عبر Google');
  }

  params.container.innerHTML = '';
  gId.initialize({
    client_id: params.clientId,
    callback: (res) => {
      if (res?.credential) {
        params.onCredential(res.credential);
      }
    },
  });
  const width = Math.max(240, Math.min(360, params.container.clientWidth || 320));
  gId.renderButton(params.container, {
    theme: params.isDark ? 'filled_black' : 'outline',
    size: 'large',
    text: params.mode === 'register' ? 'signup_with' : 'continue_with',
    shape: 'pill',
    logo_alignment: 'left',
    width,
    locale: 'ar',
  });
}

export type GooglePopupResult =
  | { ok: true; isNewUser?: boolean; needsProfileCompletion?: boolean }
  | { ok: false; code?: string; error: string };

export function openGoogleOAuthPopup(url: string): Promise<GooglePopupResult> {
  return new Promise<GooglePopupResult>((resolve) => {
    const width = 520;
    const height = 640;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    const popup = window.open(
      url,
      'mirbah-google-auth',
      `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,status=no`
    );

    if (!popup) {
      resolve({
        ok: false,
        code: 'popup_blocked',
        error: 'تم حظر النافذة المنبثقة من المتصفح، يمكنك استخدام زر Google أدناه.',
      });
      return;
    }

    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(closedTimer);
      window.clearTimeout(timeoutTimer);
    };

    const finish = (result: GooglePopupResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== 'object' || data.type !== 'souq-google-auth') return;
      if (data.ok) {
        finish({
          ok: true,
          isNewUser: Boolean(data.isNewUser),
          needsProfileCompletion: Boolean(data.needsProfileCompletion),
        });
      } else {
        finish({
          ok: false,
          code: typeof data.code === 'string' ? data.code : 'google_oauth_error',
          error:
            typeof data.error === 'string' && data.error
              ? data.error
              : 'تعذر إتمام تسجيل الدخول عبر Google',
        });
      }
    };

    window.addEventListener('message', onMessage);

    const closedTimer = window.setInterval(() => {
      if (popup.closed) {
        finish({
          ok: false,
          code: 'google_canceled',
          error: 'تم إغلاق نافذة تسجيل الدخول عبر Google قبل الإتمام',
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
        error: 'انتهت مهلة تسجيل الدخول عبر Google، يرجى المحاولة مرة أخرى',
      });
    }, 180_000);
  });
}
