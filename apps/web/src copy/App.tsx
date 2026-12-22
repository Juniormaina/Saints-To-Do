function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 text-slate-900">
      <section
        aria-labelledby="welcome-heading"
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12"
      >
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-700">
          Saints
        </p>
        <h1
          id="welcome-heading"
          className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl"
        >
          To-Do
        </h1>
        <p className="mt-4 text-lg leading-8 text-slate-600">
          A calm place to organize your work, one task at a time.
        </p>
        <p className="mt-8 rounded-lg bg-indigo-50 px-4 py-3 text-sm text-indigo-950">
          The project foundation is ready. App features are coming next.
        </p>
      </section>
    </main>
  );
}

export default App;
