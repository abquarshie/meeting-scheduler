import { redirect } from "next/navigation";

// Reminders are now on the Send & print page, next to printing, for the week or month picked there.
export default function RemindersPage() {
  redirect("/print?tab=remind");
}
