import { useEffect, useState } from 'react';
import {
  Bell,
  Camera,
  Clipboard,
  MapPin,
  Mic,
  MonitorUp,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  PermissionRememberMode,
  PermissionRequestEvent,
  SitePermissionKind,
} from '../../types/browser';
import { getDisplayHost } from '../../utils/url';
import { SelectMenu } from './SelectMenu';

interface SitePermissionPromptProps {
  request: PermissionRequestEvent | null;
  accentColor: string;
  onDecision: (
    request: PermissionRequestEvent,
    allow: boolean,
    remember: PermissionRememberMode
  ) => void;
  onOpenSettings: () => void;
  onDismiss: () => void;
}

const PERMISSION_META: Record<
  SitePermissionKind,
  { label: string; description: string; Icon: typeof Camera }
> = {
  camera: {
    label: 'Camera',
    description: 'Use your camera and capture video',
    Icon: Camera,
  },
  microphone: {
    label: 'Microphone',
    description: 'Record audio from your microphone',
    Icon: Mic,
  },
  location: {
    label: 'Location',
    description: 'Know your approximate or precise location',
    Icon: MapPin,
  },
  notifications: {
    label: 'Notifications',
    description: 'Show desktop notifications',
    Icon: Bell,
  },
  clipboard: {
    label: 'Clipboard read',
    description: 'Read text and images from your clipboard',
    Icon: Clipboard,
  },
  screen: {
    label: 'Screen / Media capture',
    description: 'Record or share your screen or window',
    Icon: MonitorUp,
  },
};

export function SitePermissionPrompt({
  request,
  accentColor,
  onDecision,
  onOpenSettings,
  onDismiss,
}: SitePermissionPromptProps) {
  const [remember, setRemember] = useState<PermissionRememberMode>('session');

  useEffect(() => {
    if (request) {
      setRemember('session');
    }
  }, [request]);

  if (!request) return null;

  const meta = PERMISSION_META[request.kind] ?? PERMISSION_META.camera;
  const Icon = meta.Icon;
  const host = getDisplayHost(request.origin);

  return (
    <div
      role="alertdialog"
      aria-modal="false"
      aria-label={`${host} requests ${meta.label} permission`}
      className="fixed top-[88px] left-4 z-50 w-[min(368px,calc(100vw-2rem))] rounded-2xl border border-[var(--diynosk-border)] bg-[#0E0E13] p-4 text-[var(--diynosk-text)] shadow-2xl ring-1 ring-white/5 sm:left-[124px]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#17171F]"
            style={{ color: accentColor }}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--diynosk-muted)]">
              <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Site permission request</span>
            </div>
            <h3 className="mt-0.5 truncate text-sm font-semibold text-white">
              {host}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--diynosk-muted)]">
              Wants access to <span className="font-medium text-white/90">{meta.label}</span>
              {' — '}
              {meta.description}.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Deny and close permission prompt"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--diynosk-muted)] transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
        <span className="text-[11px] text-[var(--diynosk-muted)]">
          Remember my decision
        </span>
        <SelectMenu
          compact
          ariaLabel="Remember permission decision"
          value={remember}
          menuWidthClass="min-w-[186px]"
          options={[
            { value: 'session', label: 'Until I close this site' },
            { value: 'always', label: 'Always' },
            { value: 'once', label: 'Ask every time' },
          ]}
          onChange={(next) => setRemember(next as PermissionRememberMode)}
        />
      </div>

      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onDecision(request, false, remember)}
          className="h-8 flex-1 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-white transition-colors hover:bg-white/10"
        >
          Block
        </button>
        <button
          type="button"
          onClick={() => onDecision(request, true, remember)}
          className="h-8 flex-1 rounded-lg px-3 text-xs font-medium text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: accentColor }}
        >
          Allow
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2.5 text-[11px] text-[var(--diynosk-muted)]">
        <span>Denied by default until approved</span>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1 font-medium text-white/80 hover:text-white hover:underline"
        >
          <Settings className="h-3 w-3" aria-hidden="true" />
          Site Permissions
        </button>
      </div>
    </div>
  );
}
