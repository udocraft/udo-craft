import { LogoLoader } from "@udo/ui";

/** Covers the account, sign-in and sign-up, so it promises none of their layouts. */
export default function CabinetLoading() {
  return <div className="flex min-h-dvh items-center justify-center bg-background"><LogoLoader /></div>;
}
