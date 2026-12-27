import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/gmail.readonly',
] as const;

export interface GmailMessagePreview {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  unread: boolean;
}

export interface GmailInboxSnapshot {
  unreadCount: number;
  messagesTotal: number;
  messages: GmailMessagePreview[];
}

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of GOOGLE_WORKSPACE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
// Keep OAuth access token strictly in memory (never in localStorage or sessionStorage).
let cachedAccessToken: string | null = null;

export function initGoogleAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onSignedOut?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
      return;
    }
    if (!user) {
      cachedAccessToken = null;
      onSignedOut?.();
      return;
    }
    if (!isSigningIn) {
      cachedAccessToken = null;
      onSignedOut?.();
    }
  });
}

export async function signInWithGoogleAccount(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in did not return an access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleAccount(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

function getHeaderValue(
  headers: Array<{ name?: string; value?: string }> | undefined,
  name: string
): string {
  if (!headers) return '';
  const found = headers.find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return found?.value?.trim() ?? '';
}

function formatSender(rawFrom: string): string {
  if (!rawFrom) return 'Unknown sender';
  const match = rawFrom.match(/^"?([^"<]+)"?\s*<.+>$/);
  return (match?.[1] ?? rawFrom).trim();
}

export async function fetchGmailInboxSnapshot(
  accessToken: string
): Promise<GmailInboxSnapshot> {
  const headers = { Authorization: `Bearer ${accessToken}` };

  const [labelRes, listRes] = await Promise.all([
    fetch('https://gmail.googleapis.com/gmail/v1/users/me/labels/INBOX', { headers }),
    fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?labelIds=INBOX&maxResults=5', {
      headers,
    }),
  ]);

  if (labelRes.status === 401 || listRes.status === 401) {
    cachedAccessToken = null;
    const err = new Error('Gmail session expired. Sign in again.');
    (err as Error & { status?: number }).status = 401;
    throw err;
  }

  if (!labelRes.ok || !listRes.ok) {
    throw new Error('Unable to load Gmail inbox right now.');
  }

  const labelData = (await labelRes.json()) as {
    messagesUnread?: number;
    messagesTotal?: number;
  };
  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string }>;
  };

  const ids = (listData.messages ?? []).slice(0, 5).map((m) => m.id);
  const details = await Promise.all(
    ids.map(async (id): Promise<GmailMessagePreview | null> => {
      try {
        const res = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          { headers }
        );
        if (!res.ok) return null;
        const msg = (await res.json()) as {
          id: string;
          snippet?: string;
          labelIds?: string[];
          payload?: { headers?: Array<{ name?: string; value?: string }> };
        };
        return {
          id: msg.id,
          subject: getHeaderValue(msg.payload?.headers, 'Subject') || '(No subject)',
          from: formatSender(getHeaderValue(msg.payload?.headers, 'From')),
          date: getHeaderValue(msg.payload?.headers, 'Date'),
          snippet: msg.snippet ?? '',
          unread: Boolean(msg.labelIds?.includes('UNREAD')),
        };
      } catch {
        return null;
      }
    })
  );

  return {
    unreadCount: typeof labelData.messagesUnread === 'number' ? labelData.messagesUnread : 0,
    messagesTotal: typeof labelData.messagesTotal === 'number' ? labelData.messagesTotal : 0,
    messages: details.filter((item): item is GmailMessagePreview => item !== null),
  };
}
