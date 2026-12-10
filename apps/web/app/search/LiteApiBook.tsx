"use client";
// "Book" on a LiteAPI fare in the normal results list: keeps the chosen offer in this tab and opens
// the LiteAPI checkout (price check, passengers, payment).
import { saveSelection, type AirSelection } from "../lib/air";

export default function LiteApiBook({ selection, className, children }: { selection: AirSelection; className?: string; children: React.ReactNode }) {
  return (
    <a href="/air/checkout" className={className} onClick={(e) => { e.stopPropagation(); saveSelection(selection); }}>
      {children}
    </a>
  );
}
