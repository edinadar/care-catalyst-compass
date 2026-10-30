import logo from "@/assets/meridian_health_network.png.asset.json";

/** Site-wide copyright footer: Meridian Health Network mark plus ownership line. */
export function AppFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t bg-card">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-6 text-center sm:flex-row sm:justify-between sm:text-left sm:pr-28">
        <img
          src={logo.url}
          alt="Meridian Health Network — People. Health. Progress."
          className="h-9 w-auto"
          width={241}
          height={57}
        />
        <div className="text-xs text-muted-foreground">
          <p>
            &copy; {year} Meridian Health Network. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
