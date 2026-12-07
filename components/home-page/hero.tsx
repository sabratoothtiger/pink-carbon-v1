import { buttonVariants } from "@/components/ui/button"

const benefits = [
  { title: "Real-time Queue Management", body: "Track every return from receipt to completion" },
  { title: "Client Transparency", body: "Automated status updates keep clients informed" },
  { title: "Team Collaboration", body: "Multiple team members, one unified system" },
  { title: "Performance Analytics", body: "Data-driven insights to optimize your workflow" },
]

export default function Hero() {
  return (
    <div className="relative min-h-screen flex items-center pt-28 pb-16 md:pt-32 md:pb-24 overflow-hidden">
      {/* Background image with a strong overlay so text always has contrast */}
      <div className="absolute inset-0 z-0">
        <img src="/assets/pink_carbon_hero.png" alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-slate-950/75"></div>
      </div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto flex flex-col items-center text-center gap-10">
          <div className="space-y-6">
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight text-white">
              Streamline Your <span className="text-pink-300">Tax Processing</span> Workflow
            </h1>
            <p className="text-lg md:text-xl text-slate-100 leading-relaxed max-w-2xl mx-auto">
              Pink Carbon transforms chaotic tax season into an organized, efficient process. Track every return,
              manage client expectations, and never lose sight of deadlines again.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center w-full sm:w-auto">
            <a
              href="/sign-up"
              className={buttonVariants({ variant: "brand", size: "xl" })}
            >
              Get Started
            </a>
          </div>

          <div className="w-full rounded-2xl bg-slate-950/60 border border-white/20 backdrop-blur-md p-6 md:p-8 shadow-2xl">
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6 text-left">
              {benefits.map((b) => (
                <li key={b.title} className="flex items-start gap-3">
                  <span
                    className="w-6 h-6 mt-0.5 bg-pink-700 rounded-full flex items-center justify-center flex-shrink-0"
                    aria-hidden="true"
                  >
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </span>
                  <div>
                    <h3 className="font-semibold text-white">{b.title}</h3>
                    <p className="text-sm text-slate-200">{b.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>
    </div>
  )
}
