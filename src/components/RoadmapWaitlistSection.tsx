import { useEffect, useState, FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ROADMAP_MILESTONES } from '../data/diynosk';
import {
  OperatingSystem,
  WAITLIST_STORAGE_KEY,
  ValidationErrors,
  WaitlistEntry,
  createWaitlistEntry,
  formatOperatingSystem,
  parseStoredWaitlistEntry,
  validateWaitlistInput,
} from '../utils/waitlist';

const OS_OPTIONS: { value: OperatingSystem; label: string }[] = [
  { value: 'macos', label: 'macOS' },
  { value: 'linux', label: 'Linux' },
  { value: 'windows', label: 'Windows' },
];

export function RoadmapWaitlistSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [os, setOs] = useState<OperatingSystem>('linux');
  const [role, setRole] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submittedEntry, setSubmittedEntry] = useState<WaitlistEntry | null>(
    null
  );

  useEffect(() => {
    try {
      const saved = parseStoredWaitlistEntry(
        window.localStorage.getItem(WAITLIST_STORAGE_KEY)
      );
      if (saved) {
        setSubmittedEntry(saved);
      }
    } catch {
      // Ignore storage access issues in restricted environments
    }
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateWaitlistInput({ name, email, os, role });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const entry = createWaitlistEntry({ name, email, os, role });
    setSubmittedEntry(entry);
    try {
      window.localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(entry));
    } catch {
      // Continue with in-memory state if storage is unavailable
    }
  };

  const handleReset = () => {
    if (submittedEntry) {
      setName(submittedEntry.name);
      setEmail(submittedEntry.email);
      setOs(submittedEntry.os);
      setRole(submittedEntry.role);
    }
    setSubmittedEntry(null);
    setErrors({});
    try {
      window.localStorage.removeItem(WAITLIST_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <section id="roadmap" className="bg-[#F6F7F9] py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-16 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-medium text-[#C84B11]">
              Engineering Roadmap
            </p>
            <h2
              className="mt-3 font-display text-3xl font-semibold tracking-[-0.025em] text-[#111317] lg:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Built in the open, milestone by milestone.
            </h2>

            <ol className="mt-10 divide-y divide-[#D8DCE3] border-y border-[#D8DCE3]">
              {ROADMAP_MILESTONES.map((milestone) => (
                <li key={milestone.phase} className="py-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6472]">
                    <span className="font-mono-tabular font-medium text-[#111317]">
                      {milestone.phase}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{milestone.quarter}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        milestone.statusLabel === 'In progress'
                          ? 'font-medium text-[#C84B11]'
                          : ''
                      }
                    >
                      {milestone.statusLabel}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-[#111317]">
                    {milestone.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#47505E]">
                    {milestone.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <div id="waitlist" className="scroll-mt-24 lg:col-span-6">
            <div className="rounded-lg border border-[#D8DCE3] bg-white p-6 lg:sticky lg:top-24 lg:p-8">
              {submittedEntry ? (
                <div data-testid="waitlist-confirmation" className="py-4">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FCEEE6] text-[#C84B11]">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 font-display text-2xl font-semibold text-[#111317]">
                    You are on the early access list
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#47505E]">
                    Thanks, {submittedEntry.name}. We saved your spot for the
                    Diynosk private alpha and will send build notes to{' '}
                    <span className="font-medium text-[#111317]">
                      {submittedEntry.email}
                    </span>
                    .
                  </p>

                  <dl className="mt-6 divide-y divide-[#EEF0F4] border-y border-[#E5E8EE] text-sm">
                    <div className="flex items-center justify-between py-3">
                      <dt className="text-[#5B6472]">Queue position</dt>
                      <dd className="font-mono-tabular font-semibold text-[#111317]">
                        #{submittedEntry.queuePosition}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between py-3">
                      <dt className="text-[#5B6472]">Target platform</dt>
                      <dd className="font-medium text-[#111317]">
                        {formatOperatingSystem(submittedEntry.os)}
                      </dd>
                    </div>
                    {submittedEntry.role && (
                      <div className="flex items-center justify-between py-3">
                        <dt className="text-[#5B6472]">Focus</dt>
                        <dd className="font-medium text-[#111317]">
                          {submittedEntry.role}
                        </dd>
                      </div>
                    )}
                  </dl>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="mt-6 min-h-[44px] rounded-md border border-[#D8DCE3] bg-white px-4 py-2 text-sm font-medium text-[#111317] transition-colors hover:bg-[#F6F7F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B11]"
                  >
                    Update reservation details
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                  <p className="text-xs font-medium text-[#C84B11]">
                    Early Access Waitlist
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-[#111317]">
                    Test Diynosk before public beta
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5B6472]">
                    We are onboarding developers, security researchers, and
                    power users in small cohorts as each engine milestone lands.
                  </p>

                  <div className="mt-6 space-y-5">
                    <div>
                      <label
                        htmlFor="waitlist-name"
                        className="block text-sm font-medium text-[#111317]"
                      >
                        Full name
                      </label>
                      <input
                        id="waitlist-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (errors.name) {
                            setErrors((prev) => ({ ...prev, name: undefined }));
                          }
                        }}
                        aria-invalid={Boolean(errors.name)}
                        aria-describedby={
                          errors.name ? 'waitlist-name-error' : undefined
                        }
                        placeholder="Alex Rivera"
                        className={`mt-1.5 min-h-[44px] w-full rounded-md border px-3.5 py-2 text-sm text-[#111317] placeholder:text-[#8A92A0] focus:outline-none focus:ring-2 focus:ring-[#C84B11]/30 ${
                          errors.name
                            ? 'border-[#B91C1C] bg-[#FEF2F2]'
                            : 'border-[#CFD5DF] bg-white focus:border-[#C84B11]'
                        }`}
                      />
                      {errors.name && (
                        <p
                          id="waitlist-name-error"
                          className="mt-1.5 text-xs font-medium text-[#B91C1C]"
                        >
                          {errors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="waitlist-email"
                        className="block text-sm font-medium text-[#111317]"
                      >
                        Email address
                      </label>
                      <input
                        id="waitlist-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errors.email) {
                            setErrors((prev) => ({ ...prev, email: undefined }));
                          }
                        }}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={
                          errors.email ? 'waitlist-email-error' : undefined
                        }
                        placeholder="alex@company.com"
                        className={`mt-1.5 min-h-[44px] w-full rounded-md border px-3.5 py-2 text-sm text-[#111317] placeholder:text-[#8A92A0] focus:outline-none focus:ring-2 focus:ring-[#C84B11]/30 ${
                          errors.email
                            ? 'border-[#B91C1C] bg-[#FEF2F2]'
                            : 'border-[#CFD5DF] bg-white focus:border-[#C84B11]'
                        }`}
                      />
                      {errors.email && (
                        <p
                          id="waitlist-email-error"
                          className="mt-1.5 text-xs font-medium text-[#B91C1C]"
                        >
                          {errors.email}
                        </p>
                      )}
                    </div>

                    <fieldset>
                      <legend className="text-sm font-medium text-[#111317]">
                        Primary operating system
                      </legend>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {OS_OPTIONS.map((option) => {
                          const isSelected = os === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => setOs(option.value)}
                              className={`min-h-[42px] rounded-md border px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B11] ${
                                isSelected
                                  ? 'border-[#111317] bg-[#111317] text-white'
                                  : 'border-[#CFD5DF] bg-white text-[#47505E] hover:border-[#8E96A4] hover:text-[#111317]'
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <div>
                      <label
                        htmlFor="waitlist-role"
                        className="block text-sm font-medium text-[#111317]"
                      >
                        What do you want to test first?{' '}
                        <span className="font-normal text-[#6B7280]">
                          (optional)
                        </span>
                      </label>
                      <input
                        id="waitlist-role"
                        name="role"
                        type="text"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        placeholder="Tab memory usage, security isolation, Rust SDK"
                        className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#CFD5DF] bg-white px-3.5 py-2 text-sm text-[#111317] placeholder:text-[#8A92A0] focus:border-[#C84B11] focus:outline-none focus:ring-2 focus:ring-[#C84B11]/30"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="mt-7 inline-flex min-h-[46px] w-full items-center justify-center rounded-md bg-[#C84B11] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#A93D0B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111317]"
                  >
                    Reserve Early Access
                  </button>
                  <p className="mt-3 text-center text-xs text-[#6B7280]">
                    Saved locally in this preview. No spam or tracking pixels.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
