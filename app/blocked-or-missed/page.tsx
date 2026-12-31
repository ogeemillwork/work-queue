import AuthGate from "@/components/AuthGate";

export default function BlockedOrMissedRoute() {
  return <AuthGate view="blocked" />;
}
