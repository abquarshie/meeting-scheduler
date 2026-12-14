import type { Metadata } from "next";
import { SendPrint, type SP } from "./view";

export const metadata: Metadata = { title: "Print" };

export default function PrintPage({ searchParams }: { searchParams: Promise<SP> }) {
  return <SendPrint searchParams={searchParams} mode="print" />;
}
