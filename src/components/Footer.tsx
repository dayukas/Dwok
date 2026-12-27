export function Footer() {
  return (
    <footer className="border-t border-[#D8DCE3] bg-white py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-8">
        <div>
          <span className="font-display text-lg font-bold tracking-tight text-[#111317]">
            Diynosk
          </span>
          <p className="mt-1 text-xs text-[#5B6472]">
            Built with Rust · Speed and memory safety from the first byte.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#5B6472]"
        >
          <a href="#engine" className="hover:text-[#111317]">
            Engine
          </a>
          <a href="#benchmarks" className="hover:text-[#111317]">
            Benchmarks
          </a>
          <a href="#security" className="hover:text-[#111317]">
            Security
          </a>
          <a href="#roadmap" className="hover:text-[#111317]">
            Roadmap
          </a>
          <a href="#waitlist" className="hover:text-[#111317]">
            Waitlist
          </a>
        </nav>

        <p className="text-xs text-[#6B7280]">© 2026 Diynosk Team</p>
      </div>
    </footer>
  );
}
