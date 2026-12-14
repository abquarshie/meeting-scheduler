import type { Metadata } from "next";
import { SendPrint, type SP } from "../print/view";

export const metadata: Metadata = { title: "Send" };

export default function SendPage({ searchParams }: { searchParams: Promise<SP> }) {
  return <SendPrint searchParams={searchParams} mode="send" />;
}
