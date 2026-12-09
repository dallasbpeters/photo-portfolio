import { Calendar } from "@/components/calendar/Calendar";
import { myDrafts, myProfile } from "@/lib/data";

/** The content calendar: scheduled and posted, and the queue. */
export default async function CalendarPage() {
  const [drafts, profile] = await Promise.all([myDrafts(), myProfile()]);
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">Calendar</h1>
        <p className="lede">
          What goes out when. Drag a draft onto a day, or add it to the queue.
        </p>
      </div>
      <Calendar drafts={drafts} slots={profile.postSlots} />
    </main>
  );
}
