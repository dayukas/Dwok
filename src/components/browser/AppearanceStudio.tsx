import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Dices,
  Download,
  Image as ImageIcon,
  Layers,
  Layout,
  Palette,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  AppearanceConfig,
  BrowserSettings,
  CustomThemePreset,
  NtpBackgroundMode,
  NtpClockFontId,
  NtpClockSizeId,
  NtpSearchWidthId,
  ThemePalette,
} from '../../types/browser';
import {
  APPEARANCE_FONTS,
  BASE_THEME_PALETTES,
  BORDER_WEIGHT_OPTIONS,
  buildExportThemeJson,
  computeContrastRatio,
  CUSTOM_CSS_SNIPPETS,
  DENSITY_OPTIONS,
  FAMOUS_SITE_THEMES,
  fixPaletteContrast,
  generateHarmoniousPalette,
  generateRandomPalette,
  getNtpAppearance,
  isLightHex,
  LETTER_SPACING_OPTIONS,
  normalizeHexColor,
  NTP_GRADIENT_PRESETS,
  OMNIBOX_STYLE_OPTIONS,
  PALETTE_FIELD_META,
  paletteToCssString,
  parseImportedThemeJson,
  RADIUS_OPTIONS,
  resolveEffectivePalette,
  sanitizeImageUrl,
  TAB_SHAPE_OPTIONS,
  TAB_WIDTH_OPTIONS,
} from '../../utils/themes';

type StudioTab = 'presets' | 'colors' | 'layout' | 'newtab';
type PresetFilter = 'all' | 'site' | 'palette' | 'user';

interface AppearanceStudioProps {
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
}

