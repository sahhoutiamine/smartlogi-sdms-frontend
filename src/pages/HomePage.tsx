import { CheckCircle2, PackageCheck } from 'lucide-react'

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-blue-600 text-white">
            <PackageCheck size={24} aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">SmartLogi SDMS</h1>
            <p className="text-sm text-slate-500">Delivery management</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 size={18} aria-hidden="true" />
          Frontend ready
        </div>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          React, TypeScript and Tailwind CSS are running. Backend integration and logistics pages will be implemented in the next steps.
        </p>
      </section>
    </main>
  )
}
