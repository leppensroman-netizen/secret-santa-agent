import { EventClient } from "@/components/EventClient";

export const dynamic = "force-dynamic";

export default async function EventPage(props: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await props.params;
  return <EventClient eventId={eventId} />;
}
