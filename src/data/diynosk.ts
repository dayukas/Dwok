export const ASSETS = {
  heroHardware: '/src/assets/images/diynosk_hero_hardware_1798333818507.jpg',
  rustCore: '/src/assets/images/diynosk_rust_core_1798333818293.jpg',
  sandboxIsolation: '/src/assets/images/diynosk_sandbox_isolation_1798333818888.jpg',
  compositorLayers: '/src/assets/images/diynosk_compositor_layers_1798333818899.jpg',
} as const;

export interface HeroMetric {
  value: string;
  label: string;
  context: string;
}

export const HERO_METRICS: HeroMetric[] = [
  {
    value: '0.42 ms',
    label: 'Layout pass target',
    context: 'Incremental reflow on 1,200 DOM nodes',
  },
  {
    value: '0',
    label: 'Unsafe DOM allocations',
    context: 'Safe ownership enforced by rustc',
  },
  {
    value: '3.1×',
    label: 'Faster CSS cascade',
    context: 'Work-stealing across 8+ CPU threads',
  },
  {
    value: '68 MB',
    label: 'Idle tab overhead',
    context: 'Arena-packed renderer baseline',
  },
];

export interface PipelineStage {
  id: string;
  index: string;
  title: string;
  summary: string;
  guarantee: string;
  legacyProblem: string;
  diynoskSolution: string;
  parallelism: string;
  codeSnippet: string;
  image: string;
  imageAlt: string;
  lanes: { name: string; widthPercent: number; threads: string }[];
}

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 'parser',
    index: '01',
    title: 'Zero-Copy Tokenizer & Parser',
    summary:
      'Incoming UTF-8 byte streams are sliced into typed HTML5 tokens without redundant string cloning or raw pointer arithmetic.',
    guarantee: 'Eliminates buffer over-reads during untrusted network parsing.',
    legacyProblem:
      'C++ parsers juggle raw char buffers and manual reference counts while racing against asynchronous script insertion.',
    diynoskSolution:
      'Borrowed string slices tied to immutable network buffers let Diynosk build the DOM tree in a single linear pass.',
    parallelism: 'Streaming I/O + speculative preload',
    codeSnippet: `pub fn parse_chunk<'a>(bytes: &'a [u8], arena: &DomArena) -> Result<NodeId, ParseError> {
  let stream = ByteSlice::validated_utf8(bytes)?;
  for token in Tokenizer::new(stream) {
    arena.append_checked(token?)?;
  }
  Ok(arena.root())
}`,
    image: ASSETS.rustCore,
    imageAlt: 'Isometric brushed titanium and copper pathways illustrating zero-copy Rust parsing',
    lanes: [
      { name: 'TLS decrypt stream', widthPercent: 84, threads: '1 core' },
      { name: 'UTF-8 slice validation', widthPercent: 62, threads: 'SIMD' },
      { name: 'Arena DOM append', widthPercent: 92, threads: '1 core' },
    ],
  },
  {
    id: 'layout',
    index: '02',
    title: 'Parallel Style & Layout Engine',
    summary:
      'Independent DOM subtrees compute CSS selectors, flexbox constraints, and text shaping concurrently via Rayon work-stealing queues.',
    guarantee: 'Data-race freedom proven at compile time before shipping.',
    legacyProblem:
      'Single-threaded style recalculation stalls complex web apps and drops scroll frames whenever scripts mutate classes.',
    diynoskSolution:
      'Immutable style snapshots and disjoint mutable tree borrows allow every CPU core to resolve sibling subtrees in parallel.',
    parallelism: '8–16 core work-stealing scheduler',
    codeSnippet: `pub fn resolve_styles(root: &Node, sheet: &Stylesheet) -> StyledTree {
  root.children()
    .par_iter()
    .map(|branch| compute_subtree(branch, sheet))
    .collect_into_tree()
}`,
    image: ASSETS.rustCore,
    imageAlt: 'Brushed titanium parallel compute blocks connected by copper channels',
    lanes: [
      { name: 'Selector bloom filter', widthPercent: 96, threads: '8 cores' },
      { name: 'Cascade & inheritance', widthPercent: 88, threads: '8 cores' },
      { name: 'Box constraint solve', widthPercent: 79, threads: '6 cores' },
    ],
  },
  {
    id: 'sandbox',
    index: '03',
    title: 'Memory-Safe Process Sandbox',
    summary:
      'Every origin runs inside a stripped OS process with seccomp/pledge boundaries, while extensions execute inside capability-scoped WebAssembly.',
    guarantee: 'Zero ambient filesystem, clipboard, or cross-origin memory access.',
    legacyProblem:
      'Over 65% of high-severity browser CVEs stem from C++ memory corruption inside shared renderer and parser libraries.',
    diynoskSolution:
      'Strict Rust lifetimes close the door on use-after-free bugs, and typed IPC channels enforce explicit origin permissions.',
    parallelism: 'Isolated per-site workers',
    codeSnippet: `pub fn grant_ipc(origin: Origin, cap: Capability) -> Result<Channel, SandboxDenied> {
  Policy::strict().verify(origin, cap)?;
  Channel::bounded_typed(origin.pid(), cap.scope())
}`,
    image: ASSETS.sandboxIsolation,
    imageAlt: 'Four parallel frosted glass containment chambers in a machined dark slate frame',
    lanes: [
      { name: 'Origin renderer isolate', widthPercent: 94, threads: '1 proc / site' },
      { name: 'Typed IPC broker', widthPercent: 72, threads: 'Zero-copy' },
      { name: 'Wasm extension jail', widthPercent: 66, threads: 'Capability gated' },
    ],
  },
  {
    id: 'compositor',
    index: '04',
    title: 'GPU Display List Compositor',
    summary:
      'Layout emits flat, cache-friendly display lists directly to Vulkan, Metal, or DirectX 12 via wgpu so scrolling stays locked at 120 Hz.',
    guarantee: 'Deterministic frame pacing with no garbage-collection pauses.',
    legacyProblem:
      'Heavy main-thread paint invalidations trigger CPU raster bottlenecks and uneven frame times on high-refresh displays.',
    diynoskSolution:
      'Retained tile layers upload dirty regions only once, keeping animations responsive even during heavy JavaScript execution.',
    parallelism: 'Async GPU command buffers',
    codeSnippet: `pub fn submit_frame(list: DisplayList, gpu: &GpuDevice) -> FrameReceipt {
  let encoder = gpu.begin_encoder("diynosk_frame");
  encoder.draw_retained_tiles(list.dirty_regions());
  gpu.present_locked_120hz(encoder.finish())
}`,
    image: ASSETS.compositorLayers,
    imageAlt: 'Stacked optical crystal planes catching warm copper edge refraction over dark anodized metal',
    lanes: [
      { name: 'Display list flatten', widthPercent: 86, threads: '2 cores' },
      { name: 'Dirty tile raster', widthPercent: 98, threads: 'GPU async' },
      { name: 'Swapchain present', widthPercent: 91, threads: '120 Hz lock' },
    ],
  },
];

