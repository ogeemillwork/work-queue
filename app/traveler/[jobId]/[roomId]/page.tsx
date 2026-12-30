import AuthGate from "@/components/AuthGate";

function decode(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export default function TravelerRoute({ params }: { params: { jobId: string; roomId: string } }) {
  return <AuthGate traveler={{ jobId: decode(params.jobId), roomId: decode(params.roomId) }} />;
}
