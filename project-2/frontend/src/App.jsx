import { useEffect, useState } from "react";
import api from "./api/axios";

function App() {
  const [status, setStatus] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await api.get("/health");
        setStatus({ loading: false, data: res.data, error: null });
      } catch (err) {
        setStatus({
          loading: false,
          data: null,
          error: err.message || "Could not reach backend API",
        });
      }
    };

    checkHealth();
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
        <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
          Step 1 — Foundation
        </span>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">HRMS</h1>
        <p className="mt-1 text-sm text-slate-600">
          Human Resource Management System (MERN + Tailwind)
        </p>

        <div className="mt-6 rounded-xl bg-slate-50 p-4 border border-slate-200 text-sm">
          <p className="font-semibold text-slate-800">Backend Connection</p>

          {status.loading && (
            <p className="mt-2 text-slate-500">Checking /api/health...</p>
          )}

          {status.data && (
            <div className="mt-2 space-y-1">
              <p className="text-emerald-700 font-medium">
                API: {status.data.message}
              </p>
              <p className="text-slate-600">
                Database:{" "}
                <span
                  className={
                    status.data.database === "connected"
                      ? "font-semibold text-emerald-700"
                      : "font-semibold text-amber-600"
                  }
                >
                  {status.data.database}
                </span>
              </p>
            </div>
          )}

          {status.error && (
            <p className="mt-2 text-red-600">
              {status.error} — make sure the backend server is running on port
              5000.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

export default App;