export interface ExploitComparison {
  id: string;
  label: string;
  shareNote: string;
  summary: string;
  legacyOutcome: string;
  diynoskOutcome: string;
  defenseLayer: string;
}

export const EXPLOIT_COMPARISONS: ExploitComparison[] = [
  {
    id: 'uaf',
    label: 'Use-After-Free',
    shareNote: 'Leading browser CVE category',
    summary:
      'A malicious script mutates the DOM during a callback, causing the engine to dereference freed node memory.',
    legacyOutcome:
      'Dangling C++ pointer reads stale heap memory and opens an arbitrary code execution primitive.',
    diynoskOutcome:
      'Rejected by Rust borrow checking before compilation. Arena-indexed handles cannot reference freed nodes.',
    defenseLayer: 'Compile-time ownership + generational NodeId handles',
  },
  {
    id: 'overflow',
    label: 'Buffer Overflow',
    shareNote: 'Parser & media attack surface',
    summary:
      'A crafted image header or malformed font table writes beyond an allocated stack or heap buffer boundary.',
    legacyOutcome:
      'Adjacent memory structures are overwritten, corrupting control flow or leaking session tokens.',
    diynoskOutcome:
      'Slice bounds are checked automatically, and image/font decoders run in pure safe Rust crates inside an OS jail.',
    defenseLayer: 'Bounds-checked slices + safe media decoders',
  },
  {
    id: 'datarace',
    label: 'Data Race',
    shareNote: 'Multi-threaded engine hazard',
    summary:
      'Background layout and main-thread DOM mutation touch the same style struct simultaneously.',
    legacyOutcome:
      'Non-deterministic state corruption creates intermittent crashes and hard-to-reproduce security flaws.',
    diynoskOutcome:
      'Send/Sync trait bounds guarantee shared state is either immutable or explicitly synchronized.',
    defenseLayer: 'Type-system thread safety (Send + Sync)',
  },
  {
    id: 'extension',
    label: 'Extension Escalation',
    shareNote: 'Supply-chain attack vector',
    summary:
      'A compromised browser extension attempts to exfiltrate cookies or inject scripts across sensitive banking tabs.',
    legacyOutcome:
      'Overly broad manifest permissions let background scripts intercept traffic and read unrelated tabs.',
    diynoskOutcome:
      'Extensions compile to WebAssembly with explicit per-origin capabilities that can be revoked per tab.',
    defenseLayer: 'Wasm capability sandbox + zero ambient trust',
  },
];

export interface RoadmapMilestone {
  phase: string;
  quarter: string;
  title: string;
  statusLabel: string;
  description: string;
}

export const ROADMAP_MILESTONES: RoadmapMilestone[] = [
  {
    phase: 'Phase 01',
    quarter: 'Q1 2027',
    title: 'Core HTML5 & Parallel CSS Prototype',
    statusLabel: 'In progress',
    description:
      'Complete zero-copy tokenizer, arena DOM tree, flexbox/grid parallel layout solver, and deterministic render snapshot harness.',
  },
  {
    phase: 'Phase 02',
    quarter: 'Q2 2027',
    title: 'Origin Sandbox & GPU Compositor',
    statusLabel: 'Planned',
    description:
      'Ship strict per-site process isolation on Linux, macOS, and Windows with hardware-accelerated wgpu tile compositing.',
  },
  {
    phase: 'Phase 03',
    quarter: 'Q3 2027',
    title: 'Private Alpha & Wasm Extension API',
    statusLabel: 'Planned',
    description:
      'Open early builds to waitlist engineers with keyboard-first navigation, vertical tabs, and capability-gated extensions.',
  },
  {
    phase: 'Phase 04',
    quarter: 'Q4 2027',
    title: 'Public Beta & Open Security Audit',
    statusLabel: 'Upcoming',
    description:
      'Publish reproducible cross-engine benchmark suites and commission an independent third-party fuzzing and security review.',
  },
];
