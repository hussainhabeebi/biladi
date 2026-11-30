import type { Metadata } from "next";
import GroupFaresList from "./GroupFaresList";

export const metadata: Metadata = {
  title: "Group fares | BILADI BOOKING",
  description: "Special group fares on selected flights from BILADI BOOKING. See the price and seats left, then book online.",
};

export default function GroupFaresPage() {
  return <GroupFaresList />;
}
