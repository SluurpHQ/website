// Any address the site has no page for.
export const data = { title: "Page not found", description: "The requested page could not be found." };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <svg className="mb-8 h-40 w-auto" viewBox="0 0 200 160" fill="none" aria-hidden="true">
        <ellipse cx="100" cy="148" rx="70" ry="6" fill="currentColor" opacity=".08" />
        <rect x="95" y="28" width="10" height="122" rx="3" fill="#78716c" />
        <path d="M108 36h62l14 13-14 13h-62z" fill="#f97316" />
        <path d="M92 70H34L20 83l14 13h58z" fill="#8b5cf6" />
        <path d="M108 104h44l12 11-12 11h-44z" fill="#a8a29e" />
        <text x="139" y="54" textAnchor="middle" fontSize="16" fontWeight="700" fill="#fff">404</text>
        <text x="57" y="88" textAnchor="middle" fontSize="16" fontWeight="700" fill="#fff">?</text>
        <circle cx="100" cy="24" r="7" fill="#78716c" />
      </svg>
      <h1 className="text-3xl font-semibold tracking-tight text-balance">Page not found</h1>
      <p className="mt-3 text-pretty opacity-70">The URL may be mistyped, or this page may have moved.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a href="/" className="rounded-lg bg-violet-600 px-4 py-2 font-medium text-white hover:bg-violet-500">Go home</a>
        <a href="/docs" className="rounded-lg border border-current/15 px-4 py-2 font-medium hover:bg-current/5">Read the docs</a>
      </div>
    </main>
  );
}
