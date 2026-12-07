import type React from "react"
import Link from "next/link"

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen relative flex overflow-hidden">
      {/* Same background treatment as the landing page hero */}
      <div className="absolute inset-0 z-0">
        <img src="/assets/pink_carbon_hero.png" alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-slate-950/75"></div>
      </div>

      <div className="w-full flex items-center justify-center p-4 sm:p-8 relative z-10">
        <div className="w-full max-w-md rounded-2xl bg-slate-950/60 border border-white/20 backdrop-blur-md p-6 sm:p-8 shadow-2xl">
          <div className="flex justify-center mb-3">
            <Link
              href="/"
              className="flex items-center no-underline rounded-full px-3 py-1 hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-slate-950"
              aria-label="Go to home page"
            >
              <span className="text-pink-300 text-3xl md:text-4xl font-bold">PINK</span>
              <span className="text-white text-3xl md:text-4xl font-bold">CARBON</span>
            </Link>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
