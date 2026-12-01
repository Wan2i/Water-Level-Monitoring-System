import { Activity, Droplets, Wifi } from "lucide-react";

function App() {
  return (
    <main className="min-h-screen bg-slate-950 p-8 text-white">
      <header className="mb-10">
        <h1 className="text-3xl font-bold">
          Water Monitoring System
        </h1>

        <p className="mt-2 text-slate-400">
          Real-time water level monitoring dashboard
        </p>
      </header>

      <section className="grid gap-6 md:grid-cols-3">

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <Droplets className="mb-4 text-blue-400" />

          <p className="text-slate-400">Water Level</p>

          <h2 className="mt-2 text-3xl font-bold">
            75%
          </h2>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <Activity className="mb-4 text-green-400" />

          <p className="text-slate-400">System Status</p>

          <h2 className="mt-2 text-3xl font-bold">
            Normal
          </h2>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <Wifi className="mb-4 text-green-400" />

          <p className="text-slate-400">Connection</p>

          <h2 className="mt-2 text-3xl font-bold">
            Online
          </h2>
        </div>

      </section>
    </main>
  );
}

export default App;