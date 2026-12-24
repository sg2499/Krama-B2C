import { ForgottenProvider } from "@/components/public/join/Forgotten";

/** Keeps the way through while a parent goes from one page to the next. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ForgottenProvider>{children}</ForgottenProvider>;
}
