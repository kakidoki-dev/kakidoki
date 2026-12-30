export default function Loading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#141414] text-white">
      <div className="flex items-center gap-3 text-gray-300" role="status">
        <span
          aria-hidden="true"
          className="h-6 w-6 animate-spin rounded-full border-2 border-[#e6a23c] border-r-transparent"
        />
        <span>Loading KakiDoki...</span>
      </div>
    </main>
  );
}