function triggerJsonDownload(content: string, fileName: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function contrastBadge(ratio: number): { label: string; color: string } {
  if (ratio >= 7) return { label: 'AAA', color: '#34D399' };
  if (ratio >= 4.5) return { label: 'AA', color: '#60A5FA' };
  return { label: 'Low', color: '#FBBF24' };
}

/** Clean Linear/macOS-style segmented control with zero orphan wrapping or noisy borders. */
function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  compact = false,
}: {
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onChange: (next: T) => void;
  ariaLabel: string;
  compact?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex w-full items-center gap-0.5 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-0.5"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`min-w-0 flex-1 truncate rounded-md text-center font-medium whitespace-nowrap transition-all ${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-[11.5px]'
            } ${
              active
                ? 'bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-sm ring-1 ring-[var(--diynosk-border)]'
                : 'text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Clean pill toggle switch replacing blocky checkboxes. */
function MiniToggle({
  label,
  checked,
  accentColor,
  onChange,
}: {
  label: string;
  checked: boolean;
  accentColor: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--diynosk-border)]/55 py-2.5">
      <span className="text-xs text-[var(--diynosk-text)]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--diynosk-accent)]"
        style={{ backgroundColor: checked ? accentColor : 'var(--diynosk-border)' }}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

function PresetCard({
  preset,
  active,
  onSelect,
  onDuplicate,
  onDelete,
}: {
  preset: CustomThemePreset;
  active: boolean;
  onSelect: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
}) {
  const { palette } = preset;
  return (
    <div
      className={`group relative overflow-hidden rounded-lg border transition-all ${
        active
          ? 'border-[var(--diynosk-accent)] shadow-sm ring-1 ring-[var(--diynosk-accent)]/60'
          : 'border-[var(--diynosk-border)] hover:border-[var(--diynosk-muted)]'
      }`}
    >
      <button type="button" onClick={onSelect} className="block w-full text-left">
        <div className="p-2" style={{ backgroundColor: palette.frame }}>
          <div className="flex items-center gap-1">
            <span
              className="h-2.5 w-11 rounded-t-[3px]"
              style={{ backgroundColor: palette.toolbar }}
            />
            <span
              className="h-2 w-7 rounded-t-[3px] opacity-40"
              style={{ backgroundColor: palette.surface }}
            />
          </div>
          <div
            className="flex h-6 items-center gap-1.5 rounded-[4px] px-1.5"
            style={{ backgroundColor: palette.toolbar }}
          >
            <span
              className="h-2 flex-1 rounded-full"
              style={{ backgroundColor: palette.omnibox, border: `1px solid ${palette.border}` }}
            />
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: palette.accent }}
            />
          </div>
          <div
            className="mt-1 flex h-4 items-center gap-1 rounded-[3px] px-1.5"
            style={{ backgroundColor: palette.bg }}
          >
            <span
              className="h-1 w-6 rounded-full opacity-80"
              style={{ backgroundColor: palette.text }}
            />
            <span
              className="h-1 w-3.5 rounded-full opacity-45"
              style={{ backgroundColor: palette.muted }}
            />
          </div>
        </div>

        <div
          className="flex items-center justify-between gap-1.5 border-t px-2.5 py-1.5"
          style={{
            backgroundColor: 'var(--diynosk-surface-elevated)',
            borderColor: 'var(--diynosk-border)',
          }}
        >
          <div className="min-w-0">
            <div className="truncate text-[11.5px] font-semibold text-[var(--diynosk-text)]">
              {preset.name}
            </div>
            <div className="truncate text-[10px] text-[var(--diynosk-muted)]">
              {preset.tagline}
            </div>
          </div>
          {active && (
            <span
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: palette.accent }}
            >
              <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </div>
      </button>

      {(onDuplicate || onDelete) && (
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          {onDuplicate && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate();
              }}
              aria-label={`Duplicate ${preset.name}`}
              title="Save a copy"
              className="flex h-6 w-6 items-center justify-center rounded-md bg-black/60 text-white/85 backdrop-blur-sm hover:bg-black/85 hover:text-white"
            >
              <Copy className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              aria-label={`Delete ${preset.name}`}
              title="Delete theme"
              className="flex h-6 w-6 items-center justify-center rounded-md bg-black/60 text-white/85 backdrop-blur-sm hover:bg-black/85 hover:text-[#F87171]"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function AppearanceStudio({ settings, onUpdateSettings }: AppearanceStudioProps) {
  const [tab, setTab] = useState<StudioTab>('presets');
  const [presetFilter, setPresetFilter] = useState<PresetFilter>('all');
  const [presetQuery, setPresetQuery] = useState('');
  const [themeName, setThemeName] = useState('');
  const [ioMessage, setIoMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({});
  const importInputRef = useRef<HTMLInputElement>(null);
  const imageUploadRef = useRef<HTMLInputElement>(null);

  const appearance: AppearanceConfig = settings.appearance ?? {};
  const customThemes = settings.customThemes ?? [];
  const palette = resolveEffectivePalette(settings.theme, settings.accentColor, appearance);
  const basePalette = BASE_THEME_PALETTES[settings.theme];
  const ntp = getNtpAppearance(appearance);

  const textContrast = computeContrastRatio(palette.text, palette.bg);
  const accentContrast = computeContrastRatio(palette.accent, palette.bg);
  const textBadge = contrastBadge(textContrast);
  const accentBadge = contrastBadge(accentContrast);
  const needsContrastFix = textContrast < 4.5 || accentContrast < 4.5;

  const flash = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setIoMessage({ kind, text });
    window.setTimeout(() => {
      setIoMessage((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const updateAppearance = (patch: Partial<AppearanceConfig>) => {
    onUpdateSettings({
      appearance: {
        ...appearance,
        ...patch,
      },
    });
  };

  const updateNtp = (patch: Partial<typeof ntp>) => {
    updateAppearance({
      ntp: {
        ...ntp,
        ...patch,
      },
    });
  };

  const applyPreset = (preset: CustomThemePreset) => {
    const nextPalette = { ...preset.palette };
    setHexDrafts({});
    onUpdateSettings({
      accentColor: nextPalette.accent,
      appearance: {
        ...appearance,
        activePresetId: preset.id,
        customPalette: nextPalette,
        ...(preset.fontFamily ? { fontFamily: preset.fontFamily } : {}),
        ...(preset.radiusScale ? { radiusScale: preset.radiusScale } : {}),
        ...(preset.omniboxStyle ? { omniboxStyle: preset.omniboxStyle } : {}),
        ...(preset.tabShape ? { tabShape: preset.tabShape } : {}),
      },
    });
  };

  const setColorToken = (key: keyof Omit<ThemePalette, 'scheme'>, value: string) => {
    const normalized = normalizeHexColor(value, palette[key]);
    const nextPalette: Partial<ThemePalette> = {
      ...(appearance.customPalette ?? {}),
      [key]: normalized,
    };
    if (key === 'bg') {
      nextPalette.scheme = isLightHex(normalized) ? 'light' : 'dark';
    }
    onUpdateSettings({
      ...(key === 'accent' ? { accentColor: normalized } : {}),
      appearance: {
        ...appearance,
        activePresetId: 'custom',
        customPalette: nextPalette,
      },
    });
  };

  const resetColorToken = (key: keyof Omit<ThemePalette, 'scheme'>) => {
    const nextPalette: Partial<ThemePalette> = { ...(appearance.customPalette ?? {}) };
    delete nextPalette[key];
    if (key === 'bg' && !nextPalette.bg) {
      delete nextPalette.scheme;
    }
    const empty = Object.keys(nextPalette).length === 0;
    onUpdateSettings({
      ...(key === 'accent' ? { accentColor: basePalette.accent } : {}),
      appearance: {
        ...appearance,
        activePresetId: empty ? null : appearance.activePresetId,
        customPalette: empty ? null : nextPalette,
      },
    });
    setHexDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSaveCustomTheme = (source?: CustomThemePreset) => {
    const baseName = source
      ? `${source.name} Copy`
      : themeName.trim() || `Custom Theme ${customThemes.length + 1}`;
    const targetPalette = source ? { ...source.palette } : { ...palette };
    const nextPreset: CustomThemePreset = {
      id: `user-${Date.now()}`,
      name: baseName,
      tagline: `${targetPalette.scheme === 'light' ? 'Light' : 'Dark'} · ${targetPalette.accent.toUpperCase()}`,
      category: 'user',
      palette: targetPalette,
      fontFamily: source?.fontFamily ?? appearance.fontFamily ?? 'sans',
      radiusScale: source?.radiusScale ?? appearance.radiusScale ?? 'default',
      omniboxStyle: source?.omniboxStyle ?? appearance.omniboxStyle ?? 'pill',
      tabShape: source?.tabShape ?? appearance.tabShape ?? 'rounded',
    };
    onUpdateSettings({
      customThemes: [nextPreset, ...customThemes],
      appearance: {
        ...appearance,
        activePresetId: nextPreset.id,
        customPalette: { ...targetPalette },
      },
    });
    if (!source) setThemeName('');
    flash(`Saved "${baseName}"`);
  };

  const handleDeleteCustomTheme = (id: string) => {
    const remaining = customThemes.filter((t) => t.id !== id);
    onUpdateSettings({
      customThemes: remaining,
      appearance:
        appearance.activePresetId === id
          ? { ...appearance, activePresetId: null }
          : appearance,
    });
  };

  const handleAutoHarmony = () => {
    const next = generateHarmoniousPalette(palette.accent, palette.scheme);
    setHexDrafts({});
    onUpdateSettings({
      accentColor: next.accent,
      appearance: {
        ...appearance,
        activePresetId: 'custom',
        customPalette: next,
      },
    });
    flash('Generated harmonious palette');
  };

  const handleRandomPalette = () => {
    const next = generateRandomPalette(palette.scheme);
    setHexDrafts({});
    onUpdateSettings({
      accentColor: next.accent,
      appearance: {
        ...appearance,
        activePresetId: 'custom',
        customPalette: next,
      },
    });
    flash(`Randomized ${palette.scheme} palette`);
  };

  const handleFixContrast = () => {
    const next = fixPaletteContrast(palette);
    setHexDrafts({});
    onUpdateSettings({
      accentColor: next.accent,
      appearance: {
        ...appearance,
        activePresetId: 'custom',
        customPalette: next,
      },
    });
    flash('Adjusted contrast to WCAG AA');
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    flash(label);
  };

  const handleExportTheme = () => {
    const activeName =
      [...customThemes, ...FAMOUS_SITE_THEMES].find((t) => t.id === appearance.activePresetId)
        ?.name ?? 'Dwok Custom';
    const json = buildExportThemeJson(activeName, palette, appearance);
    const slug =
      activeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme';
    triggerJsonDownload(json, `dwok-theme-${slug}.json`);
    flash(`Exported ${slug}.json`);
  };

  const handleImportTheme = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { preset, error } = parseImportedThemeJson(String(reader.result ?? ''));
      if (error || !preset) {
        flash(error ?? 'Could not import theme.', 'err');
        return;
      }
      onUpdateSettings({
        customThemes: [preset, ...customThemes],
        accentColor: preset.palette.accent,
        appearance: {
          ...appearance,
          activePresetId: preset.id,
          customPalette: { ...preset.palette },
          ...(preset.fontFamily ? { fontFamily: preset.fontFamily } : {}),
          ...(preset.radiusScale ? { radiusScale: preset.radiusScale } : {}),
          ...(preset.omniboxStyle ? { omniboxStyle: preset.omniboxStyle } : {}),
          ...(preset.tabShape ? { tabShape: preset.tabShape } : {}),
        },
      });
      flash(`Imported "${preset.name}"`);
    };
    reader.readAsText(file);
  };

  const handleWallpaperUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      flash('Image must be under 4 MB.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = sanitizeImageUrl(String(reader.result ?? ''));
      if (!result) {
        flash('Unsupported image format.', 'err');
        return;
      }
      updateNtp({ backgroundMode: 'image', imageUrl: result });
      flash('Wallpaper applied');
    };
    reader.readAsDataURL(file);
  };

  const handleResetAll = () => {
    setHexDrafts({});
    onUpdateSettings({
      accentColor: basePalette.accent,
      appearance: undefined,
    });
    flash('Reset advanced appearance');
  };

  const filteredPresets = useMemo(() => {
    const all = [...customThemes, ...FAMOUS_SITE_THEMES];
    const q = presetQuery.trim().toLowerCase();
    return all.filter((p) => {
      const matchesCat = presetFilter === 'all' || p.category === presetFilter;
      const matchesQuery =
        !q || p.name.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [customThemes, presetFilter, presetQuery]);

  const activePresetLabel =
    [...customThemes, ...FAMOUS_SITE_THEMES].find((t) => t.id === appearance.activePresetId)
      ?.name ?? (appearance.customPalette ? 'Custom palette' : null);

  const TABS: Array<{ id: StudioTab; label: string; icon: typeof Palette }> = [
    { id: 'presets', label: 'Presets', icon: Sparkles },
    { id: 'colors', label: 'Colors', icon: Palette },
    { id: 'layout', label: 'Layout & Type', icon: Layout },
    { id: 'newtab', label: 'New Tab & CSS', icon: Code2 },
  ];

  const previewRadius =
    appearance.radiusScale === 'sharp'
      ? 2
      : appearance.radiusScale === 'compact'
        ? 5
        : appearance.radiusScale === 'rounded'
          ? 14
          : appearance.radiusScale === 'pill'
            ? 18
            : 8;

  const previewOmniboxRadius =
    appearance.omniboxStyle === 'rounded'
      ? 6
      : appearance.omniboxStyle === 'flat'
        ? 4
        : appearance.omniboxStyle === 'underline'
          ? 0
          : 999;

  const previewNtpBg = (() => {
    if (ntp.backgroundMode === 'solid' && ntp.backgroundColor) {
      return { backgroundColor: ntp.backgroundColor };
    }
    if (ntp.backgroundMode === 'gradient') {
      return {
        backgroundImage: `linear-gradient(${ntp.gradientAngle ?? 145}deg, ${ntp.gradientFrom ?? palette.accent} 0%, ${ntp.gradientTo ?? palette.bg} 100%)`,
      };
    }
    if (ntp.backgroundMode === 'glow') {
      return {
        backgroundColor: palette.bg,
        backgroundImage: `radial-gradient(240px 80px at 50% 45%, color-mix(in srgb, ${palette.accent} 26%, transparent), transparent 72%)`,
      };
    }
    return { backgroundColor: palette.bg };
  })();

  const fontMeta = APPEARANCE_FONTS.find((f) => f.id === (appearance.fontFamily ?? 'sans'));
  const cssLineCount = (appearance.customCss ?? '')
    .split('\n')
    .filter((l) => l.trim().length > 0).length;

  return (
    <section className="overflow-hidden rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--diynosk-border)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <Layers className="h-4 w-4 text-[var(--diynosk-muted)]" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--diynosk-text)]">
              Advanced Appearance
            </h3>
            <p className="text-[11px] text-[var(--diynosk-muted)]">
              {activePresetLabel
                ? `Active theme: ${activePresetLabel}`
                : `${FAMOUS_SITE_THEMES.length} presets, full palette tokens, layout, New Tab & live CSS.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportTheme}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            Import
          </button>
          <button
            type="button"
            onClick={handleExportTheme}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            Export
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive mini browser preview reflecting every live setting */}
      <div className="border-b border-[var(--diynosk-border)] px-5 py-3">
        <div
          className="overflow-hidden border"
          style={{
            borderColor: appearance.borderWeight === 'none' ? 'transparent' : palette.border,
            borderRadius: previewRadius,
            backgroundColor: palette.frame,
            fontFamily: fontMeta?.cssValue,
          }}
        >
          <div className="flex items-end gap-1 px-2 pt-1.5">
            <span
              className="flex h-6 items-center gap-1.5 px-2.5 text-[10px] font-medium"
              style={{
                backgroundColor: palette.toolbar,
                color: palette.text,
                borderRadius:
                  appearance.tabShape === 'flat'
                    ? 0
                    : appearance.tabShape === 'classic'
                      ? '4px 4px 0 0'
                      : '8px 8px 0 0',
                borderBottom:
                  appearance.tabShape === 'flat' ? `2px solid ${palette.accent}` : 'none',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: palette.accent }}
              />
              {activePresetLabel ?? 'Dwok'}
            </span>
            <span
              className="flex h-5 items-center px-2.5 text-[10px] opacity-60"
              style={{ color: palette.muted }}
            >
              New Tab
            </span>
          </div>
          <div
            className="flex items-center gap-2 px-2.5 py-2"
            style={{
              backgroundColor: palette.toolbar,
              backdropFilter: appearance.glassMode ? 'blur(12px)' : undefined,
            }}
          >
            <div
              className="flex h-6 flex-1 items-center px-2.5 text-[10px]"
              style={{
                backgroundColor:
                  appearance.omniboxStyle === 'flat' || appearance.omniboxStyle === 'underline'
                    ? 'transparent'
                    : palette.omnibox,
                color: palette.muted,
                borderRadius: previewOmniboxRadius,
                border:
                  appearance.omniboxStyle === 'underline'
                    ? 'none'
                    : `1px solid ${palette.border}`,
                borderBottom: `1px solid ${
                  appearance.omniboxStyle === 'underline' ? palette.accent : palette.border
                }`,
              }}
            >
              diynosk.app/appearance
            </div>
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: palette.accent }}
            />
          </div>
          {/* Mini NTP canvas strip */}
          <div
            className="flex h-9 items-center justify-center gap-2 border-t px-3"
            style={{
              ...previewNtpBg,
              borderColor: appearance.borderWeight === 'none' ? 'transparent' : palette.border,
            }}
          >
            {ntp.showClock && (
              <span
                className="text-[11px] font-semibold tabular-nums"
                style={{ color: palette.text }}
              >
                {ntp.clock24h ? '14:20' : '02:20 PM'}
              </span>
            )}
            {ntp.greeting?.trim() && (
              <span className="truncate text-[10px]" style={{ color: palette.muted }}>
                · {ntp.greeting.trim()}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Studio navigation tabs */}
      <div
        role="tablist"
        aria-label="Advanced appearance sections"
        className="flex gap-1 overflow-x-auto border-b border-[var(--diynosk-border)] px-5"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`relative inline-flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'text-[var(--diynosk-text)]'
                  : 'text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
              {active && (
                <span
                  className="absolute inset-x-1 bottom-0 h-[2px] rounded-full"
                  style={{ backgroundColor: 'var(--diynosk-accent)' }}
                />
              )}
            </button>
          );
        })}
      </div>

      {ioMessage && (
        <div
          className={`flex items-center justify-between border-b border-[var(--diynosk-border)] px-5 py-2 text-[11px] ${
            ioMessage.kind === 'err' ? 'text-[#F87171]' : 'text-[var(--diynosk-text)]'
          }`}
        >
          <span>{ioMessage.text}</span>
          <button
            type="button"
            onClick={() => setIoMessage(null)}
            className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="p-5">
        {/* TAB 1: PRESETS & SAVED THEMES */}
        {tab === 'presets' && (
          <div className="space-y-4">
            {/* Save current setup + search */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={themeName}
                  onChange={(e) => setThemeName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveCustomTheme();
                  }}
                  placeholder="Save current setup as…"
                  aria-label="Custom theme name"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleSaveCustomTheme()}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: settings.accentColor }}
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Save
                </button>
              </div>

              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--diynosk-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={presetQuery}
                  onChange={(e) => setPresetQuery(e.target.value)}
                  placeholder="Search themes (GitHub, Discord, Dracula…)"
                  aria-label="Search themes"
                  className="h-8 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] pr-7 pl-8 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                />
                {presetQuery && (
                  <button
                    type="button"
                    onClick={() => setPresetQuery('')}
                    aria-label="Clear theme search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-w-md">
              <Segmented<PresetFilter>
                compact
                ariaLabel="Filter theme presets"
                value={presetFilter}
                options={[
                  { id: 'all', label: `All (${customThemes.length + FAMOUS_SITE_THEMES.length})` },
                  { id: 'site', label: 'Sites & Apps' },
                  { id: 'palette', label: 'Palettes' },
                  { id: 'user', label: `Saved (${customThemes.length})` },
                ]}
                onChange={setPresetFilter}
              />
            </div>

            {filteredPresets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--diynosk-border)] py-8 text-center text-xs text-[var(--diynosk-muted)]">
                {presetFilter === 'user' && customThemes.length === 0
                  ? 'No saved themes yet. Customize colors above and click Save.'
                  : 'No themes match your search.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {filteredPresets.map((preset) => (
                  <PresetCard
                    key={preset.id}
                    preset={preset}
                    active={appearance.activePresetId === preset.id}
                    onSelect={() => applyPreset(preset)}
                    onDuplicate={() => handleSaveCustomTheme(preset)}
                    onDelete={
                      preset.category === 'user'
                        ? () => handleDeleteCustomTheme(preset.id)
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: FULL COLOR TOKEN EDITOR + HARMONY TOOLS */}
        {tab === 'colors' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--diynosk-border)] pb-3">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5 text-[var(--diynosk-muted)]">
                  Text:{' '}
                  <strong className="font-mono-tabular text-[var(--diynosk-text)]">
                    {textContrast.toFixed(1)}:1
                  </strong>
                  <span className="font-semibold" style={{ color: textBadge.color }}>
                    {textBadge.label}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 text-[var(--diynosk-muted)]">
                  Accent:{' '}
                  <strong className="font-mono-tabular text-[var(--diynosk-text)]">
                    {accentContrast.toFixed(1)}:1
                  </strong>
                  <span className="font-semibold" style={{ color: accentBadge.color }}>
                    {accentBadge.label}
                  </span>
                </span>
                {needsContrastFix && (
                  <button
                    type="button"
                    onClick={handleFixContrast}
                    className="inline-flex items-center gap-1 rounded-md bg-[var(--diynosk-hover)] px-2 py-0.5 text-[11px] font-medium text-[var(--diynosk-text)] hover:opacity-90"
                  >
                    <Wand2 className="h-3 w-3" style={{ color: '#FBBF24' }} aria-hidden="true" />
                    Fix contrast
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAutoHarmony}
                  title="Generate a cohesive palette tinted from your current accent color"
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  <Wand2 className="h-3 w-3" aria-hidden="true" />
                  Harmony
                </button>
                <button
                  type="button"
                  onClick={handleRandomPalette}
                  title="Generate a tasteful random palette"
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  <Dices className="h-3 w-3" aria-hidden="true" />
                  Random
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(paletteToCssString(palette), 'Copied CSS variables')}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  Copy CSS
                </button>
                <div className="w-[144px]">
                  <Segmented<'dark' | 'light'>
                    compact
                    ariaLabel="Base color scheme"
                    value={palette.scheme}
                    options={[
                      { id: 'dark', label: 'Dark' },
                      { id: 'light', label: 'Light' },
                    ]}
                    onChange={(scheme) =>
                      updateAppearance({
                        customPalette: {
                          ...(appearance.customPalette ?? {}),
                          scheme,
                        },
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
              {PALETTE_FIELD_META.map(({ key, label, hint }) => {
                const value = palette[key];
                const isOverridden = Boolean(appearance.customPalette?.[key]);
                const draft = hexDrafts[key] ?? value;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 border-b border-[var(--diynosk-border)]/55 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-[var(--diynosk-text)]">
                        {label}
                      </div>
                      <div className="truncate text-[10.5px] text-[var(--diynosk-muted)]">
                        {hint}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <label className="relative h-7 w-7 shrink-0 cursor-pointer overflow-hidden rounded-md border border-[var(--diynosk-border)] ring-1 ring-inset ring-white/10">
                        <input
                          type="color"
                          aria-label={`${label} color picker`}
                          value={normalizeHexColor(value, '#000000')}
                          onChange={(e) => {
                            setColorToken(key, e.target.value);
                            setHexDrafts((prev) => ({ ...prev, [key]: e.target.value }));
                          }}
                          className="absolute -inset-2 h-12 w-12 cursor-pointer border-0 bg-transparent p-0"
                        />
                      </label>
                      <input
                        type="text"
                        aria-label={`${label} hex value`}
                        value={draft}
                        onChange={(e) => {
                          const v = e.target.value;
                          setHexDrafts((prev) => ({ ...prev, [key]: v }));
                          if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim())) {
                            setColorToken(key, v);
                          }
                        }}
                        onBlur={() =>
                          setHexDrafts((prev) => ({ ...prev, [key]: palette[key] }))
                        }
                        className="h-7 w-[78px] rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 font-mono text-[11px] uppercase text-[var(--diynosk-text)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                      />
                      {isOverridden && (
                        <button
                          type="button"
                          onClick={() => resetColorToken(key)}
                          aria-label={`Reset ${label}`}
                          title="Reset to default"
                          className="flex h-6 w-6 items-center justify-center rounded text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: TYPOGRAPHY, SHAPE, DENSITY, GLASS & SPACING */}
        {tab === 'layout' && (
          <div className="space-y-5">
            {/* Interface font specimen cards (zero truncation) */}
            <div>
              <div className="mb-2 text-xs font-medium text-[var(--diynosk-text)]">
                Interface font
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {APPEARANCE_FONTS.map((font) => {
                  const active = (appearance.fontFamily ?? 'sans') === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateAppearance({ fontFamily: font.id })}
                      className={`rounded-lg border px-3 py-2.5 text-left transition-all ${
                        active
                          ? 'border-[var(--diynosk-accent)] bg-[var(--diynosk-surface-elevated)] ring-1 ring-[var(--diynosk-accent)]/50'
                          : 'border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)]/50 hover:border-[var(--diynosk-muted)]'
                      }`}
                    >
                      <div
                        className="text-lg font-semibold leading-none text-[var(--diynosk-text)]"
                        style={{ fontFamily: font.cssValue }}
                      >
                        Aa
                      </div>
                      <div className="mt-2 truncate text-[11.5px] font-semibold text-[var(--diynosk-text)]">
                        {font.label}
                      </div>
                      <div className="truncate text-[10px] text-[var(--diynosk-muted)]">
                        {font.preview}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sliders with sleek themed track */}
            <div className="grid grid-cols-1 gap-5 border-t border-[var(--diynosk-border)] pt-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--diynosk-text)]">UI scale</span>
                  <span className="flex items-center gap-2">
                    <strong className="font-mono-tabular text-[var(--diynosk-text)]">
                      {appearance.uiScale ?? 100}%
                    </strong>
                    {(appearance.uiScale ?? 100) !== 100 && (
                      <button
                        type="button"
                        onClick={() => updateAppearance({ uiScale: 100 })}
                        className="text-[11px] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                      >
                        Reset
                      </button>
                    )}
                  </span>
                </div>
                <input
                  type="range"
                  min={85}
                  max={125}
                  step={5}
                  aria-label="UI scale percentage"
                  value={appearance.uiScale ?? 100}
                  onChange={(e) => updateAppearance({ uiScale: Number(e.target.value) })}
                  className="diynosk-slider w-full"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--diynosk-text)]">Sidebar width</span>
                  <span className="flex items-center gap-2">
                    <strong className="font-mono-tabular text-[var(--diynosk-text)]">
                      {appearance.sidebarWidth ?? 232}px
                    </strong>
                    {(appearance.sidebarWidth ?? 232) !== 232 && (
                      <button
                        type="button"
                        onClick={() => updateAppearance({ sidebarWidth: 232 })}
                        className="text-[11px] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                      >
                        Reset
                      </button>
                    )}
                  </span>
                </div>
                <input
                  type="range"
                  min={190}
                  max={300}
                  step={4}
                  aria-label="Sidebar width pixels"
                  value={appearance.sidebarWidth ?? 232}
                  onChange={(e) => updateAppearance({ sidebarWidth: Number(e.target.value) })}
                  className="diynosk-slider w-full"
                />
              </div>
            </div>

            {/* Unified segmented layout controls — zero wrapping */}
            <div className="grid grid-cols-1 gap-4 border-t border-[var(--diynosk-border)] pt-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Corner radius
                </div>
                <Segmented
                  compact
                  ariaLabel="Corner radius"
                  value={appearance.radiusScale ?? 'default'}
                  options={RADIUS_OPTIONS}
                  onChange={(radiusScale) => updateAppearance({ radiusScale })}
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Toolbar density
                </div>
                <Segmented
                  compact
                  ariaLabel="Toolbar density"
                  value={appearance.toolbarDensity ?? 'comfortable'}
                  options={DENSITY_OPTIONS}
                  onChange={(toolbarDensity) => updateAppearance({ toolbarDensity })}
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Tab shape
                </div>
                <Segmented
                  compact
                  ariaLabel="Tab shape"
                  value={appearance.tabShape ?? 'rounded'}
                  options={TAB_SHAPE_OPTIONS}
                  onChange={(tabShape) => updateAppearance({ tabShape })}
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Tab width
                </div>
                <Segmented
                  compact
                  ariaLabel="Tab width"
                  value={appearance.tabWidth ?? 'standard'}
                  options={TAB_WIDTH_OPTIONS}
                  onChange={(tabWidth) => updateAppearance({ tabWidth })}
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Address bar style
                </div>
                <Segmented
                  compact
                  ariaLabel="Address bar style"
                  value={appearance.omniboxStyle ?? 'pill'}
                  options={OMNIBOX_STYLE_OPTIONS}
                  onChange={(omniboxStyle) => updateAppearance({ omniboxStyle })}
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Border weight
                </div>
                <Segmented
                  compact
                  ariaLabel="Border weight"
                  value={appearance.borderWeight ?? 'standard'}
                  options={BORDER_WEIGHT_OPTIONS}
                  onChange={(borderWeight) => updateAppearance({ borderWeight })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-2 border-t border-[var(--diynosk-border)] pt-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Letter spacing
                </div>
                <Segmented
                  compact
                  ariaLabel="Letter spacing"
                  value={appearance.letterSpacing ?? 'normal'}
                  options={LETTER_SPACING_OPTIONS}
                  onChange={(letterSpacing) => updateAppearance({ letterSpacing })}
                />
              </div>

              <div className="flex items-end">
                <div className="w-full">
                  <MiniToggle
                    label="Frosted glass surfaces"
                    checked={Boolean(appearance.glassMode)}
                    accentColor={palette.accent}
                    onChange={(glassMode) => updateAppearance({ glassMode })}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: NEW TAB PAGE & CUSTOM CSS */}
        {tab === 'newtab' && (
          <div className="space-y-5">
            {/* Background selector */}
            <div>
              <div className="mb-2 text-xs font-medium text-[var(--diynosk-text)]">
                New Tab background
              </div>
              <Segmented<NtpBackgroundMode>
                compact
                ariaLabel="New Tab background mode"
                value={ntp.backgroundMode}
                options={[
                  { id: 'glow', label: 'Glow' },
                  { id: 'theme', label: 'Theme' },
                  { id: 'gradient', label: 'Gradient' },
                  { id: 'solid', label: 'Color' },
                  { id: 'image', label: 'Wallpaper' },
                ]}
                onChange={(backgroundMode) => updateNtp({ backgroundMode })}
              />

              {ntp.backgroundMode === 'solid' && (
                <div className="mt-3 flex items-center gap-2.5">
                  <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-md border border-[var(--diynosk-border)] ring-1 ring-inset ring-white/10">
                    <input
                      type="color"
                      aria-label="New Tab solid color"
                      value={normalizeHexColor(ntp.backgroundColor ?? palette.bg, palette.bg)}
                      onChange={(e) => updateNtp({ backgroundColor: e.target.value })}
                      className="absolute -inset-2 h-12 w-12 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                  <span className="font-mono text-xs uppercase text-[var(--diynosk-muted)]">
                    {ntp.backgroundColor ?? palette.bg}
                  </span>
                </div>
              )}

              {ntp.backgroundMode === 'gradient' && (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {NTP_GRADIENT_PRESETS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          updateNtp({
                            gradientFrom: g.from,
                            gradientTo: g.to,
                            gradientAngle: g.angle,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--diynosk-border)] px-2 py-1 text-[11px] font-medium text-[var(--diynosk-text)] transition-colors hover:border-[var(--diynosk-muted)]"
                      >
                        <span
                          className="h-3 w-5 rounded-sm"
                          style={{
                            backgroundImage: `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
                          }}
                        />
                        {g.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="flex items-center gap-2 text-xs text-[var(--diynosk-muted)]">
                      <input
                        type="color"
                        value={normalizeHexColor(ntp.gradientFrom ?? palette.accent, '#1a0b12')}
                        onChange={(e) => updateNtp({ gradientFrom: e.target.value })}
                        className="h-7 w-9 cursor-pointer rounded border border-[var(--diynosk-border)] bg-transparent p-0"
                      />
                      <span>From</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-[var(--diynosk-muted)]">
                      <input
                        type="color"
                        value={normalizeHexColor(ntp.gradientTo ?? palette.bg, '#09090d')}
                        onChange={(e) => updateNtp({ gradientTo: e.target.value })}
                        className="h-7 w-9 cursor-pointer rounded border border-[var(--diynosk-border)] bg-transparent p-0"
                      />
                      <span>To</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-[var(--diynosk-muted)]">
                      <span className="shrink-0 font-mono-tabular">{ntp.gradientAngle ?? 145}°</span>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={ntp.gradientAngle ?? 145}
                        onChange={(e) => updateNtp({ gradientAngle: Number(e.target.value) })}
                        className="diynosk-slider flex-1"
                      />
                    </label>
                  </div>
                </div>
              )}

              {ntp.backgroundMode === 'image' && (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="url"
                      value={ntp.imageUrl?.startsWith('data:') ? '' : ntp.imageUrl ?? ''}
                      onChange={(e) => updateNtp({ imageUrl: e.target.value })}
                      placeholder={
                        ntp.imageUrl?.startsWith('data:')
                          ? 'Using uploaded local wallpaper'
                          : 'https://… image URL'
                      }
                      aria-label="New Tab wallpaper URL"
                      className="h-8 min-w-[200px] flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                    />
                    <input
                      ref={imageUploadRef}
                      type="file"
                      accept="image/*"
                      onChange={handleWallpaperUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => imageUploadRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                    >
                      <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      Upload
                    </button>
                    {ntp.imageUrl && (
                      <button
                        type="button"
                        onClick={() => updateNtp({ imageUrl: '' })}
                        className="h-8 rounded-lg px-2.5 text-xs text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[#F87171]"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <label className="text-xs text-[var(--diynosk-muted)]">
                      <span className="mb-1.5 flex justify-between">
                        <span>Dim</span>
                        <span className="font-mono-tabular">{ntp.imageDim ?? 45}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={90}
                        value={ntp.imageDim ?? 45}
                        onChange={(e) => updateNtp({ imageDim: Number(e.target.value) })}
                        className="diynosk-slider w-full"
                      />
                    </label>
                    <label className="text-xs text-[var(--diynosk-muted)]">
                      <span className="mb-1.5 flex justify-between">
                        <span>Blur</span>
                        <span className="font-mono-tabular">{ntp.imageBlur ?? 0}px</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={ntp.imageBlur ?? 0}
                        onChange={(e) => updateNtp({ imageBlur: Number(e.target.value) })}
                        className="diynosk-slider w-full"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Clock, greeting & search width */}
            <div className="grid grid-cols-1 gap-4 border-t border-[var(--diynosk-border)] pt-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Clock font
                </div>
                <Segmented<NtpClockFontId>
                  compact
                  ariaLabel="New Tab clock font"
                  value={ntp.clockFont ?? 'display'}
                  options={[
                    { id: 'display', label: 'Display' },
                    { id: 'sans', label: 'Sans' },
                    { id: 'mono', label: 'Mono' },
                    { id: 'serif', label: 'Serif' },
                  ]}
                  onChange={(clockFont) => updateNtp({ clockFont })}
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Clock size
                </div>
                <Segmented<NtpClockSizeId>
                  compact
                  ariaLabel="New Tab clock size"
                  value={ntp.clockSize ?? 'medium'}
                  options={[
                    { id: 'small', label: 'Small' },
                    { id: 'medium', label: 'Medium' },
                    { id: 'large', label: 'Large' },
                  ]}
                  onChange={(clockSize) => updateNtp({ clockSize })}
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-[var(--diynosk-text)]">
                  Search bar width
                </div>
                <Segmented<NtpSearchWidthId>
                  compact
                  ariaLabel="New Tab search bar width"
                  value={ntp.searchBarWidth ?? 'standard'}
                  options={[
                    { id: 'compact', label: 'Compact' },
                    { id: 'standard', label: 'Standard' },
                    { id: 'wide', label: 'Wide' },
                  ]}
                  onChange={(searchBarWidth) => updateNtp({ searchBarWidth })}
                />
              </div>

              <div>
                <label
                  htmlFor="ntp-greeting-input"
                  className="mb-1.5 block text-xs font-medium text-[var(--diynosk-text)]"
                >
                  Custom greeting
                </label>
                <input
                  id="ntp-greeting-input"
                  type="text"
                  value={ntp.greeting ?? ''}
                  onChange={(e) => updateNtp({ greeting: e.target.value })}
                  placeholder="Optional line above the clock…"
                  maxLength={60}
                  className="h-8 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* Clean toggle switches grid (no boxed checkboxes) */}
            <div className="border-t border-[var(--diynosk-border)] pt-4">
              <div className="mb-1 text-xs font-medium text-[var(--diynosk-text)]">
                New Tab elements
              </div>
              <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
                <MiniToggle
                  label="Show clock"
                  checked={ntp.showClock}
                  accentColor={palette.accent}
                  onChange={(showClock) => updateNtp({ showClock })}
                />
                <MiniToggle
                  label="24-hour format"
                  checked={ntp.clock24h}
                  accentColor={palette.accent}
                  onChange={(clock24h) => updateNtp({ clock24h })}
                />
                <MiniToggle
                  label="Show date"
                  checked={ntp.showDate}
                  accentColor={palette.accent}
                  onChange={(showDate) => updateNtp({ showDate })}
                />
                <MiniToggle
                  label="Show brand mark"
                  checked={ntp.showBranding}
                  accentColor={palette.accent}
                  onChange={(showBranding) => updateNtp({ showBranding })}
                />
                <MiniToggle
                  label="Show shortcuts"
                  checked={ntp.showShortcuts}
                  accentColor={palette.accent}
                  onChange={(showShortcuts) => updateNtp({ showShortcuts })}
                />
                <MiniToggle
                  label="Show top info bar"
                  checked={ntp.showTopStats}
                  accentColor={palette.accent}
                  onChange={(showTopStats) => updateNtp({ showTopStats })}
                />
              </div>
            </div>

            {/* Custom CSS Studio with 1-click snippets */}
            <div className="border-t border-[var(--diynosk-border)] pt-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="diynosk-custom-css-editor"
                  className="text-xs font-medium text-[var(--diynosk-text)]"
                >
                  Custom CSS
                  {cssLineCount > 0 && (
                    <span className="ml-2 font-mono-tabular text-[10.5px] font-normal text-[var(--diynosk-muted)]">
                      {cssLineCount} active {cssLineCount === 1 ? 'line' : 'lines'}
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  {appearance.customCss && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCopyText(appearance.customCss ?? '', 'Copied custom CSS')}
                        className="text-[11px] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                      >
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => updateAppearance({ customCss: '' })}
                        className="text-[11px] text-[var(--diynosk-muted)] hover:text-[#F87171]"
                      >
                        Clear
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="mb-2 flex flex-wrap gap-1.5">
                {CUSTOM_CSS_SNIPPETS.map((snip) => (
                  <button
                    key={snip.id}
                    type="button"
                    onClick={() => {
                      const prev = (appearance.customCss ?? '').trim();
                      updateAppearance({
                        customCss: prev ? `${prev}\n${snip.css}` : snip.css,
                      });
                      flash(`Added "${snip.label}"`);
                    }}
                    className="rounded-md border border-[var(--diynosk-border)] px-2 py-1 text-[10.5px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                  >
                    + {snip.label}
                  </button>
                ))}
              </div>

              <textarea
                id="diynosk-custom-css-editor"
                value={appearance.customCss ?? ''}
                onChange={(e) => updateAppearance({ customCss: e.target.value })}
                spellCheck={false}
                rows={5}
                placeholder={`/* Override any browser style live */\n#diynosk-omnibox-form { border-width: 1px; }\n`}
                className="w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3 font-mono text-[11.5px] leading-relaxed text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)]/70 focus:border-[var(--diynosk-accent)] focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
