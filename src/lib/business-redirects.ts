// The addresses of the store sections that Business management replaced (owner, 2026-12-21), and of the
// lists before them. A bookmark or an old link opens the same business: an app store's ID is its
// business's ID (pos-backend app-businesses.prisma).

const to = (source: string, destination: string) => ({ source, destination, permanent: false });

export const businessRedirects = [
  ...["/stores", "/app-businesses", "/restaurants", "/installs", "/keys"].map((source) => to(source, "/businesses")),
  to("/stores/:id", "/businesses/:id"),
  to("/app-businesses/:id", "/businesses/:id"),
  to("/restaurants/:id", "/businesses/:id?tab=sales"),
];
