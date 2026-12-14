import { redirect } from "next/navigation";

// Reminders are on the Send page now, for the week or month picked there.
export default function RemindersPage() {
  redirect("/send");
}
