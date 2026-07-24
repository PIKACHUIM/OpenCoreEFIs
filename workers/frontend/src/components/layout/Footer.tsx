export function Footer() {
  return (
    <footer className="border-t border-gray-200/50 dark:border-white/5 bg-white/50 dark:bg-[#0A0A0F]/50 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2">
        <p className="text-sm text-gray-500 dark:text-gray-500">
          Hackintosh Bootloader Collection &copy; {new Date().getFullYear()}
        </p>
        <p className="text-sm text-gray-500 dark:text-gray-500">
          Powered by Cloudflare Workers &middot; D1 &middot; R2
        </p>
      </div>
    </footer>
  );
}
