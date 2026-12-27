import AuthGate from "@/components/AuthGate";

function decode(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export default function StationRoute({ params }: { params: { jobId: string; roomId: string } }) {
  return <AuthGate station={{ jobId: decode(params.jobId), roomId: decode(params.roomId) }} />;
}
