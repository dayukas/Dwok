import { useState } from 'react';
import { Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { href: '#engine', label: 'Engine' },
  { href: '#benchmarks', label: 'Benchmarks' },
  { href: '#security', label: 'Security' },
  { href: '#roadmap', label: 'Roadmap' },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#D8DCE3]/90 bg-[#F6F7F9]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6 lg:px-8">
        <a
          href="#top"
          className="font-display text-xl font-bold tracking-tight text-[#111317] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C84B11]"
        >
          Diynosk
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#47505E]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 py-1 underline-offset-8 decoration-[#C84B11] decoration-2 transition-colors duration-150 hover:text-[#111317] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C84B11]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#waitlist"
            className="hidden sm:inline-flex items-center justify-center rounded-md bg-[#C84B11] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#A93D0B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111317]"
          >
            Join Waitlist
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#D8DCE3] bg-white text-[#111317] md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B11]"
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Mobile navigation"
          className="border-t border-[#D8DCE3] bg-[#F6F7F9] px-6 py-4 md:hidden"
        >
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="py-2 text-base font-medium text-[#111317] transition-colors hover:text-[#C84B11]"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#waitlist"
              onClick={() => setMenuOpen(false)}
              className="mt-2 inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#C84B11] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#A93D0B]"
            >
              Join Waitlist
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
