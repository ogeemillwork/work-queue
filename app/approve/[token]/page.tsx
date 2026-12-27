import ApprovePage from "@/components/ApprovePage";

function decode(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export default function ApproveRoute({ params }: { params: { token: string } }) {
  return <ApprovePage token={decode(params.token)} />;
}
