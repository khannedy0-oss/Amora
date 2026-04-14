import { useEffect, useState } from "react";

const BackendErrorPage = () => {
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    document.title = "CampusMatch • Backend Unavailable";
  }, []);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="max-w-xl w-full rounded-[32px] border border-border bg-card/95 p-8 shadow-2xl shadow-black/20 backdrop-blur-xl">
        <h1 className="text-3xl font-bold text-foreground mb-4">Backend Unavailable</h1>
        <p className="text-sm text-muted-foreground leading-7 mb-6">
          We couldn't reach the CampusMatch backend service. This usually means the server is not running or your network connection is interrupted.
        </p>
        <div className="space-y-4">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">What you can do</p>
          <ul className="space-y-2 text-sm text-foreground/90">
            <li>• Make sure the backend server is running on <span className="font-semibold">http://localhost:4000</span>.</li>
            <li>• Check your internet connection or local network settings.</li>
            <li>• Try refreshing the page after the backend is available.</li>
          </ul>
          <button
            type="button"
            className="w-full rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            onClick={() => {
              setRetrying(true);
              window.location.reload();
            }}
            disabled={retrying}
          >
            {retrying ? "Retrying..." : "Retry connection"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BackendErrorPage;
